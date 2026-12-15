# CelebBio: master build prompt

Paste everything below the line into your AI builder (Claude Code, Cursor, Lovable, v0, etc.). Attach the screenshots of the 13 design screens from the canvas so it can match them.

---

You are a senior full-stack engineer and product designer. Build **CelebBio**, a production-ready celebrity biography platform. Users register, verify their email with an OTP, and submit a detailed biography. An admin reviews every submission and approves or rejects it. Only approved biographies appear on the public website, each on its own dynamically generated page.

Work in the order given in "Delivery order". After each phase, run the app, fix errors, and confirm the phase's acceptance checks before moving on. Do not stop at scaffolding. Everything below must work end to end.

## 1. Tech stack

- Next.js (App Router) with TypeScript, deployed on Vercel.
- Tailwind CSS. Optional: shadcn/ui primitives, restyled to the design tokens in section 3.
- PostgreSQL with Prisma (Neon or Supabase for hosting).
- Authentication: custom email and password with httpOnly, Secure, SameSite=Lax cookie sessions signed with `jose` (JWT, 7-day expiry, 30 days with "Keep me signed in"). Hash passwords with `bcryptjs` (cost 12).
- Email: **Brevo** transactional API (`POST https://api.brevo.com/v3/smtp/email`, header `api-key`). Never call it from the browser.
- File uploads: Vercel Blob (or Cloudinary). Validate type and size on the server.
- Validation: `zod` on every API input, shared between client and server.
- Rate limiting: Upstash Redis (`@upstash/ratelimit`) or a DB-backed fallback.

## 2. Roles and the core flow

Roles: `USER` and `ADMIN`.

1. Visitor browses approved biographies (no login needed).
2. Visitor creates an account, receives a 6-digit OTP by email, verifies it, and is signed in.
3. User fills in the biography form (autosaves as DRAFT) and clicks **Submit for review**. Status becomes `PENDING`.
4. Admin sees it in **Pending approvals**, opens **View biography**, and chooses Approve, Request changes, or Reject (a note is required for the last two).
5. The user gets an email and an in-app notification with the decision. If changes were requested, the user edits and resubmits (back to `PENDING`).
6. On approval, the biography becomes public at `/celebrities/[slug]` and appears in its category and in search.

Biography status enum: `DRAFT`, `PENDING`, `APPROVED`, `CHANGES_REQUESTED`, `REJECTED`. Only legal transitions are allowed, enforced server-side. Editing an APPROVED biography moves it back to `PENDING` and keeps the last approved version live until the new one is approved.

## 3. Design system (match the attached screens exactly)

Direction: modern editorial, warm and professional. Not a template look.

- Fonts: **Fraunces** (headings, 500/600) and **Inter** (body, 400/500/600), via `next/font`.
- Colours: ink `#12141B`, paper `#FAF8F4`, card `#FFFFFF`, sand `#F0EBDF`, line `#E6E1D6`, muted text `#5E6270`, accent ember `#D2411E` (hover `#B23314`), navy `#1E2A4A`, success `#1F7A4D`, warning bg `#FFF3D6` / text `#8A5A00`, danger text `#A3301A`.
- Radius: cards 16px, inputs 10 to 12px, buttons fully rounded. Content width 1200px. Buttons and inputs at least 44px tall.
- Accessible: visible focus rings, 4.5:1 text contrast, real `<label>`s, `aria-label` on icon-only buttons, keyboard-operable everywhere.
- Fully responsive down to 360px: nav collapses to a menu, grids reflow, tables scroll inside their container, admin sidebar becomes a drawer.
- No emoji, no stock gradients. Use inline SVG or Lucide icons.

## 4. Pages to build (one per attached design)

**Public**
1. `/` Home: nav, hero with search (name, profession, city), stats pulled live from the database (published biographies, active categories), category grid (from DB), featured biographies, "How it works", CTA, footer.
2. `/celebrities` Browse: category pills (from DB), search, sort (newest, A to Z, most viewed), paginated grid (12 per page), URL-driven filters (`?category=actors&q=&sort=&page=`).
3. `/celebrities/[slug]` Biography page: **one dynamic template for every biography** (see section 7).

**Auth**
4. `/login` Sign in. Admins are redirected to `/admin`, users to `/dashboard`.
5. `/signup` Create account (name, email, password with strength meter, confirm, terms).
6. `/verify-email` OTP screen (see section 5).
7. `/forgot-password` and `/reset-password` (see section 5).

**User**
8. `/dashboard` My biography: stat tiles (drafts, pending, approved, changes requested), submissions table with status badges, banner for the latest decision, admin notes visible on rejected or changes-requested items.
9. `/dashboard/submit` (and `/dashboard/submit/[id]` to edit): the biography form (see section 6).

