import { Server } from "socket.io";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { env } from "../config/env.js";
import { logger } from "./logger.js";
import { allPermissions, SYSTEM_ROLES } from "./permissions.js";
import { resolveUser } from "../middleware/auth.js";
import { Role, User } from "../models/index.js";

const MAX_HTTP_BUFFER_SIZE = 16 * 1024; // 16 KB
const RATE_LIMIT_WINDOW_MS = 10_000;
const RATE_LIMIT_MAX_EVENTS = 30;

const productSubSchema = z.object({
  productId: z.string().refine((val) => isValidObjectId(val), "Invalid productId"),
});

const authRefreshSchema = z.object({
  token: z.string().min(10).max(4096),
});

let ioInstance = null;

function extractHandshakeToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === "string" && authToken.trim()) {
    return authToken.trim();
  }
  const header = socket.handshake.headers?.authorization;
  if (typeof header === "string") {
    const [scheme, token] = header.split(" ");
    if (scheme?.toLowerCase() === "bearer" && token) {
      return token.trim();
    }
  }
  return null;
}

function effectivePermissions(user) {
  if (!user) return [];
  if (user.role === "superadmin") {
    return allPermissions();
  }
  if (user.role === "viewer") {
    return SYSTEM_ROLES.viewer;
  }
  return Array.isArray(user.permissions) ? user.permissions : [];
}

async function applyUserRooms(socket, user) {
  // Leave any existing user/permission rooms before applying the current set
  for (const room of socket.rooms) {
    if (room.startsWith("user:") || room.startsWith("perm:")) {
      await socket.leave(room);
    }
  }
  if (!user) return;
  await socket.join(`user:${user.id}`);
  for (const perm of effectivePermissions(user)) {
    await socket.join(`perm:${perm}`);
  }
}

