/**
 * Six-digit OTP lifecycle. Only an HMAC hash is ever stored — the plaintext
 * code exists in memory just long enough to hand to the email sender.
 */
import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { one, query } from "./db";

export type OtpPurpose = "VERIFY_EMAIL" | "RESET_PASSWORD";

export class OtpError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const SECRET = process.env.OTP_HMAC_SECRET || "dev-only-otp-secret-change-me";

export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtp(userId: string, purpose: OtpPurpose, code: string): string {
  return createHmac("sha256", SECRET).update(`${userId}:${purpose}:${code}`).digest("hex");
}

/** Milliseconds remaining before the 60-second resend cooldown ends. */
export async function resendWaitMs(userId: string, purpose: OtpPurpose): Promise<number> {
  const row = await one<any>(
    `SELECT created_at FROM otp_tokens
      WHERE user_id = $1 AND purpose = $2
      ORDER BY created_at DESC LIMIT 1`,
    [userId, purpose]
  );
  if (!row) return 0;
  const elapsed = Date.now() - new Date(row.created_at).getTime();
  return Math.max(0, 60_000 - elapsed);
}

/** Max 5 sends per email/purpose per rolling hour. */
async function enforceHourlyLimit(userId: string, purpose: OtpPurpose) {
  const row = await one<any>(
    `SELECT COUNT(*)::int AS n FROM otp_tokens
      WHERE user_id = $1 AND purpose = $2 AND created_at > now() - interval '1 hour'`,
    [userId, purpose]
  );
  if (Number(row?.n ?? 0) >= 5) {
    throw new OtpError("TOO_MANY_SENDS", "Too many codes requested. Please try again later.");
  }
}

/**
 * Creates a fresh code. A new code invalidates all older unconsumed ones.
 * Returns the plaintext code and the token id.
 */
export async function createOtp(userId: string, purpose: OtpPurpose): Promise<string> {
  await enforceHourlyLimit(userId, purpose);
  const wait = await resendWaitMs(userId, purpose);
  if (wait > 0) {
    throw new OtpError("COOLDOWN", `Please wait ${Math.ceil(wait / 1000)} seconds before requesting another code.`);
  }
  const code = generateOtp();
  await query(
    `UPDATE otp_tokens SET consumed_at = now()
      WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL`,
    [userId, purpose]
  );
  await query(
    `INSERT INTO otp_tokens (user_id, purpose, code_hash, expires_at)
     VALUES ($1, $2, $3, now() + interval '10 minutes')`,
    [userId, purpose, hashOtp(userId, purpose, code)]
  );
  return code;
}

/**
 * Verify against the newest unconsumed token. Returns the token id on success.
 * Throws on expiry, exhausted attempts, or no active code. A wrong code bumps
 * `attempts`; after 5 wrong tries the code is invalidated.
 */
export async function verifyOtp(userId: string, purpose: OtpPurpose, code: string): Promise<string> {
  const token = await one<any>(
    `SELECT id, code_hash, expires_at, attempts FROM otp_tokens
      WHERE user_id = $1 AND purpose = $2 AND consumed_at IS NULL
      ORDER BY created_at DESC LIMIT 1`,
    [userId, purpose]
  );
  if (!token) throw new OtpError("NO_CODE", "No active code. Request a new one.");
  if (new Date(token.expires_at).getTime() < Date.now()) {
    throw new OtpError("EXPIRED", "This code has expired. Request a new one.");
  }
  if (Number(token.attempts) >= 5) {
    throw new OtpError("ATTEMPTS", "Too many incorrect attempts. Request a new code.");
  }

  const expected = Buffer.from(token.code_hash, "hex");
  const actual = Buffer.from(hashOtp(userId, purpose, code), "hex");
  const matched = expected.length === actual.length && timingSafeEqual(expected, actual);

  if (!matched) {
    const attempts = Number(token.attempts) + 1;
    await query(
      `UPDATE otp_tokens SET attempts = $1,
         consumed_at = CASE WHEN $2 >= 5 THEN now() ELSE NULL END
       WHERE id = $3`,
      [attempts, attempts, token.id]
    );
    throw new OtpError("INVALID", `Incorrect code. ${Math.max(0, 5 - attempts)} attempts remaining.`);
  }

  await query(`UPDATE otp_tokens SET consumed_at = now() WHERE id = $1`, [token.id]);
  return token.id;
}
