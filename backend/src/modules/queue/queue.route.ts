import { Router } from "express";
import { Role } from "@prisma/client";
import * as controller from "./queue.controller";
import { authGuard, requireRoles } from "../../middlewares/authGuard";
import { validateRequest } from "../../middlewares/validateRequest";
import {
  doctorQueueSchema,
  myQueueSchema,
  queueEntrySchema,
} from "./queue.validation";

const router = Router();
router.get(
  "/doctor/:doctorId",
  validateRequest(doctorQueueSchema),
  controller.getQueue,
);
router.get(
  "/mine",
  authGuard,
  requireRoles(Role.PATIENT),
  validateRequest(myQueueSchema),
  controller.getMine,
);
router.post(
  "/doctor/:doctorId/call-next",
  authGuard,
  requireRoles(Role.ADMIN, Role.RECEPTIONIST, Role.DOCTOR),
  validateRequest(doctorQueueSchema),
  controller.callNext,
);
router.patch(
  "/entries/:entryId/complete",
  authGuard,
  requireRoles(Role.ADMIN, Role.RECEPTIONIST, Role.DOCTOR),
  validateRequest(queueEntrySchema),
  controller.complete,
);
router.patch(
  "/entries/:entryId/no-show",
  authGuard,
  requireRoles(Role.ADMIN, Role.RECEPTIONIST, Role.DOCTOR),
  validateRequest(queueEntrySchema),
  controller.noShow,
);
export default router;
