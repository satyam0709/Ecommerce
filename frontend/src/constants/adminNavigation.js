export const adminNavigation = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/admin", icon: "dashboard", available: true }],
  },
  {
    title: "Catalog",
    items: [
      { label: "Products", href: "/admin/products", icon: "products", available: true },
      { label: "Categories", href: "/admin/categories", icon: "categories", available: true },
      { label: "Brands", href: "/admin/brands", icon: "brands", available: true },
      { label: "Inventory", href: "/admin/inventory", icon: "inventory", available: true },
      { label: "Size charts", href: "/admin/size-charts", icon: "size-charts", available: true },
    ],
  },
  {
    title: "Sales",
    items: [
      { label: "Orders", href: "/admin/orders", icon: "orders", available: true },
      { label: "Returns", href: "/admin/returns", icon: "returns", available: true },
      { label: "Coupons", href: "/admin/coupons", icon: "coupons", available: true },
    ],
  },
  {
    title: "Customers",
    items: [
      { label: "Customers", href: "/admin/customers", icon: "customers", available: true },
      { label: "Reviews", href: "/admin/reviews", icon: "reviews", available: true },
    ],
  },
  {
    title: "Content",
    items: [
      { label: "Banners", href: "/admin/banners", icon: "banners", available: true },
      { label: "Homepage", href: "/admin/homepage", icon: "homepage", available: true },
      { label: "Pages", href: "/admin/pages", icon: "pages", available: true },
      { label: "Message inbox", href: "/admin/contact", icon: "contact", available: true },
      { label: "Email log", href: "/admin/messages", icon: "messages", available: true },
      {
        label: "Email templates",
        href: "/admin/email-templates",
        icon: "email-templates",
        available: true,
      },
      { label: "Newsletter", href: "/admin/newsletter", icon: "newsletter", available: true },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Reports", href: "/admin/reports", icon: "reports", available: true },
      { label: "Taxes", href: "/admin/taxes", icon: "taxes", available: true },
      { label: "SEO", href: "/admin/seo", icon: "seo", available: true },
      { label: "Payments", href: "/admin/payments", icon: "payments", available: true },
      { label: "Shipping", href: "/admin/shipping", icon: "shipping", available: true },
      { label: "Settings", href: "/admin/settings", icon: "settings", available: true },
      { label: "Roles & staff", href: "/admin/roles", icon: "roles", available: true },
      { label: "Activity log", href: "/admin/activity", icon: "activity", available: true },
    ],
  },
];
