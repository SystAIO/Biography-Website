import { Router } from "express";
import * as templates from "../../emails/templates";

/** Development-only preview of every transactional email template. */
const router = Router();

router.get("/", (_req, res) => {
  const samples: [string, { subject: string; html: string; text: string }][] = [
    ["Verify email", templates.verifyEmailEmail("Aarav", "482913", "demo@celebbio.com")],
    ["Reset password", templates.resetPasswordEmail("Aarav", "730914", "demo@celebbio.com")],
    ["Password changed", templates.passwordChangedEmail("Aarav")],
    ["Biography submitted", templates.biographySubmittedEmail("Aarav", "Aarav Mehta")],
    ["Biography approved", templates.biographyApprovedEmail("Aarav", "Aarav Mehta", "aarav-mehta")],
    ["Changes requested", templates.changesRequestedEmail("Aarav", "Aarav Mehta", "Please shorten the short bio to 150 characters.")],
    ["Rejected", templates.biographyRejectedEmail("Aarav", "Aarav Mehta", "Please add a verifiable source for the award.")],
    ["Admin: new submission", templates.newBiographyForReviewEmail("Meera Desai", "Meera", "Authors")],
  ];
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>CelebBio email previews</title></head>
<body style="margin:0;background:#FAF8F4;font-family:Arial,sans-serif;padding:32px;">
<h1 style="font-family:Georgia,serif">CelebBio email previews</h1>
${samples
  .map(
    ([label, email]) => `<section style="margin:36px 0 60px;"><h2 style="font:14px Arial;letter-spacing:1px;text-transform:uppercase;color:#D2411E">${label} — ${email.subject}</h2>${email.html}</section>`
  )
  .join("")}
</body></html>`;
  res.type("html").send(html);
});

export default router;
