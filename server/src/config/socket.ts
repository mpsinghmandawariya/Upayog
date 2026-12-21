import { Server as HttpServer } from "http";
import jwt, { JwtPayload } from "jsonwebtoken";
import { Server } from "socket.io";
import { env } from "./env";
import { logger } from "./logger";
import { BusinessMemberModel } from "../modules/employees/businessMember.model";

let ioInstance: Server | null = null;

interface SocketJwtPayload extends JwtPayload {
  sub?: string;
}

export function initSocketServer(httpServer: HttpServer): Server {
  const allowedOrigins = env.CLIENT_ORIGIN.split(",").map((o) => o.trim());

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true
    }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      next(new Error("Authentication token required for WebSocket"));
      return;
    }
    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as SocketJwtPayload;
      if (!decoded.sub) {
        next(new Error("Invalid token subject"));
        return;
      }
      socket.data.userId = decoded.sub;
      next();
    } catch {
      next(new Error("Invalid WebSocket token"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("business:join", async (businessId: string) => {
      if (!businessId || !socket.data.userId) return;
      const member = await BusinessMemberModel.findOne({
        businessId,
        userId: socket.data.userId,
        status: "ACTIVE",
        isDeleted: false
      });
      if (member) {
        await socket.join(`business:${businessId}`);
      }
    });
  });

  ioInstance = io;
  logger.info("Socket.IO initialized");
  return io;
}

export function emitBusinessEvent(businessId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`business:${businessId}`).emit(event, payload);
}
