import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { AppError } from '../utils/AppError';

export interface AuthUser { id: string; email: string; role: Role; branchId: string | null }
declare global { namespace Express { interface Request { user?: AuthUser } } }

export function authGuard(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return next(new AppError('Authentication required.', 401, 'UNAUTHENTICATED'));
  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET is not configured');
    const payload = jwt.verify(token, secret);
    if (typeof payload === 'string' || !payload.sub || !payload.email || !Object.values(Role).includes(payload.role as Role)) {
      throw new Error('Invalid token payload');
    }
    req.user = { id: payload.sub, email: payload.email, role: payload.role as Role, branchId: typeof payload.branchId === 'string' ? payload.branchId : null };
    next();
  } catch {
    next(new AppError('Invalid or expired access token.', 401, 'INVALID_TOKEN'));
  }
}

export const requireRoles = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction): void => {
  if (!req.user) return next(new AppError('Authentication required.', 401, 'UNAUTHENTICATED'));
  if (!roles.includes(req.user.role)) return next(new AppError('You do not have access to this resource.', 403, 'FORBIDDEN'));
  next();
};
