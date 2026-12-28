import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import * as service from './appointments.service';

export const book = catchAsync(async (req: Request, res: Response) => sendResponse(res, 201, 'Appointment booked.', await service.bookAppointment(req.user!.id, req.body)));
export const walkIn = catchAsync(async (req: Request, res: Response) => sendResponse(res, 201, 'Walk-in appointment booked.', await service.bookWalkIn(req.user!, req.body)));
export const list = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Appointments loaded.', await service.listAppointments(req.user!, req.query as { appointmentDate?: string; doctorId?: string; status?: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW' })));
export const cancel = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Appointment cancelled.', await service.cancelAppointment(String(req.params.appointmentId), req.user!)));
