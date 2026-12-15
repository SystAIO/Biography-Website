# CelebBio

A production-ready celebrity biography platform: visitors browse approved profiles, users submit biographies for editorial review, and admins approve or reject them. Built as a MERN-style **Next.js + Express + PostgreSQL** application, matching the structure of the existing `Vcot-Ecommerce` project.

## Architecture

```
Biography-App/
├── backend/           Express + TypeScript API, PostgreSQL (pg), server-side uploads
│   ├── emails/        Typed Brevo email templates (table layout, inline CSS)
│   ├── lib/           db, auth (jose JWT cookies), OTP, uploads, rate limit, zod schemas
│   ├── routes/        auth, public, user, admin, upload
│   ├── scripts/       schema.sql, setup-db.ts, seed.ts
│   └── uploads/       Images and PDFs stored on the server (gitignored)
└── frontend/          Next.js 16 App Router + React 19 + Tailwind v4
    ├── app/           All 13 screens from the designs
    └── lib/           API clients, types, formatting helpers
```

The Next.js app proxies `/api/*` and `/uploads/*` to the Express service (`next.config.ts`). The browser only ever talks to one origin, so the session cookie stays first-party. Files are written to `backend/uploads/` (configurable with `UPLOAD_DIR`) — **nothing is stored on Vercel Blob or Cloudinary**, as requested.

## Local development

Requirements: Node.js ≥ 20.9, a PostgreSQL database you control.

```bash
# 1. Configure the backend
cp backend/.env.example backend/.env
#    edit DATABASE_URL, SESSION_SECRET, OTP_HMAC_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
#    leave BREVO_API_KEY empty in development — emails print to the console

# 2. Configure the frontend — use the SAME SESSION_SECRET as the backend
cp frontend/.env.example frontend/.env.local

# 3. Install and prepare the database
cd backend && npm install && npm run db:setup && npm run db:seed && cd ..

# 4. Run both services (two terminals)
cd backend && npm run dev      # http://localhost:4000
cd frontend && npm install && npm run dev   # http://localhost:3000
```

Open <http://localhost:3000>. The seeded admin signs in at `/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env` and lands on `/admin`. A demo user (`demo@celebbio.com` / `Demo@12345`) has one approved, one pending, one changes-requested and one draft biography so you can see every status immediately.

### Local environment prepared in this workspace

- PostgreSQL 19 is running locally; database `celebbio`, role `celebbio`, password `5566`.
- `backend/.env` and `frontend/.env.local` are already filled in for this local setup (`admin@celebbio.com` / `Admin@12345`).
- The schema has been applied and the sample data seeded.
- `BACKEND_URL` uses `127.0.0.1` so Node does not try IPv6 `::1` first.
- On your deployment server, replace these values in both env files and set `SESSION_SECRET` to the same value in each.

## What is seeded

- The six starter categories: Actors, Singers, Athletes, Directors, Authors, Entrepreneurs.
- An admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (never hard-coded).
- Nine clearly fictional biographies (Aarav Mehta, Naina Kapoor, Kabir Rao, Ishita Verma, Rohan Sethi, Meera Desai, Vikram Nair, Tara Bose, Sana Khan) used as sample content.

## Core flow

1. Sign up → a 6-digit OTP is emailed through Brevo (or printed to the console in development) → verify → signed in.
2. Fill in the biography form; it autosaves as `DRAFT` every 10 seconds and on blur.
3. **Submit for review** → status becomes `PENDING`; the admin receives an email.
4. Admin approves, requests changes, or rejects (a note is required for the last two). The submitter gets an email and an in-app notification.
5. Approved biographies appear at `/celebrities/[slug]`, in their category and in search. Editing an approved biography keeps the last approved version live until the new one is approved.

## Security notes

- Passwords hashed with bcryptjs (cost 12); JWT sessions signed with `jose` in httpOnly/Secure/SameSite=Lax cookies (7 days, 30 days with "Keep me signed in").
- A `sessionVersion` on the user is embedded in the JWT, so a password reset invalidates every session.
- OTP codes are stored only as HMAC-SHA256 hashes; 10-minute expiry, 5 attempts, 60-second resend cooldown, 5 sends/hour.
- Every mutation is authorised on the server; admin routes check the role again in the API. Same-origin checks on mutating requests.
- Uploads are validated by MIME type **and magic bytes**, size-capped, randomly named, and written outside the Next.js bundle.
- Brevo is only ever called from the backend.

## Deployment

See `DEPLOY.md` for self-hosted deployment with PM2 + Nginx. A Vercel deployment is possible for the frontend, but local-disk uploads require a shared filesystem or a switch to object storage in that setup.

## Tests / checks

```bash
cd backend && npx tsc --noEmit     # backend type-check
cd frontend && npx tsc --noEmit    # frontend type-check
cd frontend && npm run build      # production build
```

## Assumptions

- PostgreSQL is created and owned by you on the target server; `npm run db:setup` applies the schema there.
- Brevo is optional in development (console fallback) and required in production for real email delivery.
- Uploads are served by Express at `/uploads/*` through the frontend proxy, so they work without any third-party storage service.
- The 13 supplied design screens are the visual source of truth; where the build prompt mentioned Vercel/Blob/Upstash, the self-hosted equivalents requested here are used instead.
