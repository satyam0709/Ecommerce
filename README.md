# Loom & Line

A complete clothing e-commerce platform: responsive Next.js storefront, admin panel, and Express/MongoDB REST API. All 29 modules in `requriment.txt` are implemented.

## Requirement coverage

| # | Requirement module | Where it lives |
|---|--------------------|----------------|
| 1 | Authentication & user management (OTP email verification, Google login, remember-me, password reset, logout-all-devices, RBAC staff accounts) | `POST /auth/*`, `/users/staff`, `/users/roles`; storefront login/register/verify/forgot-password/account |
| 2 | Admin dashboard (revenue, orders, customers, products, low stock, recent/top products, sales graph, date filter) | `GET /dashboard`; Admin → Dashboard |
| 3 | Category + subcategory management, hierarchy, image, banner, display order | `/categories`, `/categories/tree`; Admin → Categories |
| 4 | Brand management, logo, brand-wise listing | `/brands`, `/products?brandId=`; Admin → Brands, storefront shop filters |
| 5 | Product management, gallery (upload/primary/sort/delete), size/colour variations, SKU/stock/price per variant, SEO fields | `/products`, `/products/:id/images`; Admin → Products and product media editor |
| 6 | Size charts with units and measurements, category/product assignment | `/size-charts`; Admin → Size charts, product detail "Size guide" |
| 7 | Inventory, stock-in/out, adjustments, low stock, movement history, automatic deduction/restock | `/inventory/*`; Admin → Inventory |
| 8 | Customer website: banners, categories, new arrivals, trending, best sellers, special offers, brands, newsletter, footer; listing filters/sort/pagination/grid-list; product gallery zoom, variants, reviews, related and recently viewed | `/home`, `/products`, `/banners`, `/newsletter`; storefront routes |
| 9 | Search by name/SKU/category/brand, suggestions, recent searches, no-result hints, result filters | `GET /search`; storefront `/search` |
| 10 | Cart: add/update/remove, variant changes, prices, discount, shipping, tax, coupons, guest + saved carts | `/cart/*`; storefront `/cart` |
| 11 | Wishlist with availability and move-to-cart | `/wishlist`; storefront `/wishlist` |
| 12 | Checkout: guest or signed-in, saved/new addresses, billing, shipping method, coupon, GST, summary, payment selection, confirmation page | `/checkout`, `/orders/checkout`; storefront `/checkout`, `/checkout/success` |
| 13 | Payments: Razorpay/Stripe/PayPal/COD/bank transfer, gateway config, test/live, transactions, failures, refunds, signed webhooks | `/payments/*`; Admin → Payments |
| 14 | Orders: search/filter, detail, variants, status workflow, saved invoice snapshots with sequential numbering, branded invoice preview/PDF/email, notes, cancel, tracking | `/orders/*`, `/invoices`; Admin → Invoices, Account → Orders |
| 15 | Shipping methods, charges, free-shipping threshold, location/pincode rules, shipments, courier/tracking, notifications | `/shipping/*`; Admin → Shipping |
| 16 | Returns: reasons, images, approval/rejection, statuses, refund calculation/tracking, history, restocking | `/returns`, `/payments/refund`; Admin → Returns, Account → Returns |
| 17 | Coupons: fixed/percent, product/category/customer targeting, minimums, caps, expiry, usage limits, first-order, free shipping | `/coupons`, `/coupons/validate`; Admin → Coupons |
| 18 | Customers: list, details, registration date, order history, lifetime spend, addresses, block/unblock, status, search | `/customers/*`; Admin → Customers |
| 19 | Reviews & ratings: 1–5 stars, feedback, images, moderation, approved-only display | `/reviews`; Admin → Reviews, product detail |
| 20 | Banners & homepage management: desktop/mobile images, CTA, scheduling, order, featured products/categories, sections | `/banners`, `/home`; Admin → Banners |
| 21 | CMS pages: About, Contact, Privacy, Terms, Shipping, Returns, FAQ, Size Guide, custom pages, SEO | `/pages`; Admin → Pages, storefront `/pages/:slug` |
| 22 | Notifications & email: registration, verification, password reset, order/payment/status/shipping/delivery/cancellation/refund/admin alerts, SMTP config, editable templates | `/notifications`, `/email-templates`; Admin → Messages, Settings |
| 23 | Reports: daily/monthly/yearly sales, products, categories, brands, customers, orders, payments, returns, inventory, tax, CSV export | `/reports/*`; Admin → Reports |
| 24 | Tax & GST: rates, product/category rules, inclusive/exclusive, CGST/SGST/IGST, invoice tax details, HSN codes, tax report | `/tax`, `/reports/tax`; Admin → Taxes |
| 25 | SEO: product/category SEO fields, slugs, canonical, sitemap.xml, robots.txt, Open Graph, image alt, schema markup, redirects | `/seo/*`, `/redirects`; Admin → SEO |
| 26 | Settings: site name, logo/favicon, contacts, currency/format, timezone, date format, social links, SMTP, payment, shipping, tax, maintenance mode | `/settings`; Admin → Settings |
| 27 | Roles & permissions: admin roles, staff accounts, module-wise view/create/update/delete/export, restricted settings, activity log | `/users/roles`, `/users/staff`, `/users/permissions`, `/activity`; Admin → Roles & staff, Activity |
| 28 | Installation wizard & CodeCanyon config: requirement checks, env/database check, admin account, app URL, SMTP, demo data, lock, license field, upgrade docs | `/installation/*`; Admin → Installation, `docs/INSTALL.md` |
| 29 | Security & system: scrypt hashing, JWT + refresh, RBAC, Zod validation, rate limiting, origin/XSS/sanitization checks, safe uploads, webhook signatures, error logs, backup/restore, activity logs, safe responses, CSRF-safe headers | backend middleware/services; `npm run db:backup`, `npm run db:restore` |

