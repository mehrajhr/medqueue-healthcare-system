import { z } from 'zod';

export const listBranchesSchema = z.object({ query: z.object({
  city: z.string().trim().min(1).max(80).optional(),
  search: z.string().trim().min(1).max(100).optional(),
}) });
export const createBranchSchema = z.object({ body: z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(240),
  city: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(24).optional(),
}) });