**Admin** (`/admin/*`, ADMIN only, enforced in middleware and again in every server action and API route)
10. `/admin` Dashboard: counts for total biographies, pending, approved, rejected, registered users; "Awaiting your review" queue (oldest first); biographies by category bars.
11. `/admin/biographies/[id]` Review page: every submitted field read-only, checklist, note to submitter, buttons Approve and publish / Request changes / Reject, link to preview the public page.
12. `/admin/categories` Category management (section 8).
13. `/admin/biographies` full list with status filter and search, and `/admin/users` simple user list.

## 5. Authentication, OTP and password reset

**Sign up**
- Create the user with `emailVerified = null`. Never reveal whether an email already exists on the signup or forgot-password responses where it would enable enumeration; for signup return a friendly "check your email" state either way.
- Generate a cryptographically random 6-digit code (`crypto.randomInt`). Store only a **hash** of it (HMAC-SHA256 with a server secret) in an `OtpToken` table: `id, userId, purpose (VERIFY_EMAIL | RESET_PASSWORD), codeHash, expiresAt, attempts, consumedAt, createdAt`.
- Expiry 10 minutes. Maximum 5 wrong attempts, then the code is invalidated. Resend cooldown 60 seconds (the screen shows a live countdown). Maximum 5 sends per email per hour. New code invalidates older ones.
- OTP screen: six single-digit inputs with auto-advance, backspace navigation, paste-the-whole-code support, `autocomplete="one-time-code"`, inline error states, resend link, "Use a different email" link.
- On success set `emailVerified`, create the session, redirect to `/dashboard`. Unverified users cannot log in or submit; logging in unverified sends a fresh OTP and redirects to `/verify-email`.

**Login**: email and password, constant-time comparisons, generic "Invalid email or password" error, rate limit 10 attempts per 15 minutes per IP and per email, show/hide password toggle, "Keep me signed in".

**Forgot and reset password**
- `/forgot-password`: email field. Always respond "If an account exists, we sent a code" (no enumeration). Send a RESET_PASSWORD OTP with the same rules as above.
- `/reset-password`: code, new password, confirm. On success consume the code, update the password hash, invalidate all existing sessions (store `sessionVersion` on the user and embed it in the JWT), and send a "your password was changed" email.

**Brevo emails** (build a typed `sendEmail({ to, subject, html, text })` helper that logs failures and retries once; in development with no key, print the email to the console instead):
- Verify email (OTP), Password reset (OTP plus button), Password changed, Biography submitted (to user), Biography approved, Changes requested (includes admin note), Rejected (includes admin note), and a "New biography awaiting review" email to the admin address.
- **Design all email templates yourself** following the attached email design: 600px wide, table-based layout with inline CSS for email-client compatibility, dark header bar with the CelebBio wordmark, Fraunces-style serif heading with a Georgia fallback, large letter-spaced OTP in a sand-coloured box, ember (`#D2411E`) button, small muted footer. Always include a plain-text version. Keep templates in `/emails` as typed functions that return `{ subject, html, text }`, and add a `/dev/emails` preview route (development only) that renders each one.

## 6. Biography form and data model

Use a multi-section form with a left section nav, autosave to DRAFT every 10 seconds and on blur, and server-side validation with clear inline errors.

Fields:
- **Basic**: full name, tagline or profession, category (select from active categories), date of birth, birthplace, current city and country, gender, languages, profile photo (JPG, PNG or WebP, 5 MB max, cropped square).
- **Story**: **short bio, hard limit 150 characters** (live counter, enforced by zod on the server too, shown on cards and under the name), early life (rich text, sanitised HTML or Markdown), cover letter or longer life story (optional).
- **Education** (repeatable): institution, degree or course, start year, end year, grade or note.
- **Work experience** (repeatable): organisation, role, start, end or "present", description.
- **Internships and volunteering** (repeatable).
- **Awards** (repeatable): title, awarded by, year, description, **award image** (upload).
- **Publications** (repeatable): title, publisher, year, description, **PDF upload** (10 MB max, `application/pdf` verified by magic bytes, not just extension).
- **Certificates** (repeatable): title, issuer, year, **file upload** (image or PDF).
- **Skills** (repeatable): name plus proficiency 0 to 100 (slider). Strengths and hobbies use the same pattern.
- **Social links**: Instagram, X, LinkedIn, Facebook, YouTube, website (URL validated).
- **Intro video**: YouTube or Vimeo link. Parse it to an embed URL and render in a privacy-friendly `<iframe>` (youtube-nocookie) with a poster and play button.
- **References** (optional, admin-only visibility, never shown publicly).

Private data rule: email and phone are collected for admin contact only and are **never** rendered on public pages.

Prisma models (at minimum): `User`, `OtpToken`, `Category`, `Biography` (with `slug`, `status`, `adminNote`, `submittedAt`, `reviewedAt`, `reviewedById`, `publishedAt`, `views`, `categoryId`, `userId`, plus the scalar fields above), and child tables `Education`, `Experience`, `Award`, `Publication`, `Certificate`, `Skill`, `SocialLink`, `Notification`, `AuditLog`. Index `slug`, `status`, `categoryId`, and a Postgres full-text or trigram index on name, tagline and city for search.