## Stack

| Layer | Technology |
| ----- | ---------- |
| Frontend | Next.js 16 (App Router), React 19, JavaScript (JSX) |
| Styling | Tailwind CSS 4, CSS-variable design tokens, Montserrat |
| Backend | Node.js 22, Express 5, JavaScript (ESM) |
| Database | MongoDB 7+/8 with Mongoose 9 |
| Validation | Zod 4 |
| Auth | HMAC-signed JWT + scrypt (no external auth service) |
| Invoice PDF | Shared HTML/CSS template rendered to A4 with Puppeteer-managed Chromium |
| CSV/report exports | Dependency-free generators in `backend/src/lib` |

## Structure

```text
E-commerce/
├─ frontend/
│  ├─ src/app/(storefront)/   # Storefront pages
│  ├─ src/app/admin/          # Admin panel pages
│  ├─ src/components/         # UI primitives, shells, admin widgets, product cards
│  ├─ src/lib/                # API client, auth/shop contexts, formatting
│  └─ src/sections/           # Home sections
├─ backend/
│  ├─ src/config/             # Env validation, database
│  ├─ src/lib/                # JWT, passwords, RBAC, CRUD factory, mailer, PDF, CSV, uploads
│  ├─ src/middleware/         # Security, validation, auth, errors, logging
│  ├─ src/models/             # Mongoose schemas by domain
│  ├─ src/routes/             # One router per API domain
│  ├─ src/services/           # Cart, tax, inventory, payment, invoice services
│  └─ src/scripts/            # Seed and backup/restore CLIs
├─ docs/INSTALL.md            # Installation and operations
├─ docs/API.md                # REST API reference
├─ docs/USER-GUIDE.md         # Admin and customer walkthrough
└─ requriment.txt             # Source requirements
```

## Quick start

```powershell
# 1. MongoDB (see docs/INSTALL.md for other options)
docker run --name loomline-mongo -p 27017:27017 -d mongo:8

# 2. API
cd backend
Copy-Item .env.example .env
npm install
npm run seed
npm run dev

# 3. Frontend (new terminal)
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

The backend install downloads Puppeteer's managed Chromium for invoice PDFs. Production installs must allow Puppeteer's install script to run and provide the Chromium runtime libraries required by the host.

- Storefront: http://localhost:3000
- Admin: http://localhost:3000/admin
- API health: http://localhost:5000/api/v1/health

`npm run seed` loads demo content. To create the first super admin at the same time, set both `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` before running it; there is no default password. Without them no admin is created; open `/admin/installation` to run the first-run wizard instead.

## Quality checks

```powershell
cd backend && npm run lint && npm run format:check
cd ../frontend && npm run lint && npm run format:check && npm run build
```

The backend runs directly from `backend/src` with Node.js ESM and needs no compile step. All of these checks currently pass.

## Notes on implementation choices

- Payment gateways fall back to a local demo mode when no keys are configured so the full order workflow is testable offline. Real webhook signature verification is implemented for Razorpay, Stripe and PayPal.
- Email delivery uses an optional webhook/SMTP configuration and otherwise logs to the API console; every message is persisted in `/notifications`.
- Uploads are stored under `backend/uploads` and served at `/uploads/<file>`.
- Invoices are snapshotted from persisted order totals and product rows at checkout, numbered atomically per year, and rendered from one shared HTML/CSS template for previews, downloads, and emailed PDFs.
