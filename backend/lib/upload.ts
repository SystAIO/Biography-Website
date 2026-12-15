/**
 * Server-side file storage. Files are validated by MIME type AND magic bytes,
 * size-capped, renamed to a random UUID and written outside the app bundle to
 * UPLOAD_DIR (./uploads). They are served at /uploads/<name>.
 */
import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { STATIC_BASE } from "./config";

const MAX_MB = Number(process.env.MAX_UPLOAD_MB || 10);
const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./uploads");
fs.mkdirSync(uploadDir, { recursive: true });

/** Multer memory storage — we validate bytes before anything hits the disk. */
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024 },
});

export type AllowedKind = "image" | "pdf" | "image-or-pdf";

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function hasMagic(bytes: Buffer, signature: number[] | string, offset = 0): boolean {
  if (typeof signature === "string") {
    return bytes.subarray(offset, offset + signature.length).toString("latin1") === signature;
  }
  return signature.every((byte, i) => bytes[offset + i] === byte);
}

/** Returns the safe extension when type and magic bytes agree, else null. */
export function validateFile(file: Express.Multer.File, kind: AllowedKind): string | null {
  const bytes = file.buffer;
  const mime = file.mimetype.toLowerCase();

  if (kind === "image" || kind === "image-or-pdf") {
    if (IMAGE_TYPES[mime]) {
      const ext = IMAGE_TYPES[mime];
      const valid =
        (ext === "jpg" && hasMagic(bytes, [0xff, 0xd8, 0xff])) ||
        (ext === "png" && hasMagic(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
        (ext === "webp" && hasMagic(bytes, "RIFF") && hasMagic(bytes, "WEBP", 8));
      if (valid) return ext;
    }
  }
  if (kind === "pdf" || kind === "image-or-pdf") {
    if (mime === "application/pdf" && hasMagic(bytes, "%PDF-")) return "pdf";
  }
  return null;
}

/** Persist a validated buffer and return its public, same-origin URL. */
export function saveFile(file: Express.Multer.File, ext: string): { url: string; name: string; size: number; type: string } {
  const name = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(uploadDir, name), file.buffer);
  return {
    url: `${STATIC_BASE}/${name}`,
    name: file.originalname,
    size: file.size,
    type: file.mimetype,
  };
}

export function removeFile(url: string): void {
  const base = path.basename(url);
  const file = path.join(uploadDir, base);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}
