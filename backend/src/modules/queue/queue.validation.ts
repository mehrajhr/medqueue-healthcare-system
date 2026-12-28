import { z } from "zod";
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (value) =>
      !Number.isNaN(new Date(`${value}T00:00:00Z`).valueOf()) &&
      new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value,
    "Invalid date.",
  );
export const doctorQueueSchema = z.object({
  params: z.object({ doctorId: z.string().min(1).max(64) }),
  query: z.object({ date }),
});
export const myQueueSchema = z.object({ query: z.object({ date }) });
export const queueEntrySchema = z.object({
  params: z.object({ entryId: z.string().min(1).max(64) }),
});
