import { Router } from "express";
import { z } from "zod";
import { crudRouter } from "../lib/crud.js";
import { ok, okList, paginationFrom } from "../lib/http.js";
import { hashPassword } from "../lib/password.js";
import { disconnectUserSockets } from "../lib/realtime.js";
import { AppError } from "../lib/AppError.js";
import {
  requireAuth,
  requireAdmin,
  requirePermission,
  requireSuperadmin,
} from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { allPermissions, SYSTEM_ROLES } from "../lib/permissions.js";
import { Order } from "../models/commerce.js";
import { Role, Session, User } from "../models/index.js";
export const userRouter = Router();
const admin = [requireAuth, requireAdmin];
const requireSuperadminOrViewerRead = (req, res, next) => {
  if (req.user?.role === "viewer" && req.method === "GET") {
    requirePermission("roles", "view")(req, res, next);
    return;
  }
  requireSuperadmin(req, res, next);
};
userRouter.use(
  "/roles",
  requireAuth,
  requireAdmin,
  requireSuperadminOrViewerRead,
  crudRouter({
    model: Role,
    module: "roles",
    createSchema: z.object({
      name: z.string().min(2),
      slug: z.string().min(2),
      description: z.string().optional(),
      permissions: z.array(z.string()).default([]),
      isActive: z.boolean().default(true),
    }),
    updateSchema: z.object({
      name: z.string().min(2).optional(),
      description: z.string().optional(),
      permissions: z.array(z.string()).optional(),
      isActive: z.boolean().optional(),
    }),
    searchFields: ["name", "slug"],
  }),
);
userRouter.get(
  "/permissions",
  requireAuth,
  requireAdmin,
  requireSuperadminOrViewerRead,
  (req, res) => {
    ok(res, req, { modules: SYSTEM_ROLES, available: allPermissions() });
  },
);
const listUsers = async (req, res, roleFilter) => {
  const pagination = paginationFrom(req, { createdAt: -1 });
  const query = { role: roleFilter };
  if (typeof req.query.search === "string" && req.query.search) {
    query.$or = [
      { name: { $regex: req.query.search, $options: "i" } },
      { email: { $regex: req.query.search, $options: "i" } },
      { mobile: { $regex: req.query.search, $options: "i" } },
    ];
  }
  if (req.query.status) {
    query.status = req.query.status;
  }
  const [items, total] = await Promise.all([
    User.find(query)
      .select("-passwordHash")
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    User.countDocuments(query),
  ]);
  okList(res, req, items, total, pagination);
};
userRouter.get("/customers", ...admin, requirePermission("customers", "view"), (req, res) =>
  listUsers(req, res, "customer"),
);
userRouter.get(
  "/customers/:id",
  ...admin,
  requirePermission("customers", "view"),
  async (req, res) => {
    const user = await User.findOne({ _id: req.params.id, role: "customer" })
      .select("-passwordHash")
      .lean();
    if (!user) {
      throw AppError.notFound("Customer not found");
    }
    const orders = await Order.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20).lean();
    ok(res, req, { ...user, orders, orderCount: orders.length });
  },
);
userRouter.patch(
  "/customers/:id",
  ...admin,
  requirePermission("customers", "update"),
  validate({
    body: z.object({
      status: z.enum(["active", "blocked"]).optional(),
      isActive: z.boolean().optional(),
      name: z.string().optional(),
      mobile: z.string().optional(),
    }),
  }),
  async (req, res) => {
    const user = await User.findOneAndUpdate({ _id: req.params.id, role: "customer" }, req.body, {
      returnDocument: "after",
      runValidators: true,
    }).select("-passwordHash");
    if (!user) {
      throw AppError.notFound("Customer not found");
    }
    if (user.status === "blocked" || !user.isActive) {
      await Session.updateMany(
        { userId: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      await disconnectUserSockets(user._id, "account_deactivated");
    }
    ok(res, req, user, "Customer updated");
  },
);
userRouter.get("/staff", ...admin, requirePermission("roles", "view"), (req, res) =>
  listUsers(req, res, "staff"),
);
userRouter.post(
  "/staff",
  ...admin,
  requireSuperadmin,
  requirePermission("roles", "create"),
  validate({
    body: z.object({
      name: z.string().min(2),
      email: z.email(),
      password: z.string().min(8).max(128),
      mobile: z.string().optional(),
      role: z.enum(["staff", "admin"]).default("staff"),
      roleRef: z.string().optional(),
      permissions: z.array(z.string()).default([]),
    }),
  }),
  async (req, res) => {
    if (await User.findOne({ email: req.body.email })) {
      throw AppError.conflict("This email is already registered");
    }
    const user = await User.create({
      ...req.body,
      passwordHash: await hashPassword(req.body.password),
      isVerified: true,
      isActive: true,
    });
    const result = user.toObject({ versionKey: false });
    delete result.passwordHash;
    ok(res, req, result, "Staff account created", 201);
  },
);
userRouter.patch(
  "/staff/:id",
  ...admin,
  requireSuperadmin,
  requirePermission("roles", "update"),
  validate({
    body: z.object({
      name: z.string().optional(),
      mobile: z.string().optional(),
      role: z.enum(["staff", "admin", "superadmin"]).optional(),
      roleRef: z.string().nullable().optional(),
      permissions: z.array(z.string()).optional(),
      isActive: z.boolean().optional(),
      status: z.enum(["active", "blocked"]).optional(),
    }),
  }),
  async (req, res) => {
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: { $in: ["staff", "admin", "superadmin"] } },
      req.body,
      { returnDocument: "after", runValidators: true },
    ).select("-passwordHash");
    if (!user) {
      throw AppError.notFound("Staff account not found");
    }
    await Session.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    await disconnectUserSockets(
      user._id,
      user.status === "blocked" || !user.isActive ? "account_deactivated" : "permissions_updated",
    );
    ok(res, req, user, "Staff account updated");
  },
);
userRouter.delete(
  "/staff/:id",
  ...admin,
  requireSuperadmin,
  requirePermission("roles", "delete"),
  async (req, res) => {
    const user = await User.findOneAndDelete({
      _id: req.params.id,
      role: { $in: ["staff", "admin"] },
    });
    if (!user) {
      throw AppError.notFound("Staff account not found");
    }
    await Session.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    await disconnectUserSockets(user._id, "account_deleted");
    ok(res, req, { id: req.params.id }, "Staff account deleted");
  },
);
userRouter.patch(
  "/staff/:id/password",
  ...admin,
  requireSuperadmin,
  requirePermission("roles", "update"),
  validate({
    body: z.object({ password: z.string().min(8).max(128) }),
  }),
  async (req, res) => {
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: { $in: ["staff", "admin"] } },
      {
        $set: {
          passwordHash: await hashPassword(req.body.password),
          loginFailures: 0,
          loginLockedUntil: null,
          loginLockAlertAt: null,
        },
      },
    );
    if (!user) {
      throw AppError.notFound("Staff account not found");
    }
    await Session.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    await disconnectUserSockets(user._id, "password_changed");
    ok(res, req, { updated: true }, "Password changed");
  },
);
