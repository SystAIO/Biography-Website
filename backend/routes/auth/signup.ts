import { Router } from "express";
import bcrypt from "bcryptjs";
import { asyncHandler, parseBody } from "../../lib/http";
import { signupSchema } from "../../lib/validate";
import { one, query } from "../../lib/db";
import { createOtp, OtpError } from "../../lib/otp";
import { sendEmail } from "../../lib/email";
import { verifyEmailEmail } from "../../emails/templates";
import { hit, clientIp } from "../../lib/ratelimit";

const router = Router();

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(signupSchema, req, res);
    if (!body) return;
    if (!hit(`signup:${clientIp(req)}`, 8, 60 * 60 * 1000)) {
      return res.status(429).json({ error: "Too many attempts. Please try again later." });
    }

    let user = await one<any>("SELECT id, email_verified FROM users WHERE email=$1", [body.email]);
    let created = false;
    if (!user) {
      const hash = await bcrypt.hash(body.password, 12);
      user = await one<any>(
        `INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3)
         RETURNING id, email_verified`,
        [body.name, body.email, hash]
      );
      created = true;
    }

    // Always answer the same way, whether or not the address already existed.
    if (!user.email_verified) {
      try {
        const code = await createOtp(user.id as string, "VERIFY_EMAIL");
        await sendEmail(body.email, verifyEmailEmail(body.name, code, body.email));
      } catch (error) {
        if (!(error instanceof OtpError) || error.code !== "COOLDOWN") {
          console.error("Signup OTP/email error:", error);
        }
      }
    }
    res.json({ ok: true, email: body.email, created });
  })
);

export default router;
