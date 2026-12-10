# REST API reference

Base URL: `http://localhost:5000/api/v1`

## Response format

```json
{
  "success": true,
  "message": "OK",
  "data": {},
  "meta": {
    "requestId": "uuid",
    "timestamp": "...",
    "pagination": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 }
  }
}
```

Errors use the same envelope with `success: false`, a `code`, and optionally `errors` from Zod validation.

When MongoDB is unreachable the API stays up in development, reports `degraded` on `/api/v1/health`, returns `503` with code `NOT_READY` from `/api/v1/health/ready`, and answers data routes with `503` and code `SERVICE_UNAVAILABLE`.

## Authentication

Send `Authorization: Bearer <accessToken>`. Access tokens remain in frontend memory. By default, refresh tokens are rotated in an HttpOnly cookie; unsafe browser requests are checked against the configured origin allowlist. Set `AUTH_REFRESH_COOKIE=false` only when the frontend and API are cross-site, in which case refresh tokens use the request body. Guest cart/checkout requests should send `x-session-id: <uuid>`; the frontend generates and stores one automatically.

| Endpoint                                                                                                                  | Access                     | Purpose                                                                                |
| ------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------- |
| `POST /auth/register`                                                                                                     | public                     | Create customer, send verification OTP                                                 |
| `POST /auth/login`                                                                                                        | public                     | Customer login with email/mobile + password                                            |
| `POST /auth/admin/login`                                                                                                  | public                     | Staff/admin login with a stricter IP limiter; requires `totpCode` when enabled         |
| `POST /auth/refresh`                                                                                                      | public                     | Rotate the current session refresh token; reuse revokes that session family            |
| `POST /auth/google`                                                                                                       | public                     | Google `id_token` or demo `googleId + email + name`                                    |
| `POST /auth/verify-email`, `POST /auth/resend-otp`                                                                        | public                     | Email OTP verification                                                                 |
| `POST /auth/forgot-password`, `POST /auth/reset-password`                                                                 | public                     | Password reset OTP flow                                                                |
| `POST /auth/logout`, `POST /auth/logout-all`                                                                              | public/auth                | Revoke the current session or every session; access tokens are invalidated immediately |
| `GET /auth/sessions`, `DELETE /auth/sessions/:id`                                                                         | auth                       | List this account's active devices and revoke one owned session                        |
| `GET /auth/totp`, `POST /auth/totp/setup`, `POST /auth/totp/enable`, `POST /auth/totp/disable`, `DELETE /auth/totp/setup` | admin/staff auth           | Manage optional authenticator-based two-factor login and one-time recovery codes       |
| `PATCH /auth/password`                                                                                                    | auth                       | Change the current password and revoke every session                                   |
| `GET /auth/me`, `PATCH /auth/me`                                                                                          | auth                       | Read/update profile                                                                    |
| `GET                                                                                                                      | POST                       | PATCH                                                                                  | DELETE /auth/addresses` | auth | Saved addresses |
| `GET /users/customers`, `GET /users/customers/:id`                                                                        | admin / viewer (read-only) | Customer records                                                                       |
| `PATCH /users/customers/:id`                                                                                              | admin                      | Update customer                                                                        |
| `GET /users/staff`                                                                                                        | admin / viewer (read-only) | Staff accounts                                                                         |
| `POST /users/staff`, `PATCH /users/staff/:id`, `DELETE /users/staff/:id`, `PATCH /users/staff/:id/password`               | admin                      | Manage staff accounts                                                                  |
| `GET /users/roles`                                                                                                        | admin / viewer (read-only) | View roles                                                                             |
| `POST /users/roles`, `PATCH /users/roles/:id`, `DELETE /users/roles/:id`                                                  | admin                      | Manage roles                                                                           |
| `GET /users/permissions`                                                                                                  | admin / viewer (read-only) | Available modules/actions and role defaults                                            |

Roles: `customer`, `staff`, `manager`, `admin`, `superadmin`, and `viewer`. The optional seeded `viewer` account can read admin modules but cannot create, update, delete, export, or use write APIs. Admin routes check both role and module permission (`view`, `create`, `update`, `delete`, `export`); the viewer receives only `*:view` permissions.

