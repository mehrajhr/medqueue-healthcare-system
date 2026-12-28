import { z } from 'zod';

export const doctorListSchema = z.object({ query: z.object({ branchId: z.string().min(1).max(64).optional(), department: z.string().trim().min(2).max(80).optional(), includeUnavailable: z.enum(['true', 'false']).optional() }) });
export const createDoctorSchema = z.object({ body: z.object({
  name: z.string().trim().min(2).max(100), email: z.string().email().transform((value) => value.toLowerCase()), password: z.string().min(10).max(128),
  phone: z.string().trim().min(7).max(24).optional(), branchId: z.string().min(1).max(64), department: z.string().trim().min(2).max(80),
  specialty: z.string().trim().min(2).max(120), slotDuration: z.number().int().min(5).max(180).optional(),
}) });
export const doctorIdParamsSchema = z.object({ params: z.object({ doctorId: z.string().min(1).max(64) }) });
export const scheduleSchema = z.object({ params: doctorIdParamsSchema.shape.params, body: z.object({ schedule: z.record(z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/))).refine((schedule) => Object.keys(schedule).length > 0, 'At least one day schedule is required.') }) });
export const availabilitySchema = z.object({ params: doctorIdParamsSchema.shape.params, body: z.object({ isAvailable: z.boolean() }) });
export const emergencySchema = z.object({ params: doctorIdParamsSchema.shape.params, body: z.object({ type: z.enum(['DELAYED', 'LEAVE', 'NONE']), message: z.string().trim().max(300).optional() }) });
