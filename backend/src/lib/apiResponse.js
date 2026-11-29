export function sendSuccess(res, data, { status = 200, message = "OK", meta } = {}) {
  const body = { success: true, message, data };
  if (meta) {
    body.meta = meta;
  }
  res.status(status).json(body);
}
export function sendError(res, message, { status, code, errors, meta }) {
  const body = { success: false, message, code };
  if (errors !== undefined) {
    body.errors = errors;
  }
  if (meta) {
    body.meta = meta;
  }
  res.status(status).json(body);
}
