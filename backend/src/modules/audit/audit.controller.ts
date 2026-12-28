import type { Request, Response } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import { sendResponse } from '../../utils/sendResponse';
import * as service from './audit.service';
export const list = catchAsync(async (req: Request, res: Response) => sendResponse(res, 200, 'Audit logs loaded.', await service.listAuditLogs(req.user!, { entity: typeof req.query.entity === 'string' ? req.query.entity : undefined, action: typeof req.query.action === 'string' ? req.query.action : undefined, page: Number(req.query.page) || 1, limit: Number(req.query.limit) || 25 })));
