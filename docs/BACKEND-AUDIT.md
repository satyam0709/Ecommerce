# Loom & Line — Backend Audit

Audit baseline: 2026-11-29
Remediation status updated: 2026-11-30
Scope: `backend/` (Node 22 + Express 5 + Mongoose 9) against `requriment.txt` (29 modules), plus the storefront/admin wiring that depends on it.

Legend: **Complete** = requirement implemented and reachable from the admin/storefront · **Partial** = works but a named requirement is missing or wrong · **Missing** = not implemented.

---

## 1. Executive summary

This is a historical audit baseline, not a claim that every listed gap has been addressed. On 2026-11-30, the following findings were remediated with regression coverage: module-level authorization on sensitive routes, the `admin` permission map, one-time-token/atomic installer locking, provider-backed return refunds, server-side shipping validation, and public/admin settings separation. Live database and payment-provider integrations remain unverified.

`npm audit` reports **0 vulnerabilities** in both `backend` and `frontend`. Password hashing (scrypt), JWT signing, refresh-token rotation, body sanitization, webhook signature checks and upload magic-byte checks are implemented correctly.

---

## 2. Module-by-module status (29 modules)

| # | Module | Backend | Admin UI | Storefront | Status | Gap |
|---|--------|---------|----------|------------|--------|-----|
| 1 | Auth & User Mgmt | ✅ | ✅ | ✅ | **Partial** | No separate admin login (`/admin/login` absent); mobile verification optional not implemented |
| 2 | Admin Dashboard | ✅ | ✅ | — | **Complete** | — |
| 3 | Categories | ✅ | ✅ | ✅ | **Complete** | — |
| 4 | Brands | ✅ | ✅ | ✅ | **Complete** | — |
| 5 | Products | ✅ | ✅ | ✅ | **Partial** | Product `video` is stored but never rendered; image sorting/primary-image not modelled |
| 6 | Size Charts | ✅ | ✅ | ❌ | **Partial** | PDP links a static `/pages/size-guide`; the chart assigned via `product.sizeChartId` is never fetched or shown |
| 7 | Inventory & Stock | ✅ | ✅ | ✅ | **Complete** | — |
| 8 | Storefront | ✅ | — | ✅ | **Partial** | Product video, size chart; "recently viewed" is localStorage-only (works, no API) |
| 9 | Search | ✅ | — | ✅ | **Complete** | — |
| 10 | Cart | ✅ | — | ✅ | **Complete** | — |
| 11 | Wishlist | ✅ | — | ✅ | **Complete** | — |
| 12 | Checkout | ✅ | — | ✅ | **Partial** | Server-side shipping validation added; live shipping-provider integrations remain optional |
| 13 | Payment | ✅ | ✅ | ✅ | **Partial** | Return refunds now use provider/manual refund records; demo `verify` can mark orders paid outside production |
| 14 | Orders | ✅ | ✅ | ✅ | **Complete** | — |
| 15 | Shipping | ✅ | ✅ | ✅ | **Partial** | Provider field exists but no provider integration (optional); checkout enforcement missing |
| 16 | Returns & Refunds | ✅ | ✅ | ✅ | **Partial** | Amount is order-derived and capped, and refund status is tracked; provider behavior needs live verification |
| 17 | Coupons | ✅ | ✅ | ✅ | **Partial** | No per-customer usage limit; `usedCount` never rolled back on cancel/failed payment |
| 18 | Customers | ✅ | ✅ | — | **Complete** | — |
| 19 | Reviews | ✅ | ✅ | ✅ | **Complete** | — |
| 20 | Banners & Homepage | ✅ | ✅ | ✅ | **Complete** | — |
| 21 | CMS Pages | ✅ | ✅ | ✅ | **Complete** | — |
| 22 | Notifications & Email | ✅ | ✅ | ✅ | **Partial** | Email only; SMS / WhatsApp / browser push are enum values with no sender (optional) |
| 23 | Reports | ✅ | ✅ | — | **Partial** | CSV + PDF only, no real XLSX; exports now require the module export permission |
| 24 | Tax & GST | ✅ | ✅ | — | **Complete** | — |
| 25 | SEO | ✅ | ✅ | ✅ | **Partial** | No Open Graph image; redirects not applied client-side (only lookup endpoint) |
| 26 | Website Settings | ✅ | ✅ | ✅ | **Partial** | Admin settings use a protected endpoint; currency hardcoded to INR at checkout |
| 27 | Roles & Permissions | ✅ | ✅ | — | **Partial** | Reported route permission gaps and missing `admin` mapping fixed; broader sensitive-action auditing remains |
| 28 | Installation Wizard | ⚠️ | ✅ | — | **Partial** | One-time setup token and atomic database lock added; remaining wizard steps and license verification are not implemented |
| 29 | Security & System | ⚠️ | — | — | **Partial** | Backup/restore is CLI-only; no admin API/UI; see section 4 |

