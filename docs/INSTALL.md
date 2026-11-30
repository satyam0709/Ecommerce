# Installation and operations

## Prerequisites

| Requirement | Version                      |
| ----------- | ---------------------------- |
| Node.js     | 22.12 or newer               |
| npm         | 10 or newer                  |
| MongoDB     | 7.0 minimum, 8.0 recommended |
| OS          | Windows, macOS, or Linux     |

The API boots without MongoDB in development and reports `degraded` on `/api/v1/health`. In production it refuses to boot without a reachable database.

## 1. Start MongoDB

```powershell
docker run --name loomline-mongo -p 27017:27017 -d mongo:8
```

Alternative: install MongoDB Community Server or use MongoDB Atlas. The default connection string is `mongodb://127.0.0.1:27017/loomline`.

## 2. Backend

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```

Important environment variables:

| Variable                                                                             | Purpose                                                                                         | Default                                        |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `MONGODB_URI`                                                                        | Database connection                                                                             | required                                       |
| `JWT_SECRET`                                                                         | Signs access/refresh tokens and OTP hashes                                                      | development default — **change in production** |
| `SETTINGS_ENCRYPTION_KEY`                                                            | Encrypts stored payment and SMTP credentials; use a stable, private 32-byte base64url key       | required in production                         |
| `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`                                                  | Token lifetimes                                                                                 | `15m`, `30d`                                   |
| `CORS_ORIGINS`                                                                       | Comma-separated allowed browser origins                                                         | `http://localhost:3000`                        |
| `UPLOAD_DIR`, `MAX_UPLOAD_MB`                                                        | Uploaded media storage and size cap                                                             | `uploads`, `5`                                 |
| `EMAIL_PROVIDER`                                                                     | Select `brevo`, `smtp`, or `webhook`; leave unset to prefer configured Brevo, then webhook/SMTP | auto                                           |
| `EMAIL_API_KEY`, `EMAIL_FROM`                                                        | Brevo API key and verified sender address                                                       | unset                                          |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`                                   | SMTP connection (`SMTP_PASSWORD` remains a supported legacy alias)                              | unset                                          |
| `SMTP_SECURE`, `SMTP_TIMEOUT`, `SMTP_FORCE_TLS`, `SMTP_FROM`                         | SMTP TLS mode, timeout in ms, STARTTLS requirement, and sender                                  | secure inferred from port; STARTTLS required   |
| `EMAIL_WEBHOOK_URL`                                                                  | HTTPS endpoint used when `EMAIL_PROVIDER=webhook`                                               | unset                                          |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`                  | Razorpay API and webhook signing credentials                                                    | unset                                          |
| `STRIPE_SECRET_KEY`, `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_WEBHOOK_ID` | Other gateway credentials (can also be set in Admin → Payments)                                 | unset                                          |
| `GOOGLE_CLIENT_ID`                                                                   | Backend audience allowed for Google ID tokens                                                   | unset                                          |
| `APP_URL`                                                                            | Storefront origin used in payment return URLs                                                   | `http://localhost:3000`                        |
| `INSTALLATION_SETUP_TOKEN`                                                           | One-time secret required to initialize the first administrator                                  | required for installation                      |

Generate a production encryption key with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Set the same `SETTINGS_ENCRYPTION_KEY` on every API instance and keep a protected backup. Rotating or losing it makes stored gateway and SMTP credentials unreadable. Set the same Google OAuth client ID as `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in the frontend.

Generate `INSTALLATION_SETUP_TOKEN` with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Enter it in the first-run installation wizard over HTTPS. The API accepts installation only with this token and atomically locks the one-time setup; do not put it in frontend environment variables or source control.

### Seeding

```powershell
# Demo catalog, categories, brands, pages, settings, tax rates, gateway records, roles
npm run seed

# Also create a super admin (set both values to a real address and strong password)
$env:SEED_ADMIN_EMAIL="admin@example.com"
$env:SEED_ADMIN_PASSWORD="choose-a-strong-password"
npm run seed
```

Both `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are required to create an administrator; values are never hardcoded. Without them, seeding loads demo content but creates no administrator.

Alternatively, if no super admin exists, open `http://localhost:3000/admin/installation` and use the setup wizard with the configured one-time token. The wizard creates the super admin, seeds demo content, and locks itself.

## 3. Frontend

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

`NEXT_PUBLIC_API_URL` must point at the API (default `http://localhost:5000/api/v1`). Both apps must run with matching CORS origins.

## 4. Verify

```powershell
Invoke-RestMethod http://localhost:5000/api/v1/health
```

A healthy response has `data.status = "ok"`. `degraded` means MongoDB is unreachable.

## 5. Production build

The API is plain JavaScript (ESM) and runs directly from `backend/src`; only the frontend is compiled.

```powershell
cd backend
npm start

cd ../frontend
npm run build
npm start
```

## 6. Payments

Gateway credentials are stored per provider in Admin → Payments or supplied through environment variables. Values are never returned by the admin API; configured indicators are returned instead. Razorpay reads `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Set the webhook signing secret from the Razorpay dashboard separately from the API key secret. Webhook URLs:

- Razorpay: `POST /api/v1/payments/webhook/razorpay` (header `x-razorpay-signature`)
- Stripe: `POST /api/v1/payments/webhook/stripe` (header `stripe-signature`)
- PayPal: `POST /api/v1/payments/webhook/paypal` (header `x-paypal-signature`)

In development, unconfigured gateways use demo IDs and the checkout page can simulate payment. Demo confirmation is disabled in production. Live payment status is verified server-side with the provider; configure provider webhooks and PayPal's webhook ID before enabling production payment methods.

## 7. Email

Set `EMAIL_PROVIDER=brevo` with `EMAIL_API_KEY` and a verified `EMAIL_FROM` sender to deliver through Brevo's HTTPS API (recommended on Render). Alternatively set `EMAIL_PROVIDER=smtp` and configure SMTP variables or Admin → Settings → SMTP. SMTP uses TLS, requires STARTTLS by default on non-TLS ports, and honors the configured timeout. The `webhook` provider is also available through HTTPS. With no provider configured, email delivery fails and is recorded as failed rather than reporting a false success. Edit templates in Admin → Messages.

## 8. Uploads

Images are uploaded as base64 data URLs to `/upload` and served from `/uploads/<file>`. Ensure the `uploads` directory is writable and persisted between deployments. A reverse proxy should serve `/uploads` directly in production.

## 9. Backup and restore

Install the [MongoDB Database Tools](https://www.mongodb.com/docs/database-tools/installation/) so `mongodump` and `mongorestore` are on `PATH`, then:

```powershell
cd backend
npm run db:backup
# -> backups/loomline

npm run db:restore
# restores from backups/loomline with --drop

# Custom locations
node src/scripts/database.js backup D:\backups\2026-11-23
```

Schedule `db:backup` with Task Scheduler/cron for production. Store backups off-host and encrypt them.

## 10. Troubleshooting

| Symptom                    | Fix                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| `degraded` health status   | Start MongoDB and verify `MONGODB_URI`                                                            |
| CORS error in browser      | Add the frontend origin to `CORS_ORIGINS` and restart the API                                     |
| `401` after login          | Clear site localStorage; ensure `JWT_SECRET` did not change between restarts                      |
| Webhook signature rejected | Confirm the webhook secret matches the provider dashboard and that no proxy rewrites the raw body |
| Uploads return 404         | Check `UPLOAD_DIR` and that the API serves `/uploads` statically                                  |

## Related documentation

- [API reference](API.md)
- [User guide](USER-GUIDE.md)
