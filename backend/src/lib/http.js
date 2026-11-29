import { requestMeta } from "./requestId.js";
export function paginationFrom(req, defaultSort = { createdAt: -1 }) {
  const query = req.query;
  const page = Math.max(1, Number(query.page ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit ?? 20) || 20));
  const sortField = typeof query.sortBy === "string" ? query.sortBy : "";
  const direction = String(query.sortOrder ?? "desc").toLowerCase() === "asc" ? 1 : -1;
  const sort = sortField ? { [sortField]: direction } : defaultSort;
  return { page, limit, skip: (page - 1) * limit, sort };
}
export function paginationMeta(pagination, total) {
  return {
    page: pagination.page,
    limit: pagination.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
  };
}
export function ok(res, req, data, message = "OK", status = 200) {
  res.status(status).json({ success: true, message, data, meta: requestMeta(req) });
}
export function okList(res, req, data, total, pagination, message = "OK") {
  res.status(200).json({
    success: true,
    message,
    data,
    meta: { ...requestMeta(req), pagination: paginationMeta(pagination, total) },
  });
}