---

## 3. Backend not developed / needs development

Ordered by business impact.

### B-1 · Return refunds do not refund (High) — **Remediated 2026-11-30**
`backend/src/routes/commerce.routes.js:447-527`

The return workflow now derives its amount from the persisted order item, requires an inspected return and a payment record, reserves the refund attempt, calls `issueProviderRefund()`, and records provider status/reference in `Payment.refunds[]`. Pending manual/provider refunds are not reported as completed, and repeated attempts are blocked or sent with provider idempotency keys where supported. The UI no longer submits a refund amount. Automated integration tests cover missing payments, manual pending refunds, amount tampering and replay attempts. Live provider behavior remains unverified.

### B-2 · Checkout trusts client shipping selection (High) — **Remediated 2026-11-30**
`backend/src/routes/order.routes.js:195-202`, `backend/src/services/cart.js:102-108`

Checkout now rejects invalid, inactive, or non-serviceable selected methods and checks coverage against the shipping address. When no method is selected, it calculates configured default charges and free-shipping thresholds on the server. Focused integration tests cover inactive/unavailable methods, unknown IDs, and the default charge.

### B-3 · Separate admin login (Module 1.3) (Medium)
There is one `/login` page and one `/auth/login` endpoint for all roles. Requirement 1.3 asks for a separate admin login. No `/admin/login` route exists in `frontend/src/app`.

**Fix:** add `/admin/login` (reusing `AuthShell`) that rejects `role === "customer"` and redirects to `/admin`; optionally add `POST /auth/admin/login` that enforces staff/admin/superadmin.

### B-4 · Size chart not shown on product page (Module 6) (Medium)
`frontend/src/app/(storefront)/product/[slug]/page.jsx:438-443` links to `/pages/size-guide`; `product.sizeChartId` is never used. Backend `GET /size-charts/:id` exists but is not called.

**Fix:** fetch the assigned chart (or the category chart) and render a modal/table on the PDP.

### B-5 · Installation wizard incomplete (Module 28) (Medium)
`backend/src/routes/system.routes.js:373-423` only accepts site name, admin, currency, timezone, demo flag and license key.

Missing named steps: server requirement check (only `process.version` is returned), database connection configuration, environment variable setup, application URL configuration, SMTP configuration, and license/purchase-code verification. `INSTALL_LOCK_FILE` is declared in `config/env.js:83` but never read, so the lock is DB-only.

**Fix:** add a pre-flight `GET /installation/requirements` (node version, Mongo ping, writable uploads), accept `appUrl`/`smtp` in the install body, verify the license against a configured endpoint (or make it explicitly optional), and write/check a filesystem lock.

### B-6 · Backup & restore not admin-manageable (Module 29) (Medium)
`backend/src/scripts/database.js` + `package.json` scripts only. There is no API or admin page, and no scheduled backup.

**Fix:** expose `POST /system/backup` / `POST /system/restore` (superadmin + permission + confirmation), stream to `backups/`, and add an admin page. Restore must be disabled while the app is serving traffic.

### B-7 · Excel export (Module 23) (Low)
`backend/src/lib/export.js` supports `csv` and `pdf` only. Requirement says "Excel/PDF". CSV opens in Excel, but there is no `.xlsx` writer.

### B-8 · SMS / WhatsApp / push (Module 22, optional) (Low)
`models/system.js:27-38` declares the channels, but `lib/mailer.js` only sends email. No provider adapters exist.

### B-9 · Currency / language / date format are decorative (Module 26) (Medium)
`order.routes.js:252` and `:313` hardcode `currency: "INR"`; `models/commerce.js` defaults `currency: "INR"`. The `site.currency`, `site.language` and `site.dateFormat` settings are stored but not applied server-side, and some frontend copy hardcodes "Loom & Line".

**Fix:** read the `site` setting once per request, persist `order.currency`, and pass it to gateways and invoices.

