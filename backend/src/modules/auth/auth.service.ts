import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/AppError';
import type { AuthResult } from './auth.interface';

function accessToken(user: { id: string; email: string; role: Role; branchId: string | null }): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new AppError('JWT_SECRET must be configured with at least 32 characters.', 500, 'SERVER_MISCONFIGURED');
  return jwt.sign({ email: user.email, role: user.role, branchId: user.branchId }, secret, { subject: user.id, expiresIn: '8h' });
}

export async function register(input: { name: string; email: string; password: string; phone?: string }): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw new AppError('An account with this email already exists.', 409, 'EMAIL_IN_USE');
  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, passwordHash: await bcrypt.hash(input.password, 12), phone: input.phone, role: Role.PATIENT },
    select: { id: true, name: true, email: true, role: true, branchId: true },
  });
  return { user, accessToken: accessToken(user) };
}

export async function login(input: { email: string; password: string }): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError('Email or password is incorrect.', 401, 'INVALID_CREDENTIALS');
  }
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role, branchId: user.branchId },
    accessToken: accessToken(user),
  };
}

export async function getMe(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, role: true, branchId: true, phone: true } });
  if (!user) throw new AppError('Account not found.', 404, 'USER_NOT_FOUND');
  return user;
}
