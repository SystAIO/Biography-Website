/**
 * Transactional email templates. Table-based layout + inline CSS for
 * email-client compatibility. Every template returns subject, html and text.
 */
import { APP_URL } from "../lib/config";

export type Email = { subject: string; html: string; text: string };

const INK = "#12141B";
const PAPER = "#FAF8F4";
const SAND = "#F0EBDF";
const EMBER = "#D2411E";
const MUTED = "#5E6270";

function layout(preheading: string, body: string, text: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CelebBio</title></head>
<body style="margin:0;padding:0;background:${PAPER};font-family:Inter,Arial,sans-serif;color:${INK};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};padding:32px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E6E1D6;">
  <tr><td style="background:${INK};padding:22px 36px;">
    <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${EMBER};margin-right:10px;"></span>
    <span style="font-family:Georgia,serif;font-size:21px;color:#ffffff;font-weight:600;letter-spacing:.3px;">CelebBio</span>
  </td></tr>
  <tr><td style="padding:34px 40px 8px;">
    <div style="font-size:12px;color:${MUTED};letter-spacing:1.2px;text-transform:uppercase;">${preheading}</div>
    ${body}
  </td></tr>
  <tr><td style="padding:20px 40px 32px;">
    <div style="border-top:1px solid #E6E1D6;padding-top:18px;font-size:12px;color:${MUTED};">
      CelebBio &middot; Verified celebrity biographies &middot; <a href="${APP_URL}" style="color:${MUTED};">${APP_URL}</a>
    </div>
  </td></tr>
</table></td></tr></table></body></html>`;
}

function heading(text: string): string {
  return `<h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:32px;line-height:1.2;margin:14px 0 18px;color:${INK};">${escapeHtml(text)}</h1>`;
}
function para(text: string): string {
  return `<p style="font-size:15px;line-height:1.65;color:#3C3F4B;margin:0 0 18px;">${text}</p>`;
}
function otpBox(code: string): string {
  const spaced = code.split("").join(" ");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SAND};border-radius:12px;margin:8px 0 22px;"><tr><td align="center" style="padding:26px 12px;font-family:Georgia,serif;font-size:38px;letter-spacing:8px;color:${INK};">${spaced}</td></tr></table>`;
}
function button(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;"><tr><td style="background:${EMBER};border-radius:9999px;"><a href="${href}" style="display:inline-block;padding:14px 26px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">${escapeHtml(label)}</a></td></tr></table>`;
}
function note(text: string): string {
  return `<p style="font-size:13px;line-height:1.6;color:${MUTED};margin:0 0 6px;">${text}</p>`;
}
function escapeHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

export function verifyEmailEmail(name: string, code: string, email: string): Email {
  const body =
    heading("Confirm your email address") +
    para(`Hi ${escapeHtml(name)}, use this code to finish creating your CelebBio account. It is valid for 10 minutes.`) +
    otpBox(code) +
    note("Never share this code. CelebBio staff will never ask for it. If you did not sign up, you can ignore this email.") +
    `<p style="font-size:12px;color:${MUTED};border-top:1px solid #E6E1D6;padding-top:16px;margin-top:22px;">CelebBio &middot; Sent to ${escapeHtml(email)}</p>`;
  return {
    subject: "Confirm your email address — CelebBio",
    html: layout("Verify your email (sent via Brevo)", body, ""),
    text: `Hi ${name},\n\nUse this code to confirm your CelebBio email address. It expires in 10 minutes:\n\n${code}\n\nNever share this code. If you did not sign up, ignore this email.\n\nCelebBio`,
  };
}

export function resetPasswordEmail(name: string, code: string, email: string): Email {
  const body =
    heading("Reset your password") +
    para("We received a request to reset the password for your account. Enter this code on the reset page, or use the button below.") +
    otpBox(code) +
    button("Reset password", `${APP_URL}/reset-password`) +
    note("This code expires in 10 minutes. If you did not request a reset, your password is unchanged and you can safely ignore this email.") +
    `<p style="font-size:12px;color:${MUTED};border-top:1px solid #E6E1D6;padding-top:16px;margin-top:22px;">CelebBio &middot; Sent to ${escapeHtml(email)}</p>`;
  return {
    subject: "Reset your password — CelebBio",
    html: layout("Reset your password (sent via Brevo)", body, ""),
    text: `Reset your CelebBio password. Enter this code: ${code}\n\nOr open ${APP_URL}/reset-password\n\nThis code expires in 10 minutes. If you did not request a reset, ignore this email.`,
  };
}