### B-10 · Coupon usage not rolled back (Module 17) (Low)
`order.routes.js:269-271` increments `usedCount` at order placement; cancellation/failed payment never decrements, so a limited coupon can be exhausted by abandoned orders. No per-customer usage counter exists.

### B-11 · Redirects are lookup-only (Module 25) (Low)
`GET /redirects/lookup/:from` exists, but nothing in the Next app calls it, so old URLs do not actually redirect. Add a middleware or `notFound` handler that consults it.

### B-12 · Open Graph image missing (Module 25) (Low)
`frontend/src/app/layout.jsx` builds Organization JSON-LD but no `og:image`; product/category pages do not emit OG tags.

### B-13 · `.env.example` incomplete (Low)
`backend/.env.example` is missing SMTP, email-provider, payment, Google, `SETTINGS_ENCRYPTION_KEY` and `INSTALL_LOCK_FILE` keys that `config/env.js` reads. Buyers cannot configure the product from the example alone.

---

## 4. Security findings

Severity: **Critical / High / Medium / Low**.

### S-1 · Module permissions bypassed on most admin routes — **High — Remediated 2026-11-30**
`backend/src/routes/content.routes.js:21`, `backend/src/routes/system.routes.js:17`, `backend/src/lib/crud.js:26-99`

This was the original audit finding. Sensitive CRUD routes enforce module/action permissions, and dashboard, report/export, activity, payment-gateway, settings, contact, notification, homepage, upload-delete, order-list and return-list paths now require their corresponding module permissions. `crudRouter` applies permissions by HTTP method. Installer access is governed by a separate one-time setup token and atomic lock. Tests verify restricted staff are denied and authorized admin access remains available.

### S-2 · `admin` role resolves to zero permissions — **High (functional) — Remediated 2026-11-30**
`backend/src/lib/permissions.js:35-55`, `backend/src/middleware/auth.js:33`

```js
let permissions = SYSTEM_ROLES[user.role] ?? [];
```

`SYSTEM_ROLES.admin` now resolves to the configured module permission set. Regression coverage confirms an `admin` account can access its authorized management endpoints.

### S-3 · Unauthenticated installer can create a superadmin — **High — Remediated 2026-11-30**
`backend/src/routes/system.routes.js:361-423`

`POST /installation/install` now requires a constant-time-checked `INSTALLATION_SETUP_TOKEN`, rejects existing admin/superadmin accounts, and claims a unique singleton database lock before seeding. The frontend transmits the token only in a request header. Filesystem locking and commercial license verification remain separate, unimplemented items.

### S-4 · Return refund can be recorded without money moving — **High — Remediated 2026-11-30**
`backend/src/routes/commerce.routes.js:447-527`

See B-1. Refund requests now call the provider service, record pending/processed attempts, reject amounts beyond the remaining captured amount, and do not mark pending refunds as completed.

### S-5 · Free-shipping / charge manipulation — **High (business logic) — Remediated 2026-11-30**
`backend/src/routes/order.routes.js:195-202`, `services/cart.js:102-108`

See B-2. Shipping charges and serviceability are now resolved from server-side method/settings data.

### S-6 · Anonymous disk-fill and review spam — **Medium**
`backend/src/routes/commerce.routes.js:322-348`, `backend/src/routes/system.routes.js:426-434`

- `POST /reviews` is `optionalAuth` and stores every `images[]` data URL to disk. There is no cap on array length and no auth requirement.
- `POST /upload` requires only `requireAuth`, so any customer can write files (5 MB each, rate-limited only by the global 300 req/min).

**Fix:** require auth for review images (or cap to 3 and 1 MB), rate-limit `/upload` per user, and add a per-user storage quota.

### S-7 · Admin cannot read SMTP settings; public settings leak identifiers — **Medium — Remediated 2026-11-30**
`backend/src/routes/content.routes.js:287-305`

`GET /settings` now returns only allowlisted storefront fields. `GET /settings/admin` requires `settings:view` and masks the SMTP password while reporting whether one is configured. The admin settings page uses the protected endpoint; regression tests assert tax, SMTP, and bank fields are absent from public output.

### S-8 · Stored XSS in CMS pages and product descriptions — **Medium**
`frontend/src/app/(storefront)/pages/[slug]/page.jsx:86-89`
`frontend/src/app/(storefront)/product/[slug]/page.jsx:590-592`

