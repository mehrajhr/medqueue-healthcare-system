import { Router } from 'express';
import { Role } from '@prisma/client';
import * as controller from './appointments.controller';
import { authGuard, requireRoles } from '../../middlewares/authGuard';
import { validateRequest } from '../../middlewares/validateRequest';
import { appointmentIdSchema, appointmentListSchema, createAppointmentSchema, walkInAppointmentSchema } from './appointments.validation';

const router = Router();
router.use(authGuard);
router.post('/', requireRoles(Role.PATIENT), validateRequest(createAppointmentSchema), controller.book);
router.post('/walk-in', requireRoles(Role.ADMIN, Role.RECEPTIONIST), validateRequest(walkInAppointmentSchema), controller.walkIn);
router.get('/', validateRequest(appointmentListSchema), controller.list);
router.delete('/:appointmentId', validateRequest(appointmentIdSchema), controller.cancel);
export default router;