export function initRealtime(httpServer, options = {}) {
  if (ioInstance) {
    return ioInstance;
  }
  const maxEvents = options.rateLimitMaxEvents ?? RATE_LIMIT_MAX_EVENTS;
  const windowMs = options.rateLimitWindowMs ?? RATE_LIMIT_WINDOW_MS;

  const io = new Server(httpServer, {
    maxHttpBufferSize: options.maxHttpBufferSize ?? MAX_HTTP_BUFFER_SIZE,
    cors: {
      origin(origin, callback) {
        if (!origin || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin is not allowed"));
      },
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  io.use(async (socket, next) => {
    const token = extractHandshakeToken(socket);
    if (!token) {
      if (socket.handshake.auth?.requireAuth) {
        next(new Error("Authentication required"));
        return;
      }
      socket.data.user = null;
      next();
      return;
    }
    try {
      const user = await resolveUser(token);
      socket.data.user = user;
      next();
    } catch (err) {
      next(new Error(err?.message || "Unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    try {
      await applyUserRooms(socket, socket.data.user);
    } catch (err) {
      logger.error({ err, socketId: socket.id }, "Failed to join initial socket rooms");
      socket.disconnect(true);
      return;
    }

    let windowStart = Date.now();
    let eventCount = 0;

    socket.use((_packet, next) => {
      const now = Date.now();
      if (now - windowStart > windowMs) {
        windowStart = now;
        eventCount = 0;
      }
      eventCount += 1;
      if (eventCount > maxEvents) {
        const err = new Error("Socket rate limit exceeded");
        err.data = { code: "SOCKET_RATE_LIMITED" };
        next(err);
        if (eventCount > maxEvents + 5) {
          socket.disconnect(true);
        }
        return;
      }
      next();
    });

    socket.on("product:subscribe", async (payload, ack) => {
      const parsed = productSubSchema.safeParse(payload);
      if (!parsed.success) {
        if (typeof ack === "function") ack({ ok: false, error: "Invalid productId" });
        return;
      }
      await socket.join(`product:${parsed.data.productId}`);
      if (typeof ack === "function") {
        ack({ ok: true, room: `product:${parsed.data.productId}` });
      }
    });

    socket.on("product:unsubscribe", async (payload, ack) => {
      const parsed = productSubSchema.safeParse(payload);
      if (!parsed.success) {
        if (typeof ack === "function") ack({ ok: false, error: "Invalid productId" });
        return;
      }
      await socket.leave(`product:${parsed.data.productId}`);
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("auth:refresh", async (payload, ack) => {
      const parsed = authRefreshSchema.safeParse(payload);
      if (!parsed.success) {
        if (typeof ack === "function") ack({ ok: false, error: "Invalid token payload" });
        return;
      }
      try {
        const refreshedUser = await resolveUser(parsed.data.token);
        if (socket.data.user && socket.data.user.id !== refreshedUser.id) {
          socket.emit("auth:revoked", { reason: "user_mismatch" });
          if (typeof ack === "function") ack({ ok: false, error: "User mismatch" });
          socket.disconnect(true);
          return;
        }
        socket.data.user = refreshedUser;
        await applyUserRooms(socket, refreshedUser);
        if (typeof ack === "function") {
          ack({ ok: true, permissions: effectivePermissions(refreshedUser) });
        }
      } catch (err) {
        socket.emit("auth:revoked", { reason: "token_invalid" });
        if (typeof ack === "function") {
          ack({ ok: false, error: err?.message || "Unauthorized" });
        }
        socket.disconnect(true);
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getIO() {
  return ioInstance;
}

export async function closeRealtime() {
  if (!ioInstance) return;
  const current = ioInstance;
  ioInstance = null;
  await new Promise((resolve) => {
    current.close(() => resolve());
  });
}

export function emitPublic(event, payload) {
  if (!ioInstance) return;
  ioInstance.emit(event, payload);
}

export function emitToPermission(permission, event, payload) {
  if (!ioInstance) return;
  ioInstance.to(`perm:${permission}`).emit(event, payload);
}

export function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
}

export function emitOrderStatus(order) {
  if (!order) return;
  const timeline = order.timeline ?? [];
  const latestEvent = timeline[timeline.length - 1];
  const payload = {
    orderId: String(order._id),
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    trackingNumber: order.trackingNumber ?? "",
    courierName: order.courierName ?? "",
    trackingUrl: order.trackingUrl ?? "",
    deliveredAt: order.deliveredAt ?? null,
    latestEvent: latestEvent
      ? {
          status: latestEvent.status,
          note: latestEvent.note,
          location: latestEvent.location,
          at: latestEvent.at,
          by: latestEvent.by,
        }
      : null,
  };
  emitToPermission("orders:view", "order:status", payload);
  if (order.userId) {
    emitToUser(order.userId, "order:status", payload);
  }
}

export function emitToProduct(productId, event, payload) {
  if (!ioInstance || !productId) return;
  ioInstance.to(`product:${String(productId)}`).emit(event, payload);
}

export async function disconnectUserSockets(userId, reason = "session_revoked") {
  if (!ioInstance || !userId) return;
  const sockets = await ioInstance.in(`user:${String(userId)}`).fetchSockets();
  for (const s of sockets) {
    s.emit("auth:revoked", { reason });
    s.disconnect(true);
  }
}

export async function disconnectSessionSockets(sessionId, reason = "session_revoked") {
  if (!ioInstance || !sessionId) return;
  const target = String(sessionId);
  for (const s of ioInstance.sockets.sockets.values()) {
    if (s.data?.user?.sessionId === target) {
      s.emit("auth:revoked", { reason });
      s.disconnect(true);
    }
  }
}

export async function syncUserSocketPermissions(userId) {
  if (!ioInstance || !userId) return;
  const user = await User.findById(userId).lean();
  if (!user || user.status === "blocked" || user.isActive === false) {
    await disconnectUserSockets(userId, "account_deactivated");
    return;
  }
  let permissions = SYSTEM_ROLES[user.role] ?? [];
  if (user.roleRef) {
    const role = await Role.findById(user.roleRef).lean();
    if (role) {
      permissions = role.permissions;
    }
  }
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    permissions = [...new Set([...permissions, ...user.permissions])];
  }
  if (user.role === "viewer") {
    permissions = SYSTEM_ROLES.viewer;
  }
  const updatedUser = {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    permissions,
  };
  const sockets = await ioInstance.in(`user:${String(userId)}`).fetchSockets();
  for (const s of sockets) {
    s.data.user = { ...(s.data.user || {}), ...updatedUser };
    // RemoteSocket in fetchSockets supports join/leave directly
    for (const room of s.rooms) {
      if (room.startsWith("perm:")) {
        s.leave(room);
      }
    }
    for (const perm of effectivePermissions(updatedUser)) {
      s.join(`perm:${perm}`);
    }
    s.emit("auth:permissions-updated", { permissions: effectivePermissions(updatedUser) });
  }
}
