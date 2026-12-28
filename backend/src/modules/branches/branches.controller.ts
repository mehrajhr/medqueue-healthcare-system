import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import * as service from './branches.service';

export const list = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Branches loaded.', await service.listBranches(req.query as { city?: string; search?: string })));
export const create = catchAsync(async (req: Request, res: Response) => sendResponse(res, 201, 'Branch created.', await service.createBranch(req.body)));
