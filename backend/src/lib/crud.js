import { Router } from "express";
import { AppError } from "./AppError.js";
import { ok, okList, paginationFrom } from "./http.js";
import { logActivity } from "./activity.js";
import { requireAuth, requireAdmin, requirePermission } from "../middleware/auth.js";
function cleanQuery(req, options) {
  const filter = { ...(options.filter?.(req) ?? {}) };
  const query = req.query;
  for (const field of options.queryFields ?? []) {
    const value = query[field];
    if (value !== undefined && value !== "" && value !== "all") {
      filter[field] = value;
    }
  }
  if (query.isActive !== undefined && query.isActive !== "") {
    filter.isActive = String(query.isActive) === "true";
  }
  const search = typeof query.search === "string" ? query.search.trim() : "";
  if (search && (options.searchFields?.length ?? 0) > 0) {
    filter.$or = (options.searchFields ?? []).map((field) => ({
      [field]: { $regex: search, $options: "i" },
    }));
  }
  return filter;
}
/** Generates consistent list/read/create/update/delete endpoints for simple resources. */
export function crudRouter(options) {
  if (!options?.module) {
    throw new Error("crudRouter requires a module name");
  }
  const router = Router();
  const readGuard = options.publicRead
    ? []
    : [requireAuth, requireAdmin, requirePermission(options.module, "view")];
  const createGuard = [requireAuth, requireAdmin, requirePermission(options.module, "create")];
  const updateGuard = [requireAuth, requireAdmin, requirePermission(options.module, "update")];
  const deleteGuard = [requireAuth, requireAdmin, requirePermission(options.module, "delete")];
  router.get("/", ...readGuard, async (req, res) => {
    const pagination = paginationFrom(req, options.defaultSort);
    const filter = cleanQuery(req, options);
    let query = options.model
      .find(filter)
      .sort(pagination.sort)
      .skip(pagination.skip)
      .limit(pagination.limit);
    if (options.populate?.length) {
      query = query.populate(options.populate.join(" "));
    }
    const [items, total] = await Promise.all([
      query.lean().exec(),
      options.model.countDocuments(filter).exec(),
    ]);
    okList(res, req, items, total, pagination);
  });
  router.get("/:id", ...readGuard, async (req, res) => {
    const item = await options.model.findById(req.params.id).exec();
    if (!item) {
      throw AppError.notFound("Resource not found");
    }
    ok(res, req, item);
  });
  router.post("/", ...createGuard, async (req, res) => {
    const data = options.createSchema ? options.createSchema.parse(req.body) : req.body;
    const prepared = options.beforeCreate ? await options.beforeCreate(data, req) : data;
    const item = await options.model.create(prepared);
    await logActivity(req, {
      action: "create",
      module: options.module,
      entityId: String(item._id),
      details: { name: item.name ?? item.title ?? item.code ?? "" },
    });
    await options.afterChange?.("create", item, req);
    ok(res, req, item, "Created successfully", 201);
  });
  router.patch("/:id", ...updateGuard, async (req, res) => {
    const data = options.updateSchema ? options.updateSchema.parse(req.body) : req.body;
    const prepared = options.beforeUpdate ? await options.beforeUpdate(data, req) : data;
    const item = await options.model
      .findByIdAndUpdate(req.params.id, prepared, {
        returnDocument: "after",
        runValidators: true,
      })
      .exec();
    if (!item) {
      throw AppError.notFound("Resource not found");
    }
    await logActivity(req, {
      action: "update",
      module: options.module,
      entityId: String(item._id),
    });
    await options.afterChange?.("update", item, req);
    ok(res, req, item, "Updated successfully");
  });
  router.delete("/:id", ...deleteGuard, async (req, res) => {
    const item = await options.model.findByIdAndDelete(req.params.id).exec();
    if (!item) {
      throw AppError.notFound("Resource not found");
    }
    await logActivity(req, {
      action: "delete",
      module: options.module,
      entityId: String(item._id),
    });
    await options.afterChange?.("delete", item, req);
    ok(res, req, { id: req.params.id }, "Deleted successfully");
  });
  return router;
}
