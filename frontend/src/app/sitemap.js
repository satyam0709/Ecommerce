const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1";

async function apiList(path) {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 3600 },
    });
    if (!response.ok) {
      return [];
    }
    const payload = await response.json();
    return Array.isArray(payload.data) ? payload.data : [];
  } catch {
    return [];
  }
}

export const revalidate = 3600;

export default async function sitemap() {
  const [products, categories, pages] = await Promise.all([
    apiList("/products?limit=100&isActive=true"),
    apiList("/categories?isActive=true"),
    apiList("/pages?isActive=true"),
  ]);
  const now = new Date();
  const staticRoutes = ["", "/shop", "/search", "/about", "/contact", "/faq", "/size-guide"].map(
    (route) => ({
      url: `${SITE_URL}${route}`,
      lastModified: now,
      changeFrequency: route === "" ? "daily" : "weekly",
      priority: route === "" ? 1 : 0.7,
    }),
  );
  const productRoutes = products.map((product) => ({
    url: `${SITE_URL}/product/${product.slug}`,
    lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));
  const categoryRoutes = categories.map((category) => ({
    url: `${SITE_URL}/shop?category=${encodeURIComponent(category.slug)}`,
    lastModified: category.updatedAt ? new Date(category.updatedAt) : now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));
  const pageRoutes = pages.map((page) => ({
    url: `${SITE_URL}/pages/${page.slug}`,
    lastModified: page.updatedAt ? new Date(page.updatedAt) : now,
    changeFrequency: "monthly",
    priority: 0.5,
  }));
  return [...staticRoutes, ...productRoutes, ...categoryRoutes, ...pageRoutes];
}
