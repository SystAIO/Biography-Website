import { Router } from "express";
import { asyncHandler, parseBody } from "../../lib/http";
import { resendSchema } from "../../lib/validate";
import { one } from "../../lib/db";
import { createOtp, OtpError, resendWaitMs } from "../../lib/otp";
import { sendEmail } from "../../lib/email";
import { verifyEmailEmail, resetPasswordEmail } from "../../emails/templates";
import { hit, clientIp } from "../../lib/ratelimit";

const router = Router();

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(resendSchema, req, res);
    if (!body) return;
    if (!hit(`resend:${clientIp(req)}`, 20, 60 * 60 * 1000)) {
      return res.status(429).json({ error: "Too many requests. Please try again later." });
    }
    const user = await one<any>("SELECT id, name FROM users WHERE email=$1", [body.email]);
    if (!user) return res.json({ ok: true }); // no enumeration

    const wait = await resendWaitMs(user.id, body.purpose);
    if (wait > 0) {
      return res.status(429).json({ error: "Please wait before requesting another code.", retryAfter: Math.ceil(wait / 1000) });
    }
    try {
      const code = await createOtp(user.id, body.purpose);
      const email =
        body.purpose === "VERIFY_EMAIL"
          ? verifyEmailEmail(user.name, code, body.email)
          : resetPasswordEmail(user.name, code, body.email);
      await sendEmail(body.email, email);
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof OtpError) {
        const status = error.code === "TOO_MANY_SENDS" || error.code === "COOLDOWN" ? 429 : 400;
        return res.status(status).json({ error: error.message, retryAfter: error.code === "COOLDOWN" ? Math.ceil((await resendWaitMs(user.id, body.purpose)) / 1000) : undefined });
      }
      throw error;
    }
  })
);

export default router;
