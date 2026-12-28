import { z } from 'zod';

export const registerSchema = z.object({ body: z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128),
  phone: z.string().trim().min(7).max(24).optional(),
}) });
export const loginSchema = z.object({ body: z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
}) });
