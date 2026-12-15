import { Router } from "express";
import bcrypt from "bcryptjs";
import { asyncHandler, parseBody } from "../../lib/http";
import { loginSchema } from "../../lib/validate";
import { one } from "../../lib/db";
import { createSession } from "../../lib/auth";
import { createOtp, OtpError } from "../../lib/otp";
import { sendEmail } from "../../lib/email";
import { verifyEmailEmail } from "../../emails/templates";
import { hit, clientIp } from "../../lib/ratelimit";

const router = Router();
// Cost-12 hash of a random string, compared against when the account does not
// exist so missing accounts take roughly the same time as real ones.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(loginSchema, req, res);
    if (!body) return;
    const ipKey = `login-ip:${clientIp(req)}`;
    const emailKey = `login-email:${body.email}`;
    if (!hit(ipKey, 10, 15 * 60 * 1000) || !hit(emailKey, 10, 15 * 60 * 1000)) {
      return res.status(429).json({ error: "Too many sign-in attempts. Try again in a few minutes." });
    }

    const user = await one<any>(
      "SELECT id, name, email, role, password_hash, email_verified, session_version FROM users WHERE email=$1",
      [body.email]
    );
    const valid = await bcrypt.compare(body.password, user?.password_hash || DUMMY_HASH);
    if (!user || !valid) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (!user.email_verified) {
      try {
        const code = await createOtp(user.id, "VERIFY_EMAIL");
        await sendEmail(user.email, verifyEmailEmail(user.name, code, user.email));
      } catch (error) {
        if (!(error instanceof OtpError) || error.code !== "COOLDOWN") console.error("Login OTP error:", error);
      }
      return res.json({ ok: true, needVerification: true, email: user.email });
    }

    await createSession(res, user, Boolean(body.remember));
    res.json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  })
);

export default router;
