import type { Role } from '@prisma/client';
export interface CreateAppointmentInput { doctorId: string; appointmentDate: string; slotTime: string }
export interface WalkInAppointmentInput extends CreateAppointmentInput { patientEmail: string }
export interface AppointmentListFilter { appointmentDate?: string; doctorId?: string; status?: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW' }
export interface AppointmentActor { id: string; role: Role; branchId: string | null }