Both render admin-authored HTML with `dangerouslySetInnerHTML` and no sanitizer. A privileged CMS account or a compromised admin can inject scripts that steal customer tokens from `localStorage`.

**Fix:** sanitize on save (e.g. a strict allowlist) and/or render Markdown. If HTML is required, sanitize again on output.

### S-9 · Tokens in `localStorage` / `sessionStorage` — **Medium**
`frontend/src/lib/api.js:9-31`

Access and refresh tokens are readable by JavaScript. Combined with S-8 this is a direct account-takeover path. There is no httpOnly-cookie option.

**Fix:** move refresh tokens to an httpOnly, SameSite=Strict cookie and keep the access token in memory; or at minimum shorten the refresh TTL and add rotation-reuse detection (a reused refresh token currently just fails, it does not revoke the family).

### S-10 · Auth rate limiter is shared by every auth route — **Medium**
`backend/src/app.js:28`, `backend/src/middleware/security.js:43-53`

`app.use("/api/v1/auth", authRateLimiter)` applies 30 requests / 15 min / IP to **all** auth routes, including `GET /auth/me`, which the SPA calls on every load. Behind a NAT or with several tabs, normal users get `429`. Conversely, `resend-otp` calls `issueOtp`, which deletes the previous token and resets the 5-attempt counter, so an attacker with many IPs can keep guessing.

**Fix:** separate limiters (login/reset strict per identifier + IP, `me`/`refresh` lenient), and count OTP failures per identifier across resends.

### S-11 · Demo payment confirmation is accepted outside production — **Medium**
`backend/src/routes/payment.routes.js:109-187`, `backend/src/services/payment.js:88,131,187`

When a gateway has no credentials and `NODE_ENV !== "production"`, `createProviderPayment` returns `demo_rzp_<Date.now()>`. `POST /payments/verify` with `demo: true` then marks the order paid with no signature. The ids are time-based and enumerable. Staging/demo deployments exposed to the internet can be marked paid.

**Fix:** gate demo confirmation behind an explicit `ALLOW_DEMO_PAYMENTS` env flag that defaults off, and use a random UUID for demo ids.

### S-12 · Regex injection / expensive queries in admin search — **Medium**
`backend/src/lib/crud.js:17-22`, `backend/src/routes/user.routes.js:49-55`, `backend/src/routes/content.routes.js:347-354`

Search terms are passed straight into `{ $regex: value, $options: "i" }` without escaping (the contact route escapes; these do not). A crafted pattern can create very expensive scans and enables regex injection.

**Fix:** escape with the same helper used in `content.routes.js:192`, and/or use the existing text index on `Product`.

### S-13 · Sensitive changes are not audited — **Medium**
`backend/src/routes/content.routes.js:306-343`, `backend/src/routes/payment.routes.js:40-74`

`crudRouter` logs create/update/delete, but `PATCH /settings/:key`, `POST /settings/reset/:key` and `PATCH /payments/gateways/:provider` never call `logActivity`. There is no record of who changed SMTP, enabled live payments, or rotated keys.

**Fix:** log these with actor, key, and a diff of non-secret fields (never the secret value).

### S-14 · `export` permission is dead — **Medium — Remediated 2026-11-30**
Report CSV/PDF exports now require `reports:export` in addition to the report view permission.

### S-15 · Installation/status and health expose deployment details — **Low**
`backend/src/routes/system.routes.js:361-372`

`GET /installation/status` is public and reports `nodeVersion`, `mongoConfigured`, `installed`, `completedAt`. Useful for reconnaissance.

**Fix:** require admin after installation, or return only `{ installed }` publicly.

### S-16 · Origin check allows missing `Origin` — **Low**
`backend/src/middleware/security.js:60-75`

CSRF protection is origin-based, and requests with no `Origin` are allowed. This is safe today because auth is Bearer-only, but it becomes unsafe the moment cookies are introduced (see S-9). CORS also sets `credentials: true` although no cookies are used.

### S-17 · `INSTALL_LOCK_FILE` is dead configuration — **Low**
`backend/src/config/env.js:83`. Declared, never read. The install lock is DB-only, so restoring an old database re-opens the installer.

### S-18 · Guest checkout can create invalid customer emails — **Low**
`backend/src/routes/order.routes.js:203-206`

If a guest omits `shippingAddress.email`, the backend synthesizes `firstname.lastname@guest.local` and sends order mail there. The frontend requires it, but the API does not.

