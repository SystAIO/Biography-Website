import { Router } from "express";
import { asyncHandler, parseBody } from "../../lib/http";
import { verifySchema } from "../../lib/validate";
import { one, query } from "../../lib/db";
import { verifyOtp, OtpError } from "../../lib/otp";
import { createSession } from "../../lib/auth";
import { hit, clientIp } from "../../lib/ratelimit";

const router = Router();

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(verifySchema, req, res);
    if (!body) return;
    if (!hit(`verify:${clientIp(req)}`, 20, 15 * 60 * 1000)) {
      return res.status(429).json({ error: "Too many attempts. Please try again later." });
    }
    const user = await one<any>("SELECT id, name, email, role, session_version FROM users WHERE email=$1", [body.email]);
    if (!user) return res.status(400).json({ error: "Invalid or expired code." });

    try {
      await verifyOtp(user.id, "VERIFY_EMAIL", body.code);
    } catch (error) {
      const message = error instanceof OtpError ? error.message : "Invalid or expired code.";
      return res.status(400).json({ error: message });
    }
    await query("UPDATE users SET email_verified=now(), updated_at=now() WHERE id=$1", [user.id]);
    await createSession(res, user, false);
    res.json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  })
);

export default router;
