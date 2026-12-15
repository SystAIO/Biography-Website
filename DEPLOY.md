# Deploying CelebBio (self-hosted)

This setup assumes one Linux server with Node.js ≥ 20.9, PostgreSQL and Nginx. The frontend (Next.js, port 3000) and the API (Express, port 4000) run as two PM2 processes. Uploads live on this server in `backend/uploads/`.

## 1. Prepare the server

```bash
sudo apt update
sudo apt install -y nodejs npm postgresql nginx
# create the database and user
sudo -u postgres psql -c "CREATE USER celebbio WITH PASSWORD 'strong-password';"
sudo -u postgres psql -c "CREATE DATABASE celebbio OWNER celebbio;"
```

Install PM2 and pnpm/npm dependencies:

```bash
npm install -g pm2
cd /var/www/Biography-App/backend && npm install && npm run build
cd ../frontend && npm install && npm run build
```

## 2. Environment

```bash
cd /var/www/Biography-App/backend
cp .env.example .env
nano .env
# DATABASE_URL=postgres://celebbio:strong-password@127.0.0.1:5432/celebbio
# SESSION_SECRET and OTP_HMAC_SECRET: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# FRONTEND_URL=https://your-domain.com
# BREVO_API_KEY=... (real key in production)
# ADMIN_EMAIL / ADMIN_PASSWORD — used once by the seed script

cd ../frontend
cp .env.example .env.local
# BACKEND_URL=http://127.0.0.1:4000
# NEXT_PUBLIC_APP_URL=https://your-domain.com
# SESSION_SECRET=... (must be identical to the backend value)
```

Create the schema and seed data:

```bash
cd ../backend && npm run db:setup && npm run db:seed
```

## 3. Start with PM2

From the repository root:

```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup   # follow the printed command to enable boot start
```

The processes are `celebbio-backend` (4000) and `celebbio-frontend` (3000).

## 4. Nginx reverse proxy

```nginx
server {
    listen 80;
    server_name your-domain.com;
    client_max_body_size 12M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Add TLS with `certbot --nginx -d your-domain.com`. Set `FRONTEND_URL` and `NEXT_PUBLIC_APP_URL` to the final `https://` origin before building the frontend for production.

## 5. Backup and uploads

- Database: `pg_dump celebbio > backup.sql` (schedule with cron).
- Uploaded files: back up `backend/uploads/` together with the database.
- `UPLOAD_DIR` in `backend/.env` can point to a larger mounted disk.

## 6. Updating

```bash
git pull
cd backend && npm install && npm run build
cd ../frontend && npm install && npm run build
cd .. && pm2 restart ecosystem.config.cjs
```

## Note on Vercel

The MD build prompt mentioned Vercel + Blob + Upstash. This deployment intentionally uses a self-hosted PostgreSQL instance and server-side file storage as requested. If you later deploy the frontend to Vercel, replace `/uploads` with an object storage service and point the API at an externally reachable PostgreSQL URL; the rest of the code needs no changes.
