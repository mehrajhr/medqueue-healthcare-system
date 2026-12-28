import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import { AppError } from '../utils/AppError';

export const validateRequest = (schema: ZodTypeAny): RequestHandler => (req, _res, next) => {
  const parsed = schema.safeParse({ body: req.body, query: req.query, params: req.params });
  if (!parsed.success) return next(new AppError('Request validation failed.', 400, JSON.stringify(parsed.error.flatten())));
  req.body = parsed.data.body ?? req.body;
  next();
};
