# User guide

## Storefront

### Browse and buy

1. Open `/` for banners, featured categories, new arrivals, trending and best sellers.
2. Use the header search for names, SKUs, categories and brands; `/search` also shows recent searches.
3. On `/shop`, filter by category, brand, price, size, colour and availability, sort by latest/price/popularity/rating, and switch between grid and list view.
4. Open a product to choose size/colour, check the size guide, zoom the gallery, select quantity, then **Add to cart** or **Buy now**. Approved reviews and related/recently viewed products appear below.
5. In `/cart`, change quantity or variant, remove lines, and apply a coupon. Totals include discount, shipping and GST.
6. `/checkout` supports guest orders (email required) and signed-in orders (saved address selector). Choose shipping and payment methods, review the summary, then place the order.
7. For gateway orders with no configured keys, the checkout uses demo mode. The success page can simulate verification; configured gateways redirect to the provider and return via signed webhook. Guest order lookup uses a signed token stored in the current browser session, not in the URL.

### Account

- `/login`, `/register`, `/verify`, `/forgot-password` handle the full authentication lifecycle.
- `/account` shows profile and quick links; `/account/addresses` manages saved addresses.
- `/account/orders` and `/account/orders/[id]` show order status, timeline, payment status, invoice download and cancellation.
- Request a return within 7 days of delivery from an eligible order line; track it under `/account/returns`.
- `/wishlist` stores saved products and can move them to the cart.

## Admin panel

Sign in with an admin/staff account; customers are redirected to the storefront. Every module is available from the sidebar. An optional CodeCanyon `viewer` account can inspect admin screens in read-only mode; its write requests are rejected by the API.

| Area | What you can do |
| ---- | --------------- |
| Dashboard | Filter by date; review revenue, order counts, low stock, recent orders and top sellers |
| Products | Create/edit products, prices, tags, SEO and variants; use the **Media** action on a product to upload, reorder, set primary and delete gallery images |
| Categories / Brands | Manage hierarchy, images, banners, activation and display order |
| Size charts / Inventory | Define measurement charts; adjust stock, review low stock and movement history |
| Orders | Search/filter, open an order, update status, add notes, download or email the invoice, issue refunds |
| Returns / Reviews | Approve, inspect, restock and refund returns; approve/reject/delete reviews |
| Coupons | Configure fixed/percent, targeting, expiry, usage limits, first-order and free shipping rules |
| Shipping | Configure methods and rules; create shipments with courier and tracking; mark delivered |
| Payments | Enable gateways, set test/live keys, review transactions, issue refunds |
| Customers / Roles & staff | Block customers, manage staff accounts and module-level permissions |
| Banners / Pages / SEO / Settings / Taxes | Manage all storefront content, redirects, settings, GST rules and reports |
| Messages / Newsletter / Activity | Review transactional email history, subscribers and the admin audit log |
| Installation | Check server requirements, complete first-run setup, and view installation lock status |

## Operations

- Seed demo content: `cd backend && npm run seed`.
- Create a super admin during install wizard or by setting `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` before seeding.
- Backup/restore: `npm run db:backup` and `npm run db:restore` (requires MongoDB Database Tools).
- Gateway keys and email/SMTP configuration can be set either through environment variables or the admin panel.
- See `docs/INSTALL.md` for environment variables, production builds and troubleshooting, and `docs/API.md` for endpoint details.
