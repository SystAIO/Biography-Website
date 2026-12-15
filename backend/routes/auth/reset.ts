import { Router } from "express";
import bcrypt from "bcryptjs";
import { asyncHandler, parseBody } from "../../lib/http";
import { resetSchema } from "../../lib/validate";
import { one, query } from "../../lib/db";
import { verifyOtp, OtpError } from "../../lib/otp";
import { clearSession } from "../../lib/auth";
import { sendEmail } from "../../lib/email";
import { passwordChangedEmail } from "../../emails/templates";
import { hit, clientIp } from "../../lib/ratelimit";

const router = Router();

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(resetSchema, req, res);
    if (!body) return;
    if (!hit(`reset:${clientIp(req)}`, 20, 15 * 60 * 1000)) {
      return res.status(429).json({ error: "Too many attempts. Please try again later." });
    }
    const user = await one<any>("SELECT id, name FROM users WHERE email=$1", [body.email]);
    if (!user) return res.status(400).json({ error: "Invalid or expired code." });

    try {
      await verifyOtp(user.id, "RESET_PASSWORD", body.code);
    } catch (error) {
      return res.status(400).json({ error: error instanceof OtpError ? error.message : "Invalid or expired code." });
    }
    const hash = await bcrypt.hash(body.password, 12);
    await query(
      "UPDATE users SET password_hash=$2, session_version=session_version+1, updated_at=now() WHERE id=$1",
      [user.id, hash]
    );
    clearSession(res);
    await sendEmail(body.email, passwordChangedEmail(user.name));
    res.json({ ok: true });
  })
);

export default router;
