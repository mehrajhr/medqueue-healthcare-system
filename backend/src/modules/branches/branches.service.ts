import { prisma } from '../../config/prisma';
import type { BranchListQuery, CreateBranchInput } from './branches.interface';

export async function listBranches(query: BranchListQuery) {
  return prisma.branch.findMany({
    where: { isActive: true, ...(query.city ? { city: { equals: query.city, mode: 'insensitive' as const } } : {}),
      ...(query.search ? { OR: [{ name: { contains: query.search, mode: 'insensitive' as const } }, { city: { contains: query.search, mode: 'insensitive' as const } }] } : {}) },
    select: { id: true, name: true, address: true, city: true, phone: true }, orderBy: [{ city: 'asc' }, { name: 'asc' }],
  });
}
export async function createBranch(input: CreateBranchInput) {
  return prisma.branch.create({ data: input, select: { id: true, name: true, address: true, city: true, phone: true, isActive: true, createdAt: true } });
}
