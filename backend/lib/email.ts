/**
 * Brevo transactional email helper. Never called from the browser.
 * With no BREVO_API_KEY, emails are printed to the console in development.
 * Failures are logged and retried once.
 */
import type { Email } from "../emails/templates";

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

export async function sendEmail(to: string, email: Email, retries = 1): Promise<boolean> {
  const sender = {
    email: process.env.BREVO_SENDER_EMAIL || "hello@celebbio.com",
    name: process.env.BREVO_SENDER_NAME || "CelebBio",
  };
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    console.log(`\n[email:dev] To: ${to}\n[email:dev] Subject: ${email.subject}\n[email:dev] Text:\n${email.text}\n`);
    return true;
  }

  const payload = {
    sender,
    to: [{ email: to }],
    subject: email.subject,
    htmlContent: email.html,
    textContent: email.text,
  };

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(BREVO_URL, {
        method: "POST",
        headers: { "api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (response.ok) return true;
      const detail = await response.text().catch(() => "");
      console.error(`Brevo email failed (${response.status}) to ${to}: ${detail}`);
    } catch (error) {
      console.error(`Brevo email error to ${to}:`, error);
    }
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
  return false;
}

export async function sendAdminNotice(email: Email): Promise<boolean> {
  return sendEmail(process.env.ADMIN_NOTIFY_EMAIL || process.env.ADMIN_EMAIL || "admin@celebbio.com", email);
}