## Catalog

| Endpoint                                                                                             | Access | Purpose                      |
| ---------------------------------------------------------------------------------------------------- | ------ | ---------------------------- |
| `GET /categories`, `GET /categories/tree`, `GET /categories/:id`, `GET /categories/:id/products`     | public | Categories and hierarchy     |
| `POST                                                                                                | PATCH  | DELETE /categories`          | admin        | Category CRUD                                  |
| `GET /brands`, `POST                                                                                 | PATCH  | DELETE /brands`              | public/admin | Brand CRUD                                     |
| `GET /products?search&categoryId&subcategoryId&brandId&minPrice&maxPrice&size&color&sort&page&limit` | public | Product list                 |
| `GET /products/:slugOrId`                                                                            | public | Product + related products   |
| `POST                                                                                                | PATCH  | DELETE /products`            | admin        | Product CRUD                                   |
| `POST                                                                                                | PATCH  | DELETE /products/:id/images` | admin        | Upload, reorder/primary, delete gallery images |
| `POST /products/:id/view`, `POST /products/:id/stock/check`                                          | public | View count, stock check      |
| `GET /size-charts`, `POST                                                                            | PATCH  | DELETE /size-charts`         | public/admin | Size charts                                    |
| `GET /inventory`, `GET /inventory/low-stock`, `GET /inventory/movements`, `POST /inventory/adjust`   | admin  | Stock ledger and adjustments |

## Cart, wishlist, coupons, reviews

| Endpoint                                                                                                              | Access               | Purpose                                    |
| --------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------ |
| `GET /cart`                                                                                                           | public/auth          | Cart with server-calculated totals         |
| `POST /cart/items`, `PATCH /cart/items/:itemId`, `DELETE /cart/items/:itemId`                                         | public/auth          | Add, change quantity/variant, remove       |
| `POST /cart/coupon`, `DELETE /cart/coupon`                                                                            | public/auth          | Apply/remove coupon                        |
| `GET /wishlist`, `POST /wishlist/:productId`, `DELETE /wishlist/:productId`, `POST /wishlist/:productId/move-to-cart` | auth                 | Wishlist                                   |
| `GET /coupons`, `POST                                                                                                 | PATCH                | DELETE /coupons`, `POST /coupons/validate` | admin/public     | Coupons |
| `GET /reviews?productId&status`, `POST /reviews`                                                                      | public               | Approved reviews, submit review            |
| `PATCH                                                                                                                | DELETE /reviews/:id` | admin                                      | Moderate reviews |

## Checkout, orders, payments, shipping

