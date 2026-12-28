'use client';

import { io, type Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:4000';
let socket: Socket | null = null;
export function getSocket(): Socket {
  if (!socket) socket = io(SOCKET_URL, { autoConnect: false, transports: ['websocket', 'polling'], withCredentials: true });
  return socket;
}
export function connectSocket(): Socket {
  const instance = getSocket();
  if (!instance.connected) instance.connect();
  return instance;
}
export function subscribeToQueue(input: { doctorId?: string; date?: string; branchId?: string }): Socket {
  const instance = connectSocket();
  instance.emit('queue:subscribe', input);
  return instance;
}
export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
