import { Router } from 'express';
import { Role } from '@prisma/client';
import * as controller from './doctors.controller';
import { authGuard, requireRoles } from '../../middlewares/authGuard';
import { validateRequest } from '../../middlewares/validateRequest';
import { availabilitySchema, createDoctorSchema, emergencySchema, doctorListSchema, scheduleSchema } from './doctors.validation';

const router = Router();
router.get('/me', authGuard, requireRoles(Role.DOCTOR), controller.me);
router.get('/', validateRequest(doctorListSchema), controller.list);
router.post('/', authGuard, requireRoles(Role.ADMIN), validateRequest(createDoctorSchema), controller.create);
router.patch('/:doctorId/schedule', authGuard, requireRoles(Role.ADMIN, Role.DOCTOR), validateRequest(scheduleSchema), controller.updateSchedule);
router.patch('/:doctorId/availability', authGuard, requireRoles(Role.ADMIN, Role.DOCTOR), validateRequest(availabilitySchema), controller.updateAvailability);
router.post('/:doctorId/emergency', authGuard, requireRoles(Role.ADMIN, Role.DOCTOR), validateRequest(emergencySchema), controller.emergency);
export default router;
