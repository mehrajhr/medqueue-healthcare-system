import { AppointmentStatus, Prisma, QueueStatus, Role } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/AppError";
import { emitDoctorUpdate, emitQueueUpdate } from "../../socket";
import { recordAudit } from "../audit/audit.service";
import type { QueueActionActor } from "./queue.interface";

const dateValue = (value: string) => new Date(`${value}T00:00:00.000Z`);
async function authorizeDoctor(doctorId: string, actor: QueueActionActor) {
  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    select: { id: true, branchId: true, userId: true, slotDuration: true },
  });
  if (!doctor) throw new AppError("Doctor not found.", 404, "DOCTOR_NOT_FOUND");
  const allowed =
    actor.role === Role.ADMIN ||
    (actor.role === Role.DOCTOR && doctor.userId === actor.id) ||
    (actor.role === Role.RECEPTIONIST && doctor.branchId === actor.branchId);
  if (!allowed)
    throw new AppError(
      "You cannot manage this doctor queue.",
      403,
      "FORBIDDEN",
    );
  return doctor;
}
function broadcast(
  doctorId: string,
  branchId: string,
  date: string,
  event: string,
  detail: unknown,
) {
  const payload = {
    doctorId,
    branchId,
    date,
    ...(detail && typeof detail === "object" ? detail : { detail }),
    at: new Date().toISOString(),
  };
  emitQueueUpdate(doctorId, date, event, payload);
  emitDoctorUpdate(branchId, doctorId, event, payload);
}
export async function getQueue(doctorId: string, date: string) {
  const day = dateValue(date);
  const [doctor, entries] = await Promise.all([
    prisma.doctor.findUnique({
      where: { id: doctorId },
      select: {
        id: true,
        branchId: true,
        slotDuration: true,
        emergency: true,
        emergencyMessage: true,
      },
    }),
    prisma.queueEntry.findMany({
      where: {
        doctorId,
        queueDate: day,
        status: { in: [QueueStatus.WAITING, QueueStatus.IN_CONSULTATION] },
      },
      orderBy: { serial: "asc" },
      select: { id: true, serial: true, status: true, calledAt: true },
    }),
  ]);
  if (!doctor) throw new AppError("Doctor not found.", 404, "DOCTOR_NOT_FOUND");
  const current =
    entries.find((entry) => entry.status === QueueStatus.IN_CONSULTATION) ??
    null;
  const waiting = entries.filter(
    (entry) => entry.status === QueueStatus.WAITING,
  );
  return {
    doctorId,
    branchId: doctor.branchId,
    date,
    currentSerial: current?.serial ?? null,
    waitingCount: waiting.length,
    estimatedWaitMinutes: waiting.length * doctor.slotDuration,
    emergency: doctor.emergency,
    emergencyMessage: doctor.emergencyMessage,
    entries: entries.map(({ id, serial, status, calledAt }) => ({
      id,
      serial,
      status,
      calledAt,
    })),
  };
}
export async function getMyQueue(patientId: string, date: string) {
  const entries = await prisma.queueEntry.findMany({
    where: {
      queueDate: dateValue(date),
      appointment: { patientId, status: AppointmentStatus.CONFIRMED },
    },
    orderBy: { serial: "asc" },
    select: {
      id: true,
      serial: true,
      status: true,
      calledAt: true,
      doctorId: true,
      doctor: {
        select: {
          slotDuration: true,
          user: { select: { name: true } },
          branch: { select: { name: true } },
        },
      },
    },
  });
  return entries.map((entry) => {
    const ahead =
      entry.status === QueueStatus.WAITING
        ? entries.filter(
            (other) =>
              other.doctorId === entry.doctorId &&
              other.serial < entry.serial &&
              other.status === QueueStatus.WAITING,
          ).length
        : 0;
    return {
      ...entry,
      patientsAhead: ahead,
      estimatedWaitMinutes: ahead * entry.doctor.slotDuration,
    };
  });
}
export async function callNext(
  doctorId: string,
  date: string,
  actor: QueueActionActor,
) {
  const doctor = await authorizeDoctor(doctorId, actor);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const next = await prisma.$transaction(
        async (tx) => {
          const active = await tx.queueEntry.findFirst({
            where: {
              doctorId,
              queueDate: dateValue(date),
              status: QueueStatus.IN_CONSULTATION,
            },
            select: { id: true },
          });
          if (active)
            throw new AppError(
              "Complete the current consultation before calling another patient.",
              409,
              "CONSULTATION_ACTIVE",
            );
          const waiting = await tx.queueEntry.findFirst({
            where: {
              doctorId,
              queueDate: dateValue(date),
              status: QueueStatus.WAITING,
            },
            orderBy: { serial: "asc" },
          });
          if (!waiting)
            throw new AppError(
              "There are no patients waiting in this queue.",
              404,
              "QUEUE_EMPTY",
            );
          const updated = await tx.queueEntry.update({
            where: { id: waiting.id },
            data: { status: QueueStatus.IN_CONSULTATION, calledAt: new Date() },
            select: {
              id: true,
              serial: true,
              status: true,
              calledAt: true,
              doctorId: true,
            },
          });
          await recordAudit(tx, {
            actorId: actor.id,
            role: actor.role as Role,
            action: "queue.patient_called",
            entity: "queueEntry",
            entityId: updated.id,
            branchId: doctor.branchId,
            previousState: { status: waiting.status },
            newState: { status: updated.status, serial: updated.serial },
          });
          return updated;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      broadcast(doctorId, doctor.branchId, date, "queue:called", {
        entryId: next.id,
        serial: next.serial,
        status: next.status,
        calledAt: next.calledAt,
      });
      return next;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 2
      )
        continue;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      )
        throw new AppError(
          "Queue changed during this action. Please try again.",
          409,
          "QUEUE_CONFLICT",
        );
      throw error;
    }
  }
  throw new AppError(
    "Queue changed during this action. Please try again.",
    409,
    "QUEUE_CONFLICT",
  );
}
async function transition(
  entryId: string,
  target: QueueStatus,
  actor: QueueActionActor,
) {
  const found = await prisma.queueEntry.findUnique({
    where: { id: entryId },
    include: { doctor: { select: { userId: true, branchId: true } } },
  });
  if (!found)
    throw new AppError("Queue entry not found.", 404, "QUEUE_ENTRY_NOT_FOUND");
  const allowed =
    actor.role === Role.ADMIN ||
    (actor.role === Role.DOCTOR && found.doctor.userId === actor.id) ||
    (actor.role === Role.RECEPTIONIST &&
      found.doctor.branchId === actor.branchId);
  if (!allowed)
    throw new AppError("You cannot manage this queue entry.", 403, "FORBIDDEN");
  const expected =
    target === QueueStatus.COMPLETED
      ? QueueStatus.IN_CONSULTATION
      : QueueStatus.WAITING;
  const result = await prisma.$transaction(async (tx) => {
    const changed = await tx.queueEntry.updateMany({
      where: { id: entryId, status: expected },
      data: {
        status: target,
        ...(target === QueueStatus.COMPLETED
          ? { completedAt: new Date() }
          : {}),
      },
    });
    if (changed.count !== 1)
      throw new AppError(
        target === QueueStatus.COMPLETED
          ? "Only a patient in consultation can be completed."
          : "Only a waiting patient can be marked no-show.",
        409,
        "INVALID_QUEUE_STATE",
      );
    const entry = await tx.queueEntry.findUniqueOrThrow({
      where: { id: entryId },
      select: {
        id: true,
        doctorId: true,
        queueDate: true,
        serial: true,
        status: true,
      },
    });
    await tx.appointment.update({
      where: { id: found.appointmentId },
      data: {
        status:
          target === QueueStatus.COMPLETED
            ? AppointmentStatus.COMPLETED
            : AppointmentStatus.NO_SHOW,
      },
    });
    await recordAudit(tx, {
      actorId: actor.id,
      role: actor.role as Role,
      action:
        target === QueueStatus.COMPLETED
          ? "queue.patient_completed"
          : "queue.patient_no_show",
      entity: "queueEntry",
      entityId: entry.id,
      branchId: found.doctor.branchId,
      previousState: { status: expected },
      newState: { status: entry.status, serial: entry.serial },
    });
    return entry;
  });
  const day = result.queueDate.toISOString().slice(0, 10);
  broadcast(
    result.doctorId,
    found.doctor.branchId,
    day,
    target === QueueStatus.COMPLETED ? "queue:completed" : "queue:no-show",
    { entryId: result.id, serial: result.serial, status: result.status },
  );
  return result;
}
export const complete = (entryId: string, actor: QueueActionActor) =>
  transition(entryId, QueueStatus.COMPLETED, actor);
export const noShow = (entryId: string, actor: QueueActionActor) =>
  transition(entryId, QueueStatus.NO_SHOW, actor);
