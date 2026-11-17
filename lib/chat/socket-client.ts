"use client";

import { io, Socket } from "socket.io-client";

let socketInstance: Socket | null = null;
let connectionPromise: Promise<Socket | null> | null = null;

export async function getSocket(): Promise<Socket | null> {
  if (typeof window === "undefined") return null;

  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    try {
      const res = await fetch("/api/auth/socket-token", { credentials: "include" });
      if (!res.ok) {
        return null;
      }
      const data = await res.json();
      const token = data.token;

      if (!token) {
        return null;
      }

      const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:3001";

      if (socketInstance) {
        socketInstance.disconnect();
      }

      socketInstance = io(socketUrl, {
        auth: { token },
        withCredentials: true,
        transports: ["websocket", "polling"],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 2000,
      });

      return new Promise<Socket | null>((resolve) => {
        socketInstance?.on("connect", () => {
          resolve(socketInstance);
        });

        socketInstance?.on("connect_error", (err) => {
          console.warn("[Socket Client] Connection notice:", err.message);
          resolve(socketInstance); // still resolve so client has instance for retry
        });
      });
    } catch (err) {
      console.error("[Socket Client] Initialization error:", err);
      return null;
    } finally {
      connectionPromise = null;
    }
  })();

  return connectionPromise;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
