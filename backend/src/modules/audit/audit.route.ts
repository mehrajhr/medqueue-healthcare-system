import { Router } from 'express';
import { Role } from '@prisma/client';
import * as controller from './audit.controller';
import { authGuard, requireRoles } from '../../middlewares/authGuard';
import { validateRequest } from '../../middlewares/validateRequest';
import { listAuditSchema } from './audit.validation';
const router = Router();
router.get('/', authGuard, requireRoles(Role.ADMIN, Role.RECEPTIONIST, Role.DOCTOR), validateRequest(listAuditSchema), controller.list);
export default router;
