import { ActivityLog } from "../models/system.js";
export async function logActivity(req, input) {
  try {
    await ActivityLog.create({
      actorId: req.user?.id ?? null,
      actorName: req.user?.name ?? input.actorName ?? "system",
      action: input.action,
      module: input.module ?? "",
      entityId: input.entityId ?? "",
      details: input.details ?? {},
      ip: req.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.ip ?? "",
      userAgent: (req.get("user-agent") ?? "").slice(0, 300),
    });
  } catch {
    // Auditing must never block a business operation.
  }
}
