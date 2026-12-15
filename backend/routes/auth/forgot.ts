import { Router } from "express";
import { asyncHandler, parseBody } from "../../lib/http";
import { emailOnlySchema } from "../../lib/validate";
import { one } from "../../lib/db";
import { createOtp, OtpError } from "../../lib/otp";
import { sendEmail } from "../../lib/email";
import { resetPasswordEmail } from "../../emails/templates";
import { hit, clientIp } from "../../lib/ratelimit";

const router = Router();

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = parseBody(emailOnlySchema, req, res);
    if (!body) return;
    if (!hit(`forgot:${clientIp(req)}`, 10, 60 * 60 * 1000)) {
      return res.status(429).json({ error: "Too many requests. Please try again later." });
    }
    const user = await one<any>("SELECT id, name FROM users WHERE email=$1", [body.email]);
    if (user) {
      try {
        const code = await createOtp(user.id, "RESET_PASSWORD");
        await sendEmail(body.email, resetPasswordEmail(user.name, code, body.email));
      } catch (error) {
        if (!(error instanceof OtpError) || error.code !== "COOLDOWN") console.error("Forgot OTP error:", error);
      }
    }
    res.json({ ok: true }); // identical response whether or not the account exists
  })
);

export default router;
