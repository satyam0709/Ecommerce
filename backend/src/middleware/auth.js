import { env } from "../config/env.js";
import { AppError } from "../lib/AppError.js";
import { verifyJwt } from "../lib/jwt.js";
import { permissionKey, SYSTEM_ROLES } from "../lib/permissions.js";
import { Role, Session, User } from "../models/index.js";
function extractToken(header) {
  if (!header) {
    return null;
  }
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
}
export async function resolveUser(token) {
  let payload;
  try {
    payload = verifyJwt(token, env.JWT_SECRET);
  } catch {
    throw AppError.unauthorized("Invalid or expired access token");
  }
  if (payload.type !== "access") {
    throw AppError.unauthorized("Invalid token type");
  }
  if (
    !payload.sid ||
    !(await Session.exists({
      _id: payload.sid,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }))
  ) {
    throw AppError.unauthorized("Session has been revoked");
  }
  const user = await User.findById(payload.sub).lean();
  if (!user) {
    throw AppError.unauthorized("Account no longer exists");
  }
  if (user.status === "blocked" || user.isActive === false) {
    throw AppError.forbidden("This account has been deactivated");
  }
  if (user.role === "customer" && !user.isVerified) {
    throw AppError.forbidden("Please verify your email before continuing");
  }
  let permissions = SYSTEM_ROLES[user.role] ?? [];
  if (user.roleRef) {
    const role = await Role.findById(user.roleRef).lean();
    if (role) {
      permissions = role.isSystem
        ? [...new Set([...permissions, ...(role.permissions ?? [])])]
        : (role.permissions ?? []);
    }
  }
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    permissions = [...new Set([...permissions, ...user.permissions])];
  }
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    permissions,
    sessionId: String(payload.sid),
  };
}
export const requireAuth = async (req, _res, next) => {
  const token = extractToken(req.get("authorization"));
  if (!token) {
    next(AppError.unauthorized());
    return;
  }
  try {
    req.user = await resolveUser(token);
    next();
  } catch (error) {
    next(error);
  }
};
export const optionalAuth = async (req, _res, next) => {
  const token = extractToken(req.get("authorization"));
  if (!token) {
    next();
    return;
  }
  try {
    req.user = await resolveUser(token);
  } catch {
    // An invalid optional token is treated as anonymous.
  }
  next();
};
export const requireAdmin = (req, _res, next) => {
  if (!req.user) {
    next(AppError.unauthorized());
    return;
  }
  if (!["admin", "staff", "manager", "superadmin"].includes(req.user.role)) {
    next(AppError.forbidden("Admin access required"));
    return;
  }
  next();
};
export const requireSuperadmin = (req, _res, next) => {
  if (req.user?.role !== "superadmin") {
    next(AppError.forbidden("Superadmin access required"));
    return;
  }
  next();
};
export function hasPermission(user, module, action) {
  return (
    user?.role === "superadmin" ||
    user?.permissions?.includes(permissionKey(module, action)) === true
  );
}
export function requirePermission(module, action) {
  return (req, _res, next) => {
    if (!req.user) {
      next(AppError.unauthorized());
      return;
    }
    if (hasPermission(req.user, module, action)) {
      next();
      return;
    }
    next(AppError.forbidden(`Missing ${permissionKey(module, action)} permission`));
  };
}
