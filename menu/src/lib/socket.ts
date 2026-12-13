import { io, Socket } from 'socket.io-client';

// In dev mode, the Vite proxy handles /socket.io so we connect to the same origin (works on localhost & LAN).
// In production, set VITE_API_URL to the real backend URL.
const SOCKET_URL = import.meta.env.VITE_API_URL || '';

let socket: Socket | null = null;
let activeOrderId: string | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL || window.location.origin, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
    });
    socket.on('connect', () => {
      if (activeOrderId) {
        socket?.emit('order:track', activeOrderId);
      }
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
  }
  return s;
}

export function disconnectSocket() {
  activeOrderId = null;
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function trackOrder(orderId: string) {
  activeOrderId = orderId;
  const s = connectSocket();
  if (s.connected) {
    s.emit('order:track', orderId);
  }
}

export function untrackOrder(orderId: string) {
  if (activeOrderId === orderId) {
    activeOrderId = null;
  }
  if (socket?.connected) {
    socket.emit('order:untrack', orderId);
  }
}
