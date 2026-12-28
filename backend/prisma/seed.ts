import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('MedQueueDemo2026!', 12);
  const branches = [
    { id: 'branch-chattogram', name: 'Chattogram Main Branch', address: '12 CDA Avenue', city: 'Chattogram', phone: '+880 31 555 0100' },
    { id: 'branch-dhaka', name: 'Dhaka Dhanmondi Branch', address: 'House 18, Road 7', city: 'Dhaka', phone: '+880 2 555 0200' },
  ];
  for (const branch of branches) {
    await prisma.branch.upsert({ where: { id: branch.id }, update: branch, create: branch });
  }

  const people: Array<{ id: string; name: string; email: string; role: Role; branchId?: string; phone: string }> = [
    { id: 'user-admin', name: 'Amina Rahman', email: 'admin@medqueue.demo', role: Role.ADMIN, phone: '+880 1711 000001' },
    { id: 'user-reception-ctg', name: 'Nusrat Jahan', email: 'reception.ctg@medqueue.demo', role: Role.RECEPTIONIST, branchId: 'branch-chattogram', phone: '+880 1711 000002' },
    { id: 'user-reception-dhk', name: 'Fahim Ahmed', email: 'reception.dhaka@medqueue.demo', role: Role.RECEPTIONIST, branchId: 'branch-dhaka', phone: '+880 1711 000003' },
    { id: 'user-doctor-1', name: 'Dr. Samira Chowdhury', email: 'samira@medqueue.demo', role: Role.DOCTOR, branchId: 'branch-chattogram', phone: '+880 1711 000004' },
    { id: 'user-doctor-2', name: 'Dr. Imran Hossain', email: 'imran@medqueue.demo', role: Role.DOCTOR, branchId: 'branch-chattogram', phone: '+880 1711 000005' },
    { id: 'user-doctor-3', name: 'Dr. Rukaiya Islam', email: 'rukaiya@medqueue.demo', role: Role.DOCTOR, branchId: 'branch-dhaka', phone: '+880 1711 000006' },
    { id: 'user-doctor-4', name: 'Dr. Tanvir Karim', email: 'tanvir@medqueue.demo', role: Role.DOCTOR, branchId: 'branch-dhaka', phone: '+880 1711 000007' },
    ...[
      ['1', 'Nabila Akter', 'nabila@medqueue.demo'], ['2', 'Rafiul Islam', 'rafiul@medqueue.demo'],
      ['3', 'Sadia Noor', 'sadia@medqueue.demo'], ['4', 'Mahmud Hasan', 'mahmud@medqueue.demo'],
      ['5', 'Tania Sultana', 'tania@medqueue.demo'], ['6', 'Arif Hossain', 'arif@medqueue.demo'],
    ].map(([id, name, email], index) => ({
      id: `user-patient-${id}`, name, email, role: Role.PATIENT,
      branchId: index < 3 ? 'branch-chattogram' : 'branch-dhaka', phone: `+880 1811 00000${id}`,
    })),
  ];
  for (const person of people) {
    await prisma.user.upsert({
      where: { email: person.email },
      update: { name: person.name, role: person.role, branchId: person.branchId, phone: person.phone, passwordHash },
      create: { ...person, passwordHash },
    });
  }

  const doctors = [
    { id: 'doctor-samira', userId: 'user-doctor-1', branchId: 'branch-chattogram', department: 'Cardiology', specialty: 'Preventive cardiology' },
    { id: 'doctor-imran', userId: 'user-doctor-2', branchId: 'branch-chattogram', department: 'General Medicine', specialty: 'Internal medicine' },
    { id: 'doctor-rukaiya', userId: 'user-doctor-3', branchId: 'branch-dhaka', department: 'Pediatrics', specialty: 'Child health' },
    { id: 'doctor-tanvir', userId: 'user-doctor-4', branchId: 'branch-dhaka', department: 'Dermatology', specialty: 'Medical dermatology' },
  ];
  for (const doctor of doctors) {
    await prisma.doctor.upsert({ where: { userId: doctor.userId }, update: doctor, create: doctor });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const bookings = [
    { patientId: 'user-patient-1', doctorId: 'doctor-samira', slotTime: '09:00', serial: 1, status: 'IN_CONSULTATION' as const },
    { patientId: 'user-patient-2', doctorId: 'doctor-samira', slotTime: '09:20', serial: 2, status: 'WAITING' as const },
    { patientId: 'user-patient-3', doctorId: 'doctor-samira', slotTime: '09:40', serial: 3, status: 'WAITING' as const },
    { patientId: 'user-patient-4', doctorId: 'doctor-imran', slotTime: '10:00', serial: 1, status: 'WAITING' as const },
    { patientId: 'user-patient-5', doctorId: 'doctor-rukaiya', slotTime: '10:20', serial: 1, status: 'WAITING' as const },
    { patientId: 'user-patient-6', doctorId: 'doctor-tanvir', slotTime: '10:40', serial: 1, status: 'WAITING' as const },
  ];
  for (const booking of bookings) {
    const appointment = await prisma.appointment.upsert({
      where: { doctorId_appointmentDate_slotTime: { doctorId: booking.doctorId, appointmentDate: today, slotTime: booking.slotTime } },
      update: { patientId: booking.patientId, status: 'CONFIRMED' },
      create: { patientId: booking.patientId, doctorId: booking.doctorId, appointmentDate: today, slotTime: booking.slotTime },
    });
    await prisma.queueEntry.upsert({
      where: { appointmentId: appointment.id },
      update: { status: booking.status, serial: booking.serial, queueDate: today },
      create: { appointmentId: appointment.id, doctorId: booking.doctorId, queueDate: today, serial: booking.serial, status: booking.status },
    });
  }

  console.info('\nMedQueue demo credentials (password for all: MedQueueDemo2026!)');
  console.info('Admin:        admin@medqueue.demo');
  console.info('Reception CTG: reception.ctg@medqueue.demo');
  console.info('Reception DHA: reception.dhaka@medqueue.demo');
  console.info('Doctor:       samira@medqueue.demo, imran@medqueue.demo, rukaiya@medqueue.demo, tanvir@medqueue.demo');
  console.info('Patients:     nabila@medqueue.demo, rafiul@medqueue.demo, sadia@medqueue.demo, mahmud@medqueue.demo, tania@medqueue.demo, arif@medqueue.demo\n');
}

main()
  .catch((error: unknown) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
