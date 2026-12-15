import { io, type Socket } from 'socket.io-client';

/**
 * One shared Socket.IO connection (same origin; Vite proxies /socket.io in dev).
 * AuthProvider connects it after sign-in and disconnects it on sign-out.
 */
export const socket: Socket = io({ autoConnect: false, withCredentials: true });
