import { Router } from "express";
import { authRouter } from "./auth.routes.js";
import { userRouter } from "./user.routes.js";
import {
  brandRouter,
  categoryRouter,
  inventoryRouter,
  productRouter,
  sizeChartRouter,
} from "./catalog.routes.js";
import {
  cartRouter,
  couponRouter,
  returnRouter,
  reviewRouter,
  shippingRouter,
  wishlistRouter,
} from "./commerce.routes.js";
import { orderRouter } from "./order.routes.js";
import { invoiceRouter } from "./invoice.routes.js";
import { paymentRouter } from "./payment.routes.js";
import {
  bannerRouter,
  contactRouter,
  emailTemplateRouter,
  newsletterRouter,
  notificationRouter,
  pageRouter,
  redirectRouter,
  searchRouter,
  settingsRouter,
  taxRouter,
} from "./content.routes.js";
import {
  activityRouter,
  homepageRouter,
  installationRouter,
  reportRouter,
  seoRouter,
  systemRouter,
  uploadRouter,
} from "./system.routes.js";
import { healthRouter } from "./health.routes.js";
import { adminDashboardRouter } from "./admin-dashboard.routes.js";
import { ensureSettings } from "./content.routes.js";
export const apiRouter = Router();
void ensureSettings();
apiRouter.use(healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/categories", categoryRouter);
apiRouter.use("/brands", brandRouter);
apiRouter.use("/products", productRouter);
apiRouter.use("/size-charts", sizeChartRouter);
apiRouter.use("/inventory", inventoryRouter);
apiRouter.use("/cart", cartRouter);
apiRouter.use("/wishlist", wishlistRouter);
apiRouter.use("/coupons", couponRouter);
apiRouter.use("/reviews", reviewRouter);
apiRouter.use("/returns", returnRouter);
apiRouter.use("/shipping", shippingRouter);
apiRouter.use("/orders", orderRouter);
apiRouter.use("/invoices", invoiceRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/banners", bannerRouter);
apiRouter.use("/pages", pageRouter);
apiRouter.use("/newsletter", newsletterRouter);
apiRouter.use("/contact", contactRouter);
apiRouter.use("/search", searchRouter);
apiRouter.use("/settings", settingsRouter);
apiRouter.use("/tax", taxRouter);
apiRouter.use("/redirects", redirectRouter);
apiRouter.use("/email-templates", emailTemplateRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use("/dashboard", systemRouter);
apiRouter.use("/admin/dashboard", adminDashboardRouter);
apiRouter.use("/reports", reportRouter);
apiRouter.use("/activity", activityRouter);
apiRouter.use("/installation", installationRouter);
apiRouter.use("/upload", uploadRouter);
apiRouter.use("/home", homepageRouter);
apiRouter.use("/seo", seoRouter);