export function passwordChangedEmail(name: string): Email {
  const body =
    heading("Your password was changed") +
    para(`Hi ${escapeHtml(name)}, the password on your CelebBio account was just changed. You have been signed out everywhere; sign in again with your new password.`) +
    note("If this was not you, contact us immediately at admin@celebbio.com.");
  return {
    subject: "Your CelebBio password was changed",
    html: layout("Account security", body, ""),
    text: `Hi ${name},\n\nYour CelebBio password was changed and you were signed out everywhere. If this was not you, contact admin@celebbio.com.`,
  };
}

export function biographySubmittedEmail(name: string, biographyName: string): Email {
  const body =
    heading("Your biography is in review") +
    para(`Hi ${escapeHtml(name)}, we received “${escapeHtml(biographyName)}”. An editor will check the facts and media, then approve it, request changes, or reject it.`) +
    para("You will get an email and an in-app notification with the decision. Meanwhile you can track progress in your dashboard.") +
    button("Go to my dashboard", `${APP_URL}/dashboard`);
  return {
    subject: `We received your biography — ${biographyName}`,
    html: layout("Biography submitted", body, ""),
    text: `Hi ${name},\n\nWe received "${biographyName}" and it is now pending review. Track it at ${APP_URL}/dashboard.`,
  };
}

export function biographyApprovedEmail(name: string, biographyName: string, slug: string): Email {
  const body =
    heading("Your biography is live") +
    para(`Great news, ${escapeHtml(name)} — “${escapeHtml(biographyName)}” was approved and published. It now has its own public page and appears in its category and in search.`) +
    button("View your public page", `${APP_URL}/celebrities/${encodeURIComponent(slug)}`);
  return {
    subject: `Approved: ${biographyName} is live on CelebBio`,
    html: layout("Biography approved", body, ""),
    text: `Hi ${name},\n\n"${biographyName}" was approved and is live at ${APP_URL}/celebrities/${slug}`,
  };
}

export function changesRequestedEmail(name: string, biographyName: string, adminNote: string): Email {
  const body =
    heading("Changes requested") +
    para(`Hi ${escapeHtml(name)}, an editor reviewed “${escapeHtml(biographyName)}” and asked for a few changes before it can be published.`) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SAND};border-radius:12px;margin:8px 0 22px;"><tr><td style="padding:20px 22px;font-size:14px;line-height:1.6;color:${INK};"><strong>Note from the editor</strong><br>${escapeHtml(adminNote)}</td></tr></table>` +
    button("Fix and resubmit", `${APP_URL}/dashboard`);
  return {
    subject: `Changes requested for ${biographyName}`,
    html: layout("Changes requested", body, ""),
    text: `Hi ${name},\n\nChanges were requested for "${biographyName}".\n\nEditor's note: ${adminNote}\n\nFix and resubmit at ${APP_URL}/dashboard`,
  };
}

export function biographyRejectedEmail(name: string, biographyName: string, adminNote: string): Email {
  const body =
    heading("About your submission") +
    para(`Hi ${escapeHtml(name)}, after review we are unable to publish “${escapeHtml(biographyName)}” in its current form.`) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SAND};border-radius:12px;margin:8px 0 22px;"><tr><td style="padding:20px 22px;font-size:14px;line-height:1.6;color:${INK};"><strong>Note from the editor</strong><br>${escapeHtml(adminNote)}</td></tr></table>` +
    note("You can create a new biography from your dashboard at any time.");
  return {
    subject: `Update on your submission: ${biographyName}`,
    html: layout("Biography rejected", body, ""),
    text: `Hi ${name},\n\nWe cannot publish "${biographyName}" in its current form.\n\nEditor's note: ${adminNote}\n\n${APP_URL}/dashboard`,
  };
}

export function newBiographyForReviewEmail(biographyName: string, submitter: string, category: string): Email {
  const body =
    heading("New biography awaiting review") +
    para(`“${escapeHtml(biographyName)}” was submitted by ${escapeHtml(submitter)} in ${escapeHtml(category)}. Open the review queue to approve, request changes, or reject.`) +
    button("Review pending biographies", `${APP_URL}/admin`);
  return {
    subject: `New biography awaiting review: ${biographyName}`,
    html: layout("Admin notification", body, ""),
    text: `New biography awaiting review: ${biographyName} by ${submitter} (${category}). Open ${APP_URL}/admin`,
  };
}
