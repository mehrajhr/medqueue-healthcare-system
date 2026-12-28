import { Router } from 'express';
import { Role } from '@prisma/client';
import * as controller from './branches.controller';
import { authGuard, requireRoles } from '../../middlewares/authGuard';
import { validateRequest } from '../../middlewares/validateRequest';
import { createBranchSchema, listBranchesSchema } from './branches.validation';

const router = Router();
router.get('/', validateRequest(listBranchesSchema), controller.list);
router.post('/', authGuard, requireRoles(Role.ADMIN), validateRequest(createBranchSchema), controller.create);
export default router;
