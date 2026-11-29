export function getRequestId(req) {
  const id = req.id;
  if (typeof id === "string" && id.length > 0) {
    return id;
  }
  if (typeof id === "number") {
    return String(id);
  }
  return undefined;
}
export function requestMeta(req) {
  const requestId = getRequestId(req);
  return requestId ? { requestId } : undefined;
}