Slugs: kebab-case from the name, unique, with a numeric suffix on collision; never change after first publish.

## 7. Dynamic biography page `/celebrities/[slug]`

- Server-rendered from the database. Returns 404 unless status is `APPROVED`. An admin can open any status through `?preview=1` and sees a "Preview, not public" ribbon.
- Layout matches the attached design: navy hero with portrait, category tag, name, short bio, social buttons; left column with Quick facts card and section nav; right column with sections.
- **Render a section only if it has data**, but every section type must render correctly when present. The previous reference site failed to show work experience, certificates, award pictures, publication uploads and the intro video. These must all work here:
  - Early life and story
  - Intro video (working embed)
  - Education and work experience timelines
  - Skills as progress bars, strengths, hobbies as chips
  - Awards as cards **with their images**
  - Publications as cards with an in-page **PDF viewer** (modal with `<iframe>` or `react-pdf`) plus a Download button
  - Certificates as a grid with image lightbox or PDF viewer
  - Internships and volunteering
- SEO: `generateMetadata` with title, description (short bio), canonical URL and Open Graph image (the profile photo); JSON-LD `Person` schema; `sitemap.xml` of approved biographies.
- Increment `views` once per visitor per day without blocking render.
- Use ISR with `revalidateTag` called on approve, edit and unpublish so changes appear immediately.

## 8. Admin: dashboard and category control

- Dashboard numbers come from live queries (cached 60 seconds). Pending queue sorted oldest first with "waiting N days" highlighting past 2 days.
- Categories: create, rename, edit description, reorder, toggle visible, delete. Slug auto-generated and unique. **Deleting a category that has biographies is blocked** until they are moved (offer a "move biographies to…" dialog). Hidden categories disappear from the public site, filters and the submission form, but existing biographies stay reachable by direct link.
- Seed the six starter categories: Actors, Singers, Athletes, Directors, Authors, Entrepreneurs.
- Every admin decision writes an `AuditLog` row (who, what, when, note) and creates a `Notification` for the submitter.
- Admin account is created by a seed script from `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables. Do not hard-code any credentials in source.

## 9. Security and quality requirements

- Authorise on the server for every mutation: users can only touch their own biographies; admin routes check role every time.
- CSRF protection via same-site cookies plus origin checks on mutating routes. Escape or sanitise all user HTML (use `sanitize-html` or render Markdown only).
- Uploads: allow-list MIME types, verify magic bytes, size caps, random file names, no executable types, store outside the app bundle.
- Security headers (CSP, X-Content-Type-Options, Referrer-Policy, frame-ancestors) via `next.config`.
- Never log OTPs or passwords. Secrets only in environment variables.
- Loading skeletons, empty states, error boundaries, toast confirmations, and optimistic UI where safe.
- Lighthouse 90+ on performance, accessibility and SEO for the home and biography pages. Use `next/image` with correct sizes.
- Tests: unit tests for OTP generation and verification, status transitions and the 150-character rule; Playwright e2e for sign up with OTP, submit, admin approve, and the public page appearing.

## 10. Environment variables (provide `.env.example`)

`DATABASE_URL`, `SESSION_SECRET`, `OTP_HMAC_SECRET`, `APP_URL`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NOTIFY_EMAIL`, `BLOB_READ_WRITE_TOKEN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.

## 11. Delivery order

1. Project setup, design tokens, layout components, Prisma schema, seed script (categories, admin, sample approved biographies using clearly fictional people).
2. Auth: signup, OTP verify, login, logout, forgot and reset password, Brevo helper and all email templates, rate limiting, session middleware.
3. Public site: home, browse with filters and search, dynamic biography page with every section type.
4. User area: dashboard and the full biography form with uploads, autosave, submit and resubmit.
5. Admin: dashboard, review page with decisions, notifications and emails, category management, lists.
6. Hardening: SEO, security headers, tests, accessibility pass, responsive pass at 360px, 768px and 1440px.

## 12. Definition of done

- A new user can sign up, receive a Brevo OTP email, verify, submit a full biography with images and a PDF, and see it as Pending.
- The admin sees the pending count rise on the dashboard, opens the biography, approves it, and the user receives an email.
- The approved biography is live at its own URL, with working video, award images, PDF viewer, certificates and work experience, and appears in the right category and in search.
- Admin can add, rename, hide, reorder and (when empty) delete categories and the public site updates.
- Forgot password works end to end with OTP and invalidates old sessions.
- The 150-character short bio limit is enforced in the UI and on the server.
- No screen deviates from the attached designs without a stated reason.

When finished, print a short summary: how to run locally, how to seed the admin, how to deploy to Vercel, and a list of any assumptions you made.
