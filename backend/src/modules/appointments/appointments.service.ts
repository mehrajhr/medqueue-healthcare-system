import { AppointmentStatus, DoctorEmergency, Prisma, QueueStatus, Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/AppError';
import { emitQueueUpdate } from '../../socket';
import { recordAudit } from '../audit/audit.service';
import type { AppointmentActor, AppointmentListFilter, CreateAppointmentInput, WalkInAppointmentInput } from './appointments.interface';

const conflictMessage = 'This slot was just booked by another patient. Please choose another time.';
function asDate(value: string): Date { return new Date(`${value}T00:00:00.000Z`); }

export async function bookAppointment(patientId: string, input: CreateAppointmentInput, actor: AppointmentActor = { id: patientId, role: Role.PATIENT, branchId: null }) {
  const appointmentDate = asDate(input.appointmentDate);
  if (appointmentDate < asDate(new Date().toISOString().slice(0, 10))) throw new AppError('Appointments cannot be booked for a past date.', 400, 'PAST_DATE');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const doctor = await tx.doctor.findUnique({ where: { id: input.doctorId }, select: { id: true, branchId: true, isAvailable: true, emergency: true, schedule: true, slotDuration: true } });
        if (!doctor || !doctor.isAvailable || doctor.emergency === DoctorEmergency.LEAVE) throw new AppError('This doctor is not currently accepting appointments.', 409, 'DOCTOR_UNAVAILABLE');
        if (actor.role === Role.RECEPTIONIST && doctor.branchId !== actor.branchId) throw new AppError('You can only book walk-ins for your assigned branch.', 403, 'FORBIDDEN');
        if (doctor.schedule && typeof doctor.schedule === 'object' && !Array.isArray(doctor.schedule)) {
          const day = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][appointmentDate.getUTCDay()];
          const slots = (doctor.schedule as Record<string, unknown>)[day];
          if (Array.isArray(slots) && !slots.includes(input.slotTime)) throw new AppError('This time is outside the doctor schedule.', 400, 'OUTSIDE_SCHEDULE');
        }
        const appointment = await tx.appointment.create({ data: { patientId, doctorId: doctor.id, appointmentDate, slotTime: input.slotTime } });
        const last = await tx.queueEntry.findFirst({ where: { doctorId: doctor.id, queueDate: appointmentDate }, orderBy: { serial: 'desc' }, select: { serial: true } });
        const queueEntry = await tx.queueEntry.create({ data: { appointmentId: appointment.id, doctorId: doctor.id, queueDate: appointmentDate, serial: (last?.serial ?? 0) + 1, status: QueueStatus.WAITING } });
        await recordAudit(tx, { actorId: actor.id, role: actor.role, action: actor.role === Role.PATIENT ? 'appointment.created' : 'appointment.walk_in_created', entity: 'appointment', entityId: appointment.id, branchId: doctor.branchId, newState: { patientId, doctorId: doctor.id, appointmentDate: input.appointmentDate, slotTime: input.slotTime, status: appointment.status, serial: queueEntry.serial } });
        return { appointment, queueEntry, branchId: doctor.branchId };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5000, timeout: 10000 });
      emitQueueUpdate(input.doctorId, input.appointmentDate, 'queue:updated', { doctorId: input.doctorId, date: input.appointmentDate, reason: 'appointment-booked', queueEntry: created.queueEntry });
      return { ...created.appointment, queueEntry: created.queueEntry };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034' && attempt < 2) continue;
      if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2002' || error.code === 'P2034')) throw new AppError(conflictMessage, 409, 'SLOT_TAKEN');
      throw error;
    }
  }
  throw new AppError(conflictMessage, 409, 'SLOT_TAKEN');
}

export async function bookWalkIn(actor: AppointmentActor, input: WalkInAppointmentInput) {
  const patient = await prisma.user.findUnique({ where: { email: input.patientEmail }, select: { id: true, role: true } });
  if (!patient || patient.role !== Role.PATIENT) throw new AppError('No patient account was found for this email.', 404, 'PATIENT_NOT_FOUND');
  const { patientEmail: _patientEmail, ...booking } = input;
  return bookAppointment(patient.id, booking, actor);
}

