import type { Role } from '@prisma/client';

export interface AuthenticatedAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  branchId: string | null;
}
export interface AuthResult { user: AuthenticatedAccount; accessToken: string }
