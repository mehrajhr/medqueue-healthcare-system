import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { AppointmentStatus, PrismaClient, QueueStatus, Role } from '@prisma/client';
import { app } from '../src/app';

const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const secret = process.env.JWT_SECRET!;
const isoDay = (offsetDays: number) => {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() + offsetDays);
  return day.toISOString().slice(0, 10);
};
const dbDay = (value: string) => new Date(`${value}T00:00:00.000Z`);
function token(user: { id: string; email: string; role: Role; branchId: string | null }) {
  return jwt.sign({ email: user.email, role: user.role, branchId: user.branchId }, secret, { subject: user.id, expiresIn: '1h' });
}

describe('MedQueue backend integration', () => {
  let branchId: string;
  let otherBranchId: string;
  let doctorId: string;
  let doctorUser: { id: string; email: string; role: Role; branchId: string | null };
  let patientOne: { id: string; email: string; role: Role; branchId: string | null };
  let patientTwo: { id: string; email: string; role: Role; branchId: string | null };
  let otherReceptionist: { id: string; email: string; role: Role; branchId: string | null };
  let queueEntryIds: string[] = [];
  let queueTestDay: string;
  const createdUserIds: string[] = [];
  const createdDoctorIds: string[] = [];

  beforeAll(async () => {
    const branch = await prisma.branch.create({ data: { name: `Jest Branch ${suffix}`, address: 'Test Street 1', city: 'Test City' } });
    const otherBranch = await prisma.branch.create({ data: { name: `Jest Other Branch ${suffix}`, address: 'Test Street 2', city: 'Other City' } });
    branchId = branch.id;
    otherBranchId = otherBranch.id;
    const passwordHash = await bcrypt.hash('JestFixturePassword123!', 4);
    const createdDoctorUser = await prisma.user.create({ data: { name: 'Jest Doctor', email: `doctor-${suffix}@test.invalid`, passwordHash, role: Role.DOCTOR, branchId } });
    doctorUser = { id: createdDoctorUser.id, email: createdDoctorUser.email, role: createdDoctorUser.role, branchId: createdDoctorUser.branchId };
    createdUserIds.push(createdDoctorUser.id);
    const doctor = await prisma.doctor.create({ data: { userId: createdDoctorUser.id, branchId, department: 'Testing', specialty: 'Integration testing', slotDuration: 20 } });
    doctorId = doctor.id;
    createdDoctorIds.push(doctor.id);
    const createdPatientOne = await prisma.user.create({ data: { name: 'Jest Patient One', email: `patient-one-${suffix}@test.invalid`, passwordHash, role: Role.PATIENT } });
    const createdPatientTwo = await prisma.user.create({ data: { name: 'Jest Patient Two', email: `patient-two-${suffix}@test.invalid`, passwordHash, role: Role.PATIENT } });
    const createdReceptionist = await prisma.user.create({ data: { name: 'Jest Other Receptionist', email: `reception-${suffix}@test.invalid`, passwordHash, role: Role.RECEPTIONIST, branchId: otherBranchId } });
    patientOne = { id: createdPatientOne.id, email: createdPatientOne.email, role: createdPatientOne.role, branchId: createdPatientOne.branchId };
    patientTwo = { id: createdPatientTwo.id, email: createdPatientTwo.email, role: createdPatientTwo.role, branchId: createdPatientTwo.branchId };
    otherReceptionist = { id: createdReceptionist.id, email: createdReceptionist.email, role: createdReceptionist.role, branchId: createdReceptionist.branchId };
    createdUserIds.push(createdPatientOne.id, createdPatientTwo.id, createdReceptionist.id);

    queueTestDay = isoDay(2);
    const slots = ['09:00', '09:20', '09:40'];
    for (let i = 0; i < slots.length; i += 1) {
      const appointment = await prisma.appointment.create({ data: { patientId: i === 0 ? patientOne.id : patientTwo.id, doctorId, appointmentDate: dbDay(queueTestDay), slotTime: slots[i] } });
      const entry = await prisma.queueEntry.create({ data: { appointmentId: appointment.id, doctorId, queueDate: dbDay(queueTestDay), serial: i + 1, status: QueueStatus.WAITING } });
      queueEntryIds.push(entry.id);
    }
  });

  afterAll(async () => {
    if (createdUserIds.length) await prisma.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
    if (createdDoctorIds.length) {
      await prisma.queueEntry.deleteMany({ where: { doctorId: { in: createdDoctorIds } } });
      await prisma.appointment.deleteMany({ where: { doctorId: { in: createdDoctorIds } } });
      await prisma.doctor.deleteMany({ where: { id: { in: createdDoctorIds } } });
    }
    if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    if (branchId) await prisma.branch.deleteMany({ where: { id: { in: [branchId, otherBranchId] } } });
    await prisma.$disconnect();
  });

  it('allows exactly one of two simultaneous bookings for the same doctor, date and time', async () => {
    const date = isoDay(3);
    const responses = await Promise.all([
      request(app).post('/api/appointments').set('Authorization', `Bearer ${token(patientOne)}`).send({ doctorId, appointmentDate: date, slotTime: '11:00' }),
      request(app).post('/api/appointments').set('Authorization', `Bearer ${token(patientTwo)}`).send({ doctorId, appointmentDate: date, slotTime: '11:00' }),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const conflict = responses.find((response) => response.status === 409);
    expect(conflict?.body.message).toBe('This slot was just booked by another patient. Please choose another time.');
    expect(await prisma.appointment.count({ where: { doctorId, appointmentDate: dbDay(date), slotTime: '11:00', status: AppointmentStatus.CONFIRMED } })).toBe(1);
  });

  it('enforces queue state transitions and denies unauthorized roles', async () => {
    const doctorToken = token(doctorUser);
    const patientToken = token(patientOne);
    const receptionistToken = token(otherReceptionist);
    const queueUrl = `/api/queue/doctor/${doctorId}/call-next?date=${queueTestDay}`;

    const patientForbidden = await request(app).post(queueUrl).set('Authorization', `Bearer ${patientToken}`);
    expect(patientForbidden.status).toBe(403);
    const receptionistForbidden = await request(app).post(queueUrl).set('Authorization', `Bearer ${receptionistToken}`);
    expect(receptionistForbidden.status).toBe(403);

    const called = await request(app).post(queueUrl).set('Authorization', `Bearer ${doctorToken}`);
    expect(called.status).toBe(200);
    expect(called.body.data.serial).toBe(1);
    expect(called.body.data.status).toBe(QueueStatus.IN_CONSULTATION);

    const blockedSecondCall = await request(app).post(queueUrl).set('Authorization', `Bearer ${doctorToken}`);
    expect(blockedSecondCall.status).toBe(409);
    expect(blockedSecondCall.body.code).toBe('CONSULTATION_ACTIVE');

    const completed = await request(app).patch(`/api/queue/entries/${queueEntryIds[0]}/complete`).set('Authorization', `Bearer ${doctorToken}`);
    expect(completed.status).toBe(200);
    expect(completed.body.data.status).toBe(QueueStatus.COMPLETED);

    const noShow = await request(app).patch(`/api/queue/entries/${queueEntryIds[1]}/no-show`).set('Authorization', `Bearer ${doctorToken}`);
    expect(noShow.status).toBe(200);
    expect(noShow.body.data.status).toBe(QueueStatus.NO_SHOW);
    const repeatedNoShow = await request(app).patch(`/api/queue/entries/${queueEntryIds[1]}/no-show`).set('Authorization', `Bearer ${doctorToken}`);
    expect(repeatedNoShow.status).toBe(409);
  });
});
