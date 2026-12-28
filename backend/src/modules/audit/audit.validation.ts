import { z } from 'zod';
export const listAuditSchema = z.object({ query: z.object({
  entity: z.string().trim().min(1).max(80).optional(), action: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25),
}) });
