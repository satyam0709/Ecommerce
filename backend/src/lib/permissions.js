export const MODULES = [
  "dashboard",
  "products",
  "categories",
  "brands",
  "inventory",
  "sizeCharts",
  "orders",
  "returns",
  "coupons",
  "customers",
  "reviews",
  "banners",
  "pages",
  "newsletter",
  "reports",
  "taxes",
  "seo",
  "payments",
  "shipping",
  "settings",
  "roles",
  "activity",
  "notifications",
  "contact",
  "uploads",
];
export const PERMISSION_ACTIONS = ["view", "create", "update", "delete", "export"];
export function permissionKey(module, action) {
  return `${module}:${action}`;
}
export function allPermissions() {
  return MODULES.flatMap((module) =>
    PERMISSION_ACTIONS.map((action) => permissionKey(module, action)),
  );
}
export const SYSTEM_ROLES = {
  superadmin: allPermissions(),
  admin: allPermissions(),
  manager: MODULES.flatMap((module) =>
    PERMISSION_ACTIONS.filter((action) => action !== "delete" || module !== "settings").map(
      (action) => permissionKey(module, action),
    ),
  ),
  staff: [
    "dashboard:view",
    "products:view",
    "categories:view",
    "brands:view",
    "inventory:view",
    "orders:view",
    "orders:update",
    "customers:view",
    "reviews:view",
    "banners:view",
    "banners:update",
    "returns:view",
    "returns:update",
  ],
  viewer: MODULES.map((module) => permissionKey(module, "view")),
};
