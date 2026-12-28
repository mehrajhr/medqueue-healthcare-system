import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import * as authService from './auth.service';

export const register = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.register(req.body);
  sendResponse(res, 201, 'Account created.', result);
});
export const login = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.login(req.body);
  sendResponse(res, 200, 'Signed in.', result);
});
export const me = catchAsync(async (req: Request, res: Response) => {
  sendResponse(res, 200, 'Current account.', await authService.getMe(req.user!.id));
});
export const logout = catchAsync(async (_req: Request, res: Response) => {
  sendResponse(res, 200, 'Signed out. Discard the bearer token on this device.');
});
