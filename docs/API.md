# REST API reference

Base URL: `http://localhost:5000/api/v1`

## Response format

```json
{
  "success": true,
  "message": "OK",
  "data": {},
  "meta": { "requestId": "uuid", "timestamp": "...", "pagination": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
}
```

Errors use the same envelope with `success: false`, a `code`, and optionally `errors` from Zod validation.

When MongoDB is unreachable the API stays up in development, reports `degraded` on `/api/v1/health`, returns `503` with code `NOT_READY` from `/api/v1/health/ready`, and answers data routes with `503` and code `SERVICE_UNAVAILABLE`.

## Authentication

Send `Authorization: Bearer <accessToken>`. Guest cart/checkout requests should send `x-session-id: <uuid>`; the frontend generates and stores one automatically.

| Endpoint | Access | Purpose |
| -------- | ------ | ------- |
| `POST /auth/register` | public | Create customer, send verification OTP |
| `POST /auth/login` | public | Login with email/mobile + password; `rememberMe` issues a refresh token |
| `POST /auth/refresh` | public | Exchange refresh token for a new access token |
| `POST /auth/google` | public | Google `id_token` or demo `googleId + email + name` |
| `POST /auth/verify-email`, `POST /auth/resend-otp` | public | Email OTP verification |
| `POST /auth/forgot-password`, `POST /auth/reset-password` | public | Password reset OTP flow |
| `POST /auth/logout`, `POST /auth/logout-all` | auth | End one or all sessions |
| `GET /auth/me`, `PATCH /auth/me` | auth | Read/update profile |
| `GET|POST|PATCH|DELETE /auth/addresses` | auth | Saved addresses |
| `GET /users/customers`, `GET /users/customers/:id`, `PATCH /users/customers/:id` | admin | Customer management |
| `GET /users/staff`, `POST /users/staff`, `PATCH|DELETE /users/staff/:id`, `PATCH /users/staff/:id/password` | admin | Staff accounts |
| `GET /users/roles`, `POST /users/roles`, `PATCH|DELETE /users/roles/:id` | admin | Roles |
| `GET /users/permissions` | admin | Available modules/actions and role defaults |

Roles: `customer`, `staff`, `admin`, `superadmin`. Admin routes check both role and module permission (`view`, `create`, `update`, `delete`, `export`).

## Catalog

| Endpoint | Access | Purpose |
| -------- | ------ | ------- |
| `GET /categories`, `GET /categories/tree`, `GET /categories/:id`, `GET /categories/:id/products` | public | Categories and hierarchy |
| `POST|PATCH|DELETE /categories` | admin | Category CRUD |
| `GET /brands`, `POST|PATCH|DELETE /brands` | public/admin | Brand CRUD |
| `GET /products?search&categoryId&subcategoryId&brandId&minPrice&maxPrice&size&color&sort&page&limit` | public | Product list |
| `GET /products/:slugOrId` | public | Product + related products |
| `POST|PATCH|DELETE /products` | admin | Product CRUD |
| `POST|PATCH|DELETE /products/:id/images` | admin | Upload, reorder/primary, delete gallery images |
| `POST /products/:id/view`, `POST /products/:id/stock/check` | public | View count, stock check |
| `GET /size-charts`, `POST|PATCH|DELETE /size-charts` | public/admin | Size charts |
| `GET /inventory`, `GET /inventory/low-stock`, `GET /inventory/movements`, `POST /inventory/adjust` | admin | Stock ledger and adjustments |

## Cart, wishlist, coupons, reviews

| Endpoint | Access | Purpose |
| -------- | ------ | ------- |
| `GET /cart` | public/auth | Cart with server-calculated totals |
| `POST /cart/items`, `PATCH /cart/items/:itemId`, `DELETE /cart/items/:itemId` | public/auth | Add, change quantity/variant, remove |
| `POST /cart/coupon`, `DELETE /cart/coupon` | public/auth | Apply/remove coupon |
| `GET /wishlist`, `POST /wishlist/:productId`, `DELETE /wishlist/:productId`, `POST /wishlist/:productId/move-to-cart` | auth | Wishlist |
| `GET /coupons`, `POST|PATCH|DELETE /coupons`, `POST /coupons/validate` | admin/public | Coupons |
| `GET /reviews?productId&status`, `POST /reviews` | public | Approved reviews, submit review |
| `PATCH|DELETE /reviews/:id` | admin | Moderate reviews |

