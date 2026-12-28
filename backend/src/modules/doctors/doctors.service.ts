import bcrypt from 'bcryptjs';
import { DoctorEmergency, Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/AppError';
import { emitDoctorUpdate } from '../../socket';
import { recordAudit } from '../audit/audit.service';
import type { CreateDoctorInput, DoctorListQuery, EmergencyInput } from './doctors.interface';

export async function listDoctors(query: DoctorListQuery) {
  return prisma.doctor.findMany({ where: { ...(query.includeUnavailable ? {} : { isAvailable: true }), ...(query.branchId ? { branchId: query.branchId } : {}), ...(query.department ? { department: { equals: query.department, mode: 'insensitive' } } : {}) },
    select: { id: true, department: true, specialty: true, slotDuration: true, schedule: true, isAvailable: true, emergency: true, emergencyMessage: true, branch: { select: { id: true, name: true, city: true } }, user: { select: { id: true, name: true } } }, orderBy: [{ department: 'asc' }, { user: { name: 'asc' } }] });
}
export async function getDoctorForUser(userId: string) {
  const doctor = await prisma.doctor.findUnique({ where: { userId }, select: { id: true, branchId: true, department: true, specialty: true, slotDuration: true, schedule: true, isAvailable: true, emergency: true, emergencyMessage: true, branch: { select: { id: true, name: true, city: true } }, user: { select: { id: true, name: true } } } });
  if (!doctor) throw new AppError('Doctor profile not found.', 404, 'DOCTOR_NOT_FOUND');
  return doctor;
}
export async function createDoctor(input: CreateDoctorInput, actorId: string) {
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw new AppError('An account with this email already exists.', 409, 'EMAIL_IN_USE');
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { name: input.name, email: input.email, passwordHash: await bcrypt.hash(input.password, 12), phone: input.phone, role: Role.DOCTOR, branchId: input.branchId } });
    const doctor = await tx.doctor.create({ data: { userId: user.id, branchId: input.branchId, department: input.department, specialty: input.specialty, slotDuration: input.slotDuration }, select: { id: true, department: true, specialty: true, slotDuration: true, branchId: true, user: { select: { id: true, name: true, email: true } } } });
    await recordAudit(tx, { actorId, role: Role.ADMIN, action: 'doctor.created', entity: 'doctor', entityId: doctor.id, branchId: doctor.branchId, newState: { userId: user.id, department: doctor.department, specialty: doctor.specialty, slotDuration: doctor.slotDuration } });
    return doctor;
  });
}
async function resolveDoctor(doctorId: string, actorId: string, actorRole: Role) {
  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { id: true, branchId: true, userId: true, schedule: true, isAvailable: true, emergency: true, emergencyMessage: true } });
  if (!doctor) throw new AppError('Doctor not found.', 404, 'DOCTOR_NOT_FOUND');
  if (actorRole === Role.DOCTOR && doctor.userId !== actorId) throw new AppError('You can only change your own schedule.', 403, 'FORBIDDEN');
  return doctor;
}
export async function updateSchedule(doctorId: string, actorId: string, actorRole: Role, schedule: Record<string, string[]>) {
  const doctor = await resolveDoctor(doctorId, actorId, actorRole);
  const updated = await prisma.$transaction(async (tx) => {
    const value = await tx.doctor.update({ where: { id: doctorId }, data: { schedule }, select: { id: true, branchId: true, schedule: true } });
    await recordAudit(tx, { actorId, role: actorRole, action: 'doctor.schedule_updated', entity: 'doctor', entityId: doctorId, branchId: doctor.branchId, previousState: { schedule: doctor.schedule }, newState: { schedule: value.schedule } });
    return value;
  });
  emitDoctorUpdate(doctor.branchId, doctorId, 'doctor:schedule-updated', updated);
  return updated;
}
export async function updateAvailability(doctorId: string, actorId: string, actorRole: Role, isAvailable: boolean) {
  const doctor = await resolveDoctor(doctorId, actorId, actorRole);
  const updated = await prisma.$transaction(async (tx) => {
    const value = await tx.doctor.update({ where: { id: doctorId }, data: { isAvailable, ...(isAvailable ? { emergency: DoctorEmergency.NONE, emergencyMessage: null } : {}) }, select: { id: true, branchId: true, isAvailable: true, emergency: true } });
    await recordAudit(tx, { actorId, role: actorRole, action: 'doctor.availability_updated', entity: 'doctor', entityId: doctorId, branchId: doctor.branchId, previousState: { isAvailable: doctor.isAvailable, emergency: doctor.emergency }, newState: { isAvailable: value.isAvailable, emergency: value.emergency } });
    return value;
  });
  emitDoctorUpdate(doctor.branchId, doctorId, 'doctor:availability-updated', updated);
  return updated;
}
export async function setEmergency(doctorId: string, actorId: string, actorRole: Role, input: EmergencyInput) {
  const doctor = await resolveDoctor(doctorId, actorId, actorRole);
  const updated = await prisma.$transaction(async (tx) => {
    const value = await tx.doctor.update({ where: { id: doctorId }, data: { emergency: input.type, emergencyMessage: input.message ?? null, ...(input.type === 'LEAVE' ? { isAvailable: false } : input.type === 'NONE' ? { isAvailable: true } : {}) }, select: { id: true, branchId: true, isAvailable: true, emergency: true, emergencyMessage: true } });
    await recordAudit(tx, { actorId, role: actorRole, action: 'doctor.emergency_updated', entity: 'doctor', entityId: doctorId, branchId: doctor.branchId, previousState: { emergency: doctor.emergency, emergencyMessage: doctor.emergencyMessage, isAvailable: doctor.isAvailable }, newState: { emergency: value.emergency, emergencyMessage: value.emergencyMessage, isAvailable: value.isAvailable } });
    return value;
  });
  const eventData = { doctorId, branchId: doctor.branchId, type: updated.emergency, message: updated.emergencyMessage, isAvailable: updated.isAvailable, at: new Date().toISOString() };
  emitDoctorUpdate(doctor.branchId, doctorId, 'doctor:emergency', eventData);
  return eventData;
}
