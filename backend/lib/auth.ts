/**
 * Session auth: signed JWT in an httpOnly cookie, verified against the user's
 * current sessionVersion in Postgres on every request (so a password reset
 * invalidates every existing session instantly).
 */
import { Request, Response, NextFunction } from "express";
import { SignJWT, jwtVerify } from "jose";
import { one } from "./db";

export const COOKIE_NAME = "celebbio_session";
const SECRET = new TextEncoder().encode(
  process.env.SESSION_SECRET || "dev-only-session-secret-change-me"
);

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  sessionVersion: number;
  emailVerified: string | null;
};

declare global {
  namespace Express {
    interface Request {
      user?: SessionUser;
    }
  }
}

export async function createSession(
  res: Response,
  user: { id: string; role: string; sessionVersion?: number },
  remember: boolean
): Promise<void> {
  const maxAge = remember ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60;
  // Some callers pass the raw Postgres row (session_version), others the
  // camelCase SessionUser — accept both so the version is always embedded.
  const version = user.sessionVersion ?? (user as any).session_version ?? 0;
  const token = await new SignJWT({
    userId: user.id,
    role: user.role,
    sessionVersion: version,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(SECRET);

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAge * 1000,
  });
}

export function clearSession(res: Response): void {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "lax", path: "/" });
}

/** Verify the token and re-read the user + sessionVersion from Postgres. */
export async function loadSessionUser(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, SECRET);
    if (!payload.userId || typeof payload.userId !== "string") return null;
    const row = await one<any>(
      `SELECT id, name, email, role, session_version, email_verified
         FROM users WHERE id = $1`,
      [payload.userId]
    );
    if (!row) return null;
    if (Number(payload.sessionVersion) !== Number(row.session_version)) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      sessionVersion: Number(row.session_version),
      emailVerified: row.email_verified ? String(row.email_verified) : null,
    };
  } catch {
    return null;
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  const user = await loadSessionUser(token);
  if (user) req.user = user;
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  const user = await loadSessionUser(token);
  if (!user) return res.status(401).json({ error: "You must sign in to continue." });
  req.user = user;
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[COOKIE_NAME];
  const user = await loadSessionUser(token);
  if (!user) return res.status(401).json({ error: "You must sign in to continue." });
  if (user.role !== "ADMIN") return res.status(403).json({ error: "Admin access required." });
  req.user = user;
  next();
}

/**
 * Same-origin check for mutating requests. The app is served through the
 * Next.js proxy, so Origin/Referer carry the frontend origin.
 */
export function verifyOrigin(req: Request, res: Response, next: NextFunction) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const origin = req.headers.origin || req.headers.referer;
  if (!origin) return next(); // curl / same-origin navigation without Origin
  let host: string;
  try {
    host = new URL(String(origin)).host;
  } catch {
    return res.status(403).json({ error: "Invalid origin." });
  }
  const allowed = new Set(
    [process.env.FRONTEND_URL, "http://localhost:3000", "http://127.0.0.1:3000"]
      .filter(Boolean)
      .map((u) => new URL(String(u)).host)
  );
  allowed.add(req.headers.host || "");
  if (!allowed.has(host)) return res.status(403).json({ error: "Cross-origin request blocked." });
  next();
}
