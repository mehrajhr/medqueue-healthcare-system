import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";

let io: Server | undefined;
export function initializeSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_ORIGIN ?? "http://localhost:3000",
      methods: ["GET", "POST"],
    },
  });
  io.on("connection", (socket) => {
    socket.on(
      "queue:subscribe",
      (payload: { doctorId?: string; date?: string; branchId?: string }) => {
        if (
          payload?.doctorId &&
          payload?.date &&
          /^\d{4}-\d{2}-\d{2}$/.test(payload.date)
        )
          socket.join(`queue:${payload.doctorId}:${payload.date}`);
        if (payload?.branchId) socket.join(`branch:${payload.branchId}`);
      },
    );
  });
  return io;
}
export function emitDoctorUpdate(
  branchId: string,
  doctorId: string,
  event: string,
  data: unknown,
): void {
  if (!io) return;
  io.to(`branch:${branchId}`).emit(event, data);
  io.to(`doctor:${doctorId}`).emit(event, data);
}
export function emitQueueUpdate(
  doctorId: string,
  date: string,
  event: string,
  data: unknown,
): void {
  io?.to(`queue:${doctorId}:${date}`).emit(event, data);
}