**Fix:** require `email` when `req.user` is absent.

### S-19 · Webhook silently ignores unknown payments — **Low**
`backend/src/routes/payment.routes.js:292-343`

If no `Payment` matches `providerOrderId`, the handler still returns `200`. A misconfigured gateway or a real payment for a deleted order is dropped without an alert or log.

**Fix:** log a warning with the provider/order id and return `200` only to stop retries, but record it in `Notification`/`ActivityLog`.

### S-20 · Password policy is length-only — **Low**
`backend/src/routes/auth.routes.js:15` (`min(8)`). No complexity or breached-password check. Acceptable for a CodeCanyon product, but document it.

### Positive findings (verified, no action)
- `scrypt` hashing with per-password salt and `timingSafeEqual` (`lib/password.js`).
- JWT HS256 with signature + `exp` check; access/refresh types separated (`lib/jwt.js`).
- Refresh-token rotation with a hashed stored token and revocation (`auth.routes.js:181-210`, `298-301`).
- Request-body sanitization blocks `$`/`.` keys and prototype pollution (`middleware/sanitizeBody.js`).
- Upload magic-byte validation, size cap and randomized filenames (`lib/upload.js`).
- Webhook signatures: Razorpay HMAC, Stripe `t=`/`v1=` with 5-minute tolerance, PayPal verify API (`services/payment.js:468-562`).
- Gateway secrets encrypted at rest with AES-256-GCM (`lib/secrets.js`) and redacted in API responses (`payment.routes.js:24-36`).
- Payment verification re-fetches the transaction and checks amount + currency (`services/payment.js:199-340`).
- Stock deduction is idempotent via `stockDeducted` claim + rollback (`order.routes.js:78-159`).
- Error handler hides 500 details in production (`middleware/errorHandler.js`).
- Helmet, HPP, CORS allowlist, global rate limit, request logging with redaction.
- `npm audit`: 0 vulnerabilities (backend and frontend).

---

## 5. Frontend wiring gaps tied to backend

| Area | Gap | File |
|------|-----|------|
| Size chart | PDP never calls `/size-charts`; only a static size-guide link | `frontend/src/app/(storefront)/product/[slug]/page.jsx:438` |
| Product video | `product.video` stored, never rendered | same file |
| Admin login | No `/admin/login` page | `frontend/src/app/` |
| Redirects | `Redirect` records are never consulted during navigation | storefront routing |
| Backup/restore | No admin page or API | — |
| Notifications log | Email templates exist; `Notification` history is only exposed at `/notifications`, no dedicated admin page (messages page shows email history) | `admin/messages` |
| Reports | No `.xlsx` export option | `admin/reports` |

Working as intended: header search suggestions, homepage sections, banners, coupons, cart/wishlist, checkout with server-side shipping validation, order tracking, invoice PDF/email, returns with images, reviews with images, role editor, installation page, activity log, reports with CSV/PDF, protected admin settings.

---

## 6. Recommended fix order

1. **Completed 2026-11-30:** S-1/S-2/S-3/S-4/S-5/S-7/S-14 and B-1/B-2.
2. **Remaining security work:** S-6, S-8/S-9, S-10/S-11, S-12/S-13, S-15 through S-20.
3. **Remaining module work:** B-3 through B-13, including admin login, size-chart rendering, remaining installer steps, backup API, currency propagation, XLSX, coupon rollback, redirects, OG image, and `.env.example`.

---

## 7. Verification notes

- `backend npm test -- --test-concurrency=1`: 91 tests passed, 0 failed.
- Backend lint and format checks passed before this documentation-only update.
- `frontend npm run build`: production build passed; targeted ESLint for the changed screens passed. Full frontend lint previously reported issues in two untouched files.
- The audit's earlier `npm audit --omit=dev` result was 0 vulnerabilities in both packages; it was not rerun for this remediation.
- No live MongoDB deployment, SMTP/Brevo delivery, or payment gateway was tested.
- Backend `.env` currently has `EMAIL_PROVIDER=brevo` with an invalid key (`BREVO_HTTP_401`) and mismatched senders (`SMTP_FROM="Shop"`, `EMAIL_FROM=Hotel`). Email delivery will fail until valid credentials and consistent Loom & Line sender branding are supplied. Customer flows continue (non-strict mail), but admin "send test" will surface the error.