## Checkout, orders, payments, shipping

| Endpoint | Access | Purpose |
| -------- | ------ | ------- |
| `POST /orders/checkout` | public/auth | Place order, stock deduction, confirmation email |
| `GET /orders`, `GET /orders/:id` | auth/admin | Order lists (admins may pass `all=true`) |
| `PATCH /orders/:id/status`, `PATCH /orders/:id/notes`, `POST /orders/:id/cancel` | admin/auth | Workflow |
| `GET /orders/:id/invoice.pdf`, `POST /orders/:id/invoice/email` | auth/admin | PDF invoice |
| `GET /payments/gateways`, `PATCH /payments/gateways/:provider` | admin | Gateway configuration |
| `POST /payments/verify` | public/auth | Confirm a provider/demo payment |
| `POST /payments/webhook/:provider` | provider | Signed Razorpay/Stripe/PayPal webhook |
| `GET /payments/transactions`, `POST /payments/refund` | admin | Transactions and refunds |
| `GET /shipping/methods?pincode=` | public | Available shipping methods |
| `POST|PATCH|DELETE /shipping/methods` | admin | Shipping rules |
| `GET /shipping/shipments`, `POST /shipping/shipments`, `PATCH /shipping/shipments/:id` | admin | Shipments and tracking |
| `POST /returns`, `GET /returns` | auth | Return requests |
| `PATCH /returns/:id` | admin | Approve/reject/refund/restock |

## Content, system, and reports

| Endpoint | Access | Purpose |
| -------- | ------ | ------- |
| `GET /home` | public | Homepage data and section settings |
| `PUT|PATCH /home` | admin | Featured products/categories and section toggles |
| `GET /banners`, `POST|PATCH|DELETE /banners` | public/admin | Banners |
| `GET /pages`, `GET /pages/:slug`, `POST|PATCH|DELETE /pages` | public/admin | CMS pages |
| `GET /newsletter`, `POST /newsletter/subscribe`, `DELETE /newsletter/:id` | public/admin | Newsletter |
| `POST /contact`, `GET|PATCH|DELETE /contact` | public/admin | Contact-form messages and inbox status |
| `GET /search?q=` | public | Search, suggestions, recent searches |
| `GET /settings`, `PATCH /settings/:key`, `POST /settings/reset/:key` | public/admin | Settings by group (`site`, `tax`, `shipping`, `smtp`, `seo`) |
| `GET /tax`, `POST|PATCH|DELETE /tax` | public/admin | GST rules |
| `GET /redirects`, `POST|PATCH|DELETE /redirects` | public/admin | SEO redirects |
| `GET /seo/sitemap.xml`, `GET /seo/robots.txt` | public | Backend search-engine files (the storefront also serves `/sitemap.xml` and `/robots.txt`) |
| `GET /email-templates`, `POST|PATCH|DELETE /email-templates/:id`, `POST /email-templates/preview/:key` | admin | Transactional templates and rendering preview |
| `GET /notifications`, `POST /notifications/test` | admin | Email history and SMTP test send |
| `POST /upload` | auth/admin | Base64 image upload |
| `GET /dashboard?from&to` | admin | Dashboard aggregates |
| `GET /reports/{sales,products,categories,customers,orders,payments,returns,inventory,low-stock,tax}?export=csv|pdf` | admin | Reports with CSV and PDF export |
| `GET /activity?module&action&from&to` | admin | Audit log |
| `GET /installation/status`, `POST /installation/install` | public | First-run setup and lock |
| `GET /health` | public | Liveness/database status |

## Pagination and filtering

List endpoints accept `page` (default 1), `limit` (default 20, max 100) and `sort`. The admin CRUD factory additionally accepts `search` and filter fields per resource. The React helper `apiList()` in `frontend/src/lib/api.js` reads `data` and `meta.pagination` automatically.
