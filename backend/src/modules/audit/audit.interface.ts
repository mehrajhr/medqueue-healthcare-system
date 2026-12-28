import type { Role } from '@prisma/client';
export interface AuditActor { id: string; role: Role; branchId: string | null }
export interface AuditFilter { entity?: string; action?: string; page: number; limit: number }
export interface AuditEvent { actorId: string; role: Role; action: string; entity: string; entityId: string; branchId?: string | null; previousState?: Record<string, unknown> | null; newState?: Record<string, unknown> | null }
