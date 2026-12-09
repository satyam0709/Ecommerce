import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { env } from "../config/env.js";
import { AppError } from "./AppError.js";
const MIME_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
};
export function matchesMime(buffer, mime) {
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === "image/png") {
    return buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mime === "image/webp") {
    return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  }
  if (mime === "image/gif") {
    return ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6));
  }
  if (mime === "video/mp4") {
    return buffer.toString("ascii", 4, 8) === "ftyp";
  }
  return false;
}
export function uploadsDirectory() {
  return path.resolve(process.cwd(), env.UPLOAD_DIR);
}
/** Accepts a data URL (data:image/png;base64,...) and stores it on disk. */
export async function storeDataUrl(dataUrl, prefix = "file") {
  const match = /^data:([^;]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match || !match[1] || !match[2]) {
    throw AppError.badRequest("Expected a base64 data URL (data:<mime>;base64,<data>)");
  }
  const mime = match[1].toLowerCase();
  const extension = MIME_EXTENSIONS[mime];
  if (!extension) {
    throw AppError.badRequest(`Unsupported file type: ${mime}`);
  }
  const buffer = Buffer.from(match[2].replace(/\s/g, ""), "base64");
  if (buffer.length === 0 || buffer.length > env.MAX_UPLOAD_MB * 1024 * 1024) {
    throw AppError.badRequest(`File must be between 1 byte and ${env.MAX_UPLOAD_MB} MB`);
  }
  if (!matchesMime(buffer, mime)) {
    throw AppError.badRequest("File content does not match the declared image or video type");
  }
  await mkdir(uploadsDirectory(), { recursive: true });
  const safePrefix =
    String(prefix)
      .replace(/[^a-z0-9-]/gi, "")
      .slice(0, 40) || "file";
  const filename = `${safePrefix}-${Date.now()}-${randomBytes(12).toString("hex")}.${extension}`;
  await writeFile(path.join(uploadsDirectory(), filename), buffer);
  return `/uploads/${filename}`;
}
export async function storeMany(dataUrls, prefix = "image") {
  if (!Array.isArray(dataUrls)) {
    return [];
  }
  const stored = [];
  for (const item of dataUrls) {
    if (typeof item === "string" && item.startsWith("data:")) {
      stored.push(await storeDataUrl(item, prefix));
    } else if (typeof item === "string" && item.startsWith("/uploads/")) {
      stored.push(item);
    } else if (typeof item === "string" && /^https?:\/\//.test(item)) {
      stored.push(item);
    }
  }
  return stored;
}
export async function removeUpload(url) {
  if (!url.startsWith("/uploads/")) {
    return;
  }
  const filename = path.basename(url);
  try {
    await unlink(path.join(uploadsDirectory(), filename));
  } catch (error) {
    if (error?.code !== "ENOENT") {
      throw error;
    }
  }
}
