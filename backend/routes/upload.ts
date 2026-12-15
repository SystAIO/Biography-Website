import { Router } from "express";
import { requireAuth } from "../lib/auth";
import { upload, validateFile, saveFile, type AllowedKind } from "../lib/upload";

const router = Router();

const ALLOWED: Record<string, AllowedKind> = {
  profile: "image",
  award: "image",
  publication: "pdf",
  certificate: "image-or-pdf",
  other: "image-or-pdf",
};

router.post("/", requireAuth, upload.single("file"), (req, res) => {
  const file = req.file;
  if (!file) return res.status(400).json({ error: "No file was uploaded." });
  const kind = ALLOWED[String(req.body?.kind || "other")] || "image-or-pdf";
  const ext = validateFile(file, kind);
  if (!ext) {
    return res.status(400).json({
      error:
        kind === "pdf"
          ? "Only real PDF files up to 10 MB are accepted."
          : "Only JPG, PNG or WebP images (and PDFs where allowed), up to 10 MB, are accepted.",
    });
  }
  res.status(201).json(saveFile(file, ext));
});

export default router;
