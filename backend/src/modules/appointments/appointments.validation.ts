import { z } from 'zod';

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}, 'Use a valid calendar date in YYYY-MM-DD format.');
export const createAppointmentSchema = z.object({ body: z.object({ doctorId: z.string().min(1).max(64), appointmentDate: dateString, slotTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }) });
export const walkInAppointmentSchema = z.object({ body: z.object({ doctorId: z.string().min(1).max(64), appointmentDate: dateString, slotTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), patientEmail: z.string().trim().email().transform((value) => value.toLowerCase()) }) });
export const appointmentListSchema = z.object({ query: z.object({ appointmentDate: dateString.optional(), doctorId: z.string().min(1).max(64).optional(), status: z.enum(['CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW']).optional() }) });
export const appointmentIdSchema = z.object({ params: z.object({ appointmentId: z.string().min(1).max(64) }) });
