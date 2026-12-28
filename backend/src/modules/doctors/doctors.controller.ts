import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import * as service from './doctors.service';

export const list = catchAsync(async (req: Request, res: Response) => {
  const query = req.query as { branchId?: string; department?: string; includeUnavailable?: string };
  sendResponse(res, 200, 'Doctors loaded.', await service.listDoctors({ branchId: query.branchId, department: query.department, includeUnavailable: query.includeUnavailable === 'true' }));
});
export const me = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Doctor profile loaded.', await service.getDoctorForUser(req.user!.id)));
export const create = catchAsync(async (req: Request, res: Response) => sendResponse(res, 201, 'Doctor created.', await service.createDoctor(req.body, req.user!.id)));
export const updateSchedule = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Doctor schedule updated.', await service.updateSchedule(String(req.params.doctorId), req.user!.id, req.user!.role, req.body.schedule)));
export const updateAvailability = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Doctor availability updated.', await service.updateAvailability(String(req.params.doctorId), req.user!.id, req.user!.role, req.body.isAvailable)));
export const emergency = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Doctor alert broadcast.', await service.setEmergency(String(req.params.doctorId), req.user!.id, req.user!.role, req.body)));
