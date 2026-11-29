import { AppError } from "../lib/AppError.js";
const UNSAFE_KEY = /^\$|\./;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
export function sanitizeObject(value, path = "") {
  if (Array.isArray(value)) {
    const removedKeys = [];
    const items = value.map((item, index) => {
      const result = sanitizeObject(item, `${path}[${index}]`);
      removedKeys.push(...result.removedKeys);
      return result.value;
    });
    return { value: items, removedKeys };
  }
  if (value !== null && typeof value === "object") {
    const output = {};
    const removedKeys = [];
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key;
      if (UNSAFE_KEY.test(key) || FORBIDDEN_KEYS.has(key)) {
        removedKeys.push(childPath);
        continue;
      }
      const result = sanitizeObject(child, childPath);
      output[key] = result.value;
      removedKeys.push(...result.removedKeys);
    }
    return { value: output, removedKeys };
  }
  return { value, removedKeys: [] };
}
export const sanitizeRequestBody = (req, _res, next) => {
  if (req.body === undefined || req.body === null || Buffer.isBuffer(req.body)) {
    next();
    return;
  }
  const { value, removedKeys } = sanitizeObject(req.body);
  if (removedKeys.length > 0) {
    next(
      new AppError("Request body contains unsupported keys", 400, {
        code: "UNSAFE_BODY",
        details: { removedKeys },
      }),
    );
    return;
  }
  req.body = value;
  next();
};
