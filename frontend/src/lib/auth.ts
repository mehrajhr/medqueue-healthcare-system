import { apiRequest } from './api';
import { setAccessToken } from './token-store';

export type UserRole = 'ADMIN' | 'RECEPTIONIST' | 'DOCTOR' | 'PATIENT';
export interface UserAccount { id: string; name: string; email: string; role: UserRole; branchId: string | null; phone?: string | null }
interface AuthResult { user: UserAccount; accessToken: string }

export async function signIn(input: { email: string; password: string }): Promise<UserAccount> {
  const result = await apiRequest<AuthResult>('/auth/login', { method: 'POST', body: input, token: null });
  setAccessToken(result.accessToken);
  return result.user;
}
export async function signUp(input: { name: string; email: string; password: string; phone?: string }): Promise<UserAccount> {
  const result = await apiRequest<AuthResult>('/auth/register', { method: 'POST', body: input, token: null });
  setAccessToken(result.accessToken);
  return result.user;
}
export function getCurrentUser(): Promise<UserAccount> {
  return apiRequest<UserAccount>('/auth/me');
}
export async function signOut(): Promise<void> {
  try { await apiRequest('/auth/logout', { method: 'POST' }); } finally { setAccessToken(null); }
}
export function dashboardPath(role: UserRole): string {
  return ({ ADMIN: '/admin', RECEPTIONIST: '/receptionist', DOCTOR: '/doctor', PATIENT: '/patient' } as const)[role];
}