| Endpoint                                                                               | Access                             | Purpose                                                                                                                                   |
| -------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /orders/checkout`                                                                | public/auth                        | Recompute totals; validates configured shipping coverage; COD deducts stock at placement and online payments reserve stock for 15 minutes |
| `GET /orders`, `GET /orders/:id`                                                       | auth/admin                         | Order lists (admins may pass `all=true`)                                                                                                  |
| `GET /orders/guest/:orderNumber`                                                       | public with `X-Order-Lookup-Token` | Read a guest order using its signed, order-scoped lookup token                                                                            |
| `PATCH /orders/:id/status`, `PATCH /orders/:id/notes`, `POST /orders/:id/cancel`       | admin/auth                         | Workflow                                                                                                                                  |
| `GET /orders/:id/invoice`, `GET /orders/:id/invoice.pdf`                               | order owner or `orders:view`       | Branded HTML preview and A4 PDF from the saved invoice snapshot                                                                           |
| `GET /invoices`, `GET /invoices/:id`, `GET /invoices/:id.pdf`                          | `orders:view`                      | Admin/staff invoice listing, preview and download                                                                                         |
| `POST /orders/:id/invoice/email`                                                       | `orders:update`                    | Email the same generated invoice PDF to the order customer                                                                                |
| `GET /payments/gateways`, `PATCH /payments/gateways/:provider`                         | admin                              | Gateway configuration                                                                                                                     |
| `POST /payments/verify`                                                                | auth or guest token                | Confirm a provider/demo payment; guest requests must include `X-Order-Lookup-Token`                                                       |
| `POST /payments/webhook/:provider`                                                     | provider                           | Signed Razorpay/Stripe/PayPal webhook                                                                                                     |
| `GET /payments/transactions`, `POST /payments/refund`                                  | admin                              | Transactions and refunds                                                                                                                  |
| `GET /shipping/methods?pincode=&state=`                                                | public                             | Available shipping methods matching postal-code/state coverage                                                                            |
| `POST                                                                                  | PATCH                              | DELETE /shipping/methods`                                                                                                                 | admin | Shipping rules |
| `GET /shipping/shipments`, `POST /shipping/shipments`, `PATCH /shipping/shipments/:id` | admin                              | Shipments and tracking                                                                                                                    |
| `POST /returns`, `GET /returns`                                                        | auth                               | Return requests; customer requests are accepted within 7 days after delivery                                                              |
| `PATCH /returns/:id`                                                                   | admin                              | Approve/reject/refund/restock                                                                                                             |

Order status changes follow the sequence `Order Placed → Order Confirmed → Processing → Packed → Shipped → Out for Delivery → Delivered`. Cancellation is available before shipment; return/refund paths are handled separately. Shipment updates cannot skip lifecycle steps.

## Content, system, and reports

| Endpoint                                                                                                       | Access       | Purpose                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------- |
| `GET /home`                                                                                                    | public       | Homepage data and section settings                                                        |
| `PUT                                                                                                           | PATCH /home` | admin                                                                                     | Featured products/categories and section toggles |
| `GET /banners`, `POST                                                                                          | PATCH        | DELETE /banners`                                                                          | public/admin                                     | Banners                                       |
| `GET /pages`, `GET /pages/:slug`, `POST                                                                        | PATCH        | DELETE /pages`                                                                            | public/admin                                     | CMS pages                                     |
| `GET /newsletter`, `POST /newsletter/subscribe`, `DELETE /newsletter/:id`                                      | public/admin | Newsletter                                                                                |
| `POST /contact`, `GET                                                                                          | PATCH        | DELETE /contact`                                                                          | public/admin                                     | Contact-form messages and inbox status        |
| `GET /search?q=`                                                                                               | public       | Search, suggestions, recent searches                                                      |
| `GET /settings`, `PATCH /settings/:key`, `POST /settings/reset/:key`                                           | public/admin | Settings by group (`site`, `tax`, `shipping`, `smtp`, `seo`)                              |
| `GET /tax`, `POST                                                                                              | PATCH        | DELETE /tax`                                                                              | public/admin                                     | GST rules                                     |
| `GET /redirects`, `POST                                                                                        | PATCH        | DELETE /redirects`                                                                        | public/admin                                     | SEO redirects                                 |
| `GET /seo/sitemap.xml`, `GET /seo/robots.txt`                                                                  | public       | Backend search-engine files (the storefront also serves `/sitemap.xml` and `/robots.txt`) |
| `GET /email-templates`, `POST                                                                                  | PATCH        | DELETE /email-templates/:id`, `POST /email-templates/preview/:key`                        | admin                                            | Transactional templates and rendering preview |
| `GET /notifications`, `POST /notifications/test`                                                               | admin        | Email history and SMTP test send                                                          |
| `POST /upload`                                                                                                 | auth/admin   | Base64 image upload                                                                       |
| `GET /dashboard?from&to`                                                                                       | admin        | Dashboard aggregates                                                                      |
| `GET /reports/{sales,products,categories,customers,orders,payments,returns,inventory,low-stock,tax}?export=csv | pdf`         | admin                                                                                     | Reports with CSV and PDF export                  |
| `GET /activity?module&action&from&to`                                                                          | admin        | Audit log                                                                                 |
| `GET /installation/status`, `POST /installation/install`                                                       | public       | First-run setup and lock                                                                  |
| `GET /health`                                                                                                  | public       | Liveness/database status                                                                  |

## Pagination and filtering

List endpoints accept `page` (default 1), `limit` (default 20, max 100) and `sort`. The admin CRUD factory additionally accepts `search` and filter fields per resource. The React helper `apiList()` in `frontend/src/lib/api.js` reads `data` and `meta.pagination` automatically.
