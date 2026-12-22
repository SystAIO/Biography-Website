/**
 * CelebBio API. Standalone Express service. The Next.js frontend proxies
 * /api/* and /uploads/* here, so the browser only talks to one origin and the
 * session cookie stays first-party. Files are stored on this server in ./uploads.
 */
import "dotenv/config";
import express, { type Request, type Response, type NextFunction } from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
import fs from "fs";

import { verifyOrigin } from "./lib/auth";
import { getPool } from "./lib/db";

import signup from "./routes/auth/signup";
import verify from "./routes/auth/verify";
import resend from "./routes/auth/resend";
import login from "./routes/auth/login";
import logout from "./routes/auth/logout";
import me from "./routes/auth/me";
import forgot from "./routes/auth/forgot";
import reset from "./routes/auth/reset";

import stats from "./routes/public/stats";
import categories from "./routes/public/categories";
import celebrities from "./routes/public/celebrities";
import detail from "./routes/public/detail";
import view from "./routes/public/view";

import userBiographies from "./routes/user/biographies";
import userBiographyId from "./routes/user/biography-id";

import adminStats from "./routes/admin/stats";
import adminBiographies from "./routes/admin/biographies";
import adminReview from "./routes/admin/review";
import adminCategories from "./routes/admin/categories";
import adminUsers from "./routes/admin/users";
import psychometric from "./routes/psychometric";
import adminPsychometric from "./routes/admin/psychometric";

import upload from "./routes/upload";
import devEmails from "./routes/dev/emails";

const app = express();
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const PORT = Number(process.env.PORT || 4000);

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: "20mb" }));
app.use(cookieParser());
app.use(verifyOrigin);

// Files live on the server, outside the Next.js bundle.
const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./uploads");
fs.mkdirSync(uploadDir, { recursive: true });
app.use("/uploads", express.static(uploadDir, { maxAge: "7d", fallthrough: false }));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "celebbio-backend" }));
if (process.env.NODE_ENV !== "production") app.use("/dev/emails", devEmails);

// Auth
app.use("/api/auth/signup", signup);
app.use("/api/auth/verify-email", verify);
app.use("/api/auth/resend-code", resend);
app.use("/api/auth/login", login);
app.use("/api/auth/logout", logout);
app.use("/api/auth/me", me);
app.use("/api/auth/forgot-password", forgot);
app.use("/api/auth/reset-password", reset);

// Public
app.use("/api/stats", stats);
app.use("/api/categories", categories);
// `/featured` and `/` are handled before the `/:slug` detail route.
app.use("/api/celebrities", celebrities);
app.use("/api/celebrities", detail);
app.use("/api/celebrities", view);

// User
app.use("/api/me/biographies", userBiographies);
app.use("/api/me/biographies", userBiographyId);

// Admin
app.use("/api/admin/stats", adminStats);
app.use("/api/admin/biographies", adminBiographies);
app.use("/api/admin/biographies", adminReview);
app.use("/api/admin/categories", adminCategories);
app.use("/api/admin/users", adminUsers);
app.use("/api/admin/psychometric", adminPsychometric);

// Psychometric test (optional, linked to the signed-in user)
app.use("/api/psychometric", psychometric);

// Uploads
app.use("/api/upload", upload);

app.use((_req, res) => res.status(404).json({ error: "Not found." }));

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled API error:", error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

app.listen(PORT, () => {
  console.log(`CelebBio API listening on http://localhost:${PORT}`);
  getPool().query("SELECT 1").then(
    () => console.log("PostgreSQL connected."),
    (err) => console.error("PostgreSQL connection failed:", err.message)
  );
});