function accessWhere(actor: AppointmentActor): Prisma.AppointmentWhereInput {
  if (actor.role === Role.PATIENT) return { patientId: actor.id };
  if (actor.role === Role.DOCTOR) return { doctor: { userId: actor.id } };
  if (actor.role === Role.RECEPTIONIST) return actor.branchId ? { doctor: { branchId: actor.branchId } } : { id: '__no_branch__' };
  return {};
}
export async function listAppointments(actor: AppointmentActor, filter: AppointmentListFilter) {
  return prisma.appointment.findMany({ where: { AND: [accessWhere(actor), ...(filter.appointmentDate ? [{ appointmentDate: asDate(filter.appointmentDate) }] : []), ...(filter.doctorId ? [{ doctorId: filter.doctorId }] : []), ...(filter.status ? [{ status: filter.status as AppointmentStatus }] : [])] },
    include: { doctor: { select: { id: true, department: true, specialty: true, user: { select: { name: true } }, branch: { select: { id: true, name: true } } } }, patient: { select: { id: true, name: true } }, queueEntry: true }, orderBy: [{ appointmentDate: 'desc' }, { slotTime: 'asc' }] });
}
export async function cancelAppointment(appointmentId: string, actor: AppointmentActor) {
  const result = await prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findUnique({ where: { id: appointmentId }, include: { doctor: { select: { userId: true, branchId: true } }, queueEntry: true } });
    if (!appointment) throw new AppError('Appointment not found.', 404, 'APPOINTMENT_NOT_FOUND');
    const allowed = actor.role === Role.ADMIN || (actor.role === Role.PATIENT && appointment.patientId === actor.id) || (actor.role === Role.DOCTOR && appointment.doctor.userId === actor.id) || (actor.role === Role.RECEPTIONIST && appointment.doctor.branchId === actor.branchId);
    if (!allowed) throw new AppError('You cannot cancel this appointment.', 403, 'FORBIDDEN');
    if (appointment.status !== AppointmentStatus.CONFIRMED) throw new AppError('Only confirmed appointments can be cancelled.', 409, 'INVALID_APPOINTMENT_STATE');
    if (appointment.queueEntry?.status === QueueStatus.IN_CONSULTATION || appointment.queueEntry?.status === QueueStatus.COMPLETED) throw new AppError('An active or completed consultation cannot be cancelled.', 409, 'INVALID_APPOINTMENT_STATE');
    const updated = await tx.appointment.update({ where: { id: appointmentId }, data: { status: AppointmentStatus.CANCELLED }, include: { queueEntry: true } });
    if (appointment.queueEntry && appointment.queueEntry.status === QueueStatus.WAITING) {
      await tx.queueEntry.update({ where: { id: appointment.queueEntry.id }, data: { status: QueueStatus.CANCELLED } });
      await recordAudit(tx, { actorId: actor.id, role: actor.role, action: 'queue.entry_cancelled', entity: 'queueEntry', entityId: appointment.queueEntry.id, branchId: appointment.doctor.branchId, previousState: { status: appointment.queueEntry.status }, newState: { status: QueueStatus.CANCELLED, serial: appointment.queueEntry.serial } });
    }
    await recordAudit(tx, { actorId: actor.id, role: actor.role, action: 'appointment.cancelled', entity: 'appointment', entityId: appointment.id, branchId: appointment.doctor.branchId, previousState: { status: appointment.status, slotTime: appointment.slotTime }, newState: { status: updated.status } });
    return { appointment: updated, doctorId: appointment.doctorId, branchId: appointment.doctor.branchId, date: appointment.appointmentDate.toISOString().slice(0, 10) };
  });
  emitQueueUpdate(result.doctorId, result.date, 'queue:updated', { doctorId: result.doctorId, date: result.date, reason: 'appointment-cancelled', appointmentId });
  return result.appointment;
}
