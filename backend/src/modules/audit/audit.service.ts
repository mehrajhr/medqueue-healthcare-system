import { Prisma, Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AppError } from '../../utils/AppError';
import type { AuditActor, AuditEvent, AuditFilter } from './audit.interface';

export async function recordAudit(tx: Prisma.TransactionClient, event: AuditEvent): Promise<void> {
  await tx.auditLog.create({ data: {
    actorId: event.actorId, role: event.role, action: event.action, entity: event.entity,
    entityId: event.entityId, branchId: event.branchId,
    ...(event.previousState === undefined ? {} : { previousState: event.previousState as Prisma.InputJsonValue }),
    ...(event.newState === undefined ? {} : { newState: event.newState as Prisma.InputJsonValue }),
  } });
}
export async function listAuditLogs(actor: AuditActor, filter: AuditFilter) {
  if (actor.role !== Role.ADMIN && !actor.branchId) throw new AppError('A branch assignment is required to view audit logs.', 403, 'FORBIDDEN');
  const where: Prisma.AuditLogWhereInput = {
    ...(actor.role === Role.ADMIN ? {} : { branchId: actor.branchId }),
    ...(filter.entity ? { entity: filter.entity } : {}), ...(filter.action ? { action: filter.action } : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.auditLog.findMany({ where, skip: (filter.page - 1) * filter.limit, take: filter.limit, orderBy: { createdAt: 'desc' }, include: { actor: { select: { id: true, name: true, email: true } }, branch: { select: { id: true, name: true } } } }),
    prisma.auditLog.count({ where }),
  ]);
  return { items, pagination: { page: filter.page, limit: filter.limit, total, pages: Math.ceil(total / filter.limit) } };
}
