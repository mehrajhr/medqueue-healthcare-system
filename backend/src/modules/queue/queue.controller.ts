import type { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import type { QueueActionActor } from "./queue.interface";
import * as service from "./queue.service";

export const getQueue = catchAsync(async (req: Request, res: Response) =>
  sendResponse(
    res,
    200,
    "Live queue loaded.",
    await service.getQueue(String(req.params.doctorId), String(req.query.date)),
  ),
);
export const getMine = catchAsync(async (req: Request, res: Response) =>
  sendResponse(
    res,
    200,
    "Your queue entries loaded.",
    await service.getMyQueue(req.user!.id, String(req.query.date)),
  ),
);
export const callNext = catchAsync(async (req: Request, res: Response) =>
  sendResponse(
    res,
    200,
    "Next patient called.",
    await service.callNext(
      String(req.params.doctorId),
      String(req.query.date),
      req.user! as QueueActionActor,
    ),
  ),
);
export const complete = catchAsync(async (req: Request, res: Response) =>
  sendResponse(
    res,
    200,
    "Consultation completed.",
    await service.complete(
      String(req.params.entryId),
      req.user! as QueueActionActor,
    ),
  ),
);
export const noShow = catchAsync(async (req: Request, res: Response) =>
  sendResponse(
    res,
    200,
    "Patient marked no-show.",
    await service.noShow(
      String(req.params.entryId),
      req.user! as QueueActionActor,
    ),
  ),
);