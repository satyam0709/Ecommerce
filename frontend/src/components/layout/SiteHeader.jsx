"use client";
import {
  ChevronDown,
  Globe,
  Headphones,
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { Drawer } from "@/components/ui/Drawer";
import { IconButton } from "@/components/ui/IconButton";
import { storefrontCategories, storefrontNavigation } from "@/constants/navigation";
import { apiGet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRealtimeSync } from "@/lib/realtime";
import { useShop } from "@/lib/shop";
import { useSiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils/cn";

const ISLAND_TRANSITION = { type: "spring", duration: 0.36, bounce: 0.1 };

function initials(name) {
  return (
    String(name ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "LL"
  );
}

export function SiteHeader() {
  const site = useSiteSettings();
  const { user, isAdmin, logout } = useAuth();
  const { cart, wishlist } = useShop();

  const [menuOpen, setMenuOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState({
    products: [],
    categories: [],
    brands: [],
    recent: [],
  });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [liveCategories, setLiveCategories] = useState([]);

  const megaRef = useRef(null);
  const accountRef = useRef(null);
  const pathname = usePathname();
  const [activeCategorySlug, setActiveCategorySlug] = useState("");
  const [activeFilter, setActiveFilter] = useState("");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setActiveCategorySlug(sp.get("category") ?? "");
    setActiveFilter(sp.get("filter") ?? "");
  }, [pathname]);

  const fetchCategories = useCallback(() => {
    let cancelled = false;
    void apiGet("/categories/tree", { auth: false })
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setLiveCategories(data);
        }
      })
      .catch(() => {
        // Fallback to static navigation defaults when offline
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => fetchCategories(), [fetchCategories]);
  useRealtimeSync(fetchCategories, { intervalMs: 20000 });

  // Close dropdowns on outside click or route change
  useEffect(() => {
    setMegaOpen(false);
    setAccountOpen(false);
    setMenuOpen(false);
  }, [pathname, activeCategorySlug, activeFilter]);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (megaRef.current && !megaRef.current.contains(e.target)) setMegaOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target)) setAccountOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    if (!showSuggestions) return;
    const timer = window.setTimeout(() => {
      void apiGet(`/search?q=${encodeURIComponent(searchQuery.trim())}&suggest=true`, {
        auth: false,
      })
        .then((data) =>
          setSuggestions({
            products: data.products ?? [],
            categories: data.categories ?? [],
            brands: data.brands ?? [],
            recent: data.recent ?? [],
          }),
        )
        .catch(() => {
          // Suggestions are an enhancement; the header search still submits.
        });
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery, showSuggestions]);

  const navCategories = useMemo(() => {
    if (liveCategories.length > 0) {
      const dynamic = liveCategories.slice(0, 8).map((cat) => ({
        id: cat._id,
        label: cat.name,
        slug: cat.slug,
        href: `/shop?category=${encodeURIComponent(cat.slug)}`,
        children: cat.children ?? [],
      }));
      return [
        ...dynamic,
        { id: "new-in", label: "New In", href: "/shop?filter=new-in", badge: "NEW", children: [] },
        { id: "sale", label: "Sale", href: "/shop?filter=sale", isHot: true, children: [] },
      ];
    }
    return storefrontCategories.map((c) => ({ ...c, id: c.label, children: [] }));
  }, [liveCategories]);

  const cartCount = useMemo(
    () => (cart?.items ?? []).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0),
    [cart?.items],
  );
  const wishlistCount = wishlist?.length ?? 0;

  const hasSuggestions =
    suggestions.products.length +
      suggestions.categories.length +
      suggestions.brands.length +
      (!searchQuery.trim() ? suggestions.recent.length : 0) >
    0;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page/95 backdrop-blur-md">
      {/* Main Top Navigation Row */}
      <div className="border-b border-line/60">
        <Container className="flex h-18 items-center justify-between gap-4 lg:gap-8">
          {/* Brand Logo */}
          <Link
            href="/"
            className="group flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="flex size-9 items-center justify-center rounded-lg bg-inverse text-label-md font-bold text-on-inverse shadow-xs transition-transform duration-200 group-hover:scale-105">
              {site.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={site.logo}
                  alt={`${site.name} logo`}
                  className="size-9 rounded-lg object-cover"
                />
              ) : (
                initials(site.name)
              )}
            </span>
            <span className="text-lg font-bold tracking-tight whitespace-nowrap text-ink uppercase sm:text-2xl">
              {site.name}
            </span>
          </Link>

          {/* Central Search Bar */}
          <div className="relative hidden max-w-xl flex-1 md:block">
            <form
              action="/shop"
              method="GET"
              className="relative flex items-center overflow-hidden rounded-full border border-line bg-surface transition-all focus-within:border-accent focus-within:ring-1 focus-within:ring-accent"
            >
              <input
                type="text"
                name="q"
                autoComplete="off"
                placeholder="Search dresses, overshirts, trousers, denim..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setShowSuggestions(false)}
                className="h-10 w-full bg-transparent px-4 text-body text-ink placeholder:text-subtle focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="flex h-10 w-11 items-center justify-center bg-inverse text-on-inverse transition-colors hover:bg-accent"
              >
                <Search className="size-4" />
              </button>
            </form>

            <AnimatePresence>
              {showSuggestions ? (
                <motion.div
                  initial={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                  transition={ISLAND_TRANSITION}
                  onMouseDown={(event) => event.preventDefault()}
                  className="absolute top-full z-50 mt-2 w-full rounded-2xl border border-line bg-page/98 p-3.5 shadow-2xl backdrop-blur-xl"
                >
                  {!searchQuery.trim() && suggestions.recent.length ? (
                    <div className="mb-3">
                      <p className="px-1 text-label-sm tracking-wide text-subtle uppercase">
                        Recent searches
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {suggestions.recent.map((term) => (
                          <Link
                            key={term}
                            href={`/search?q=${encodeURIComponent(term)}`}
                            className="rounded-full border border-line px-3 py-1 text-label-sm text-muted transition-colors hover:border-accent hover:text-accent"
                          >
                            {term}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {suggestions.products.length ? (
                    <div className="mb-2">
                      <p className="px-1 text-label-sm tracking-wide text-subtle uppercase">
                        Products
                      </p>
                      <ul className="mt-1">
                        {suggestions.products.slice(0, 5).map((product) => (
                          <li key={product._id}>
                            <Link
                              href={`/product/${product.slug}`}
                              className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-body text-ink transition-colors hover:bg-accent-soft"
                            >
                              <span className="truncate">{product.name}</span>
                              <span className="shrink-0 text-body-sm text-subtle">
                                {product.sku}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {suggestions.categories.length ? (
                    <div className="mb-2">
                      <p className="px-1 text-label-sm tracking-wide text-subtle uppercase">
                        Categories
                      </p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {suggestions.categories.slice(0, 5).map((category) => (
                          <Link
                            key={category._id}
                            href={`/shop?category=${encodeURIComponent(category.slug)}`}
                            className="rounded-full border border-line px-3 py-1 text-label-sm text-muted transition-colors hover:border-accent hover:text-accent"
                          >
                            {category.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {suggestions.brands.length ? (
                    <div>
                      <p className="px-1 text-label-sm tracking-wide text-subtle uppercase">
                        Brands
                      </p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {suggestions.brands.slice(0, 5).map((brand) => (
                          <Link
                            key={brand._id}
                            href={`/shop?brandId=${encodeURIComponent(brand._id)}`}
                            className="rounded-full border border-line px-3 py-1 text-label-sm text-muted transition-colors hover:border-accent hover:text-accent"
                          >
                            {brand.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  {!hasSuggestions ? (
                    <p className="px-1 py-2 text-body-sm text-muted">
                      {searchQuery.trim()
                        ? `No matches for “${searchQuery.trim()}”. Press Enter to run a full search.`
                        : "Search by product name, SKU, category or brand."}
                    </p>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* User Utility Actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  aria-expanded={accountOpen}
                  className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-ink transition-colors hover:border-accent"
                >
                  <span className="flex size-6 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">
                    {initials(user.name || user.email)}
                  </span>
                  <span className="hidden max-w-[110px] truncate text-label-sm font-medium lg:inline">
                    {user.name?.split(" ")[0] || "Account"}
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 text-subtle transition-transform duration-200",
                      accountOpen && "rotate-180",
                    )}
                  />
                </button>

                <AnimatePresence>
                  {accountOpen ? (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.97, filter: "blur(4px)" }}
                      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: -6, scale: 0.97, filter: "blur(4px)" }}
                      transition={ISLAND_TRANSITION}
                      className="absolute right-0 top-full z-50 mt-2 w-56 rounded-2xl border border-line bg-page/98 p-2 shadow-2xl backdrop-blur-xl"
                    >
                      <div className="border-b border-line px-3 py-2">
                        <p className="truncate text-label-sm font-semibold text-ink">{user.name}</p>
                        <p className="truncate text-body-sm text-subtle">{user.email}</p>
                      </div>
                      <div className="mt-1 space-y-0.5">
                        <Link
                          href="/account"
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-body-sm text-ink transition-colors hover:bg-accent-soft"
                        >
                          <User className="size-4 text-subtle" />
                          Profile &amp; Account
                        </Link>
                        <Link
                          href="/account/orders"
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-body-sm text-ink transition-colors hover:bg-accent-soft"
                        >
                          <Package className="size-4 text-subtle" />
                          My Orders
                        </Link>
                        {isAdmin ? (
                          <Link
                            href="/admin"
                            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-body-sm font-semibold text-accent transition-colors hover:bg-accent-soft"
                          >
                            <ShieldCheck className="size-4" />
                            Admin Portal
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => void logout()}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-body-sm text-danger transition-colors hover:bg-danger/10"
                        >
                          <LogOut className="size-4" />
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                href="/login"
                aria-label="Sign In"
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-ink transition-colors hover:bg-accent-soft"
              >
                <User className="size-5" />
                <span className="hidden text-label-sm font-medium lg:inline">Sign In</span>
              </Link>
            )}

            <Link
              href="/cart"
              data-cart-target="true"
              aria-label="Shopping Cart"
              className="relative flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-ink transition-colors hover:bg-accent-soft"
            >
              <motion.span
                key={`bag-${cartCount}`}
                initial={{ scaleX: 1.25, scaleY: 0.78 }}
                animate={{ scaleX: 1, scaleY: 1 }}
                transition={{ type: "spring", stiffness: 520, damping: 18 }}
                className="inline-flex"
              >
                <ShoppingBag className="size-5" />
              </motion.span>
              <motion.span
                key={cartCount}
                initial={{ scale: 0.5, y: -4 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 600, damping: 20 }}
                className="flex size-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-on-accent"
              >
                {cartCount}
              </motion.span>
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative hidden rounded-full p-2 text-ink transition-colors hover:bg-accent-soft sm:inline-flex"
            >
              <Heart className="size-5" />
              {wishlistCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-highlight text-[9px] font-bold text-white">
                  {wishlistCount}
                </span>
              ) : null}
            </Link>

            <Link
              href="/contact"
              aria-label="Customer Support"
              className="hidden rounded-full p-2 text-ink transition-colors hover:bg-accent-soft md:inline-flex"
              title="Customer Support"
            >
              <Headphones className="size-5" />
            </Link>

            <span
              className="hidden items-center gap-1 rounded-full px-2 py-1 text-label-sm text-ink/80 lg:inline-flex"
              title={`${site.currency} (${site.currencySymbol})`}
            >
              <Globe className="size-4" />
              <span className="text-[11px] font-semibold">{site.currency}</span>
            </span>

            <IconButton
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="md:hidden"
            >
              <Menu className="size-5" />
            </IconButton>
          </div>
        </Container>
      </div>

      {/* Secondary Dynamic Category Bar with REQ Island Mega-Menu */}
      <div ref={megaRef} className="relative hidden bg-page md:block">
        <Container className="flex h-11 items-center justify-between text-body-sm">
          <div className="flex min-w-0 flex-1 items-center gap-5">
            <button
              type="button"
              onClick={() => setMegaOpen((o) => !o)}
              aria-expanded={megaOpen}
              className="flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-bold tracking-wider text-accent uppercase transition-colors hover:bg-accent-soft hover:text-ink"
            >
              <span>Categories</span>
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-200",
                  megaOpen && "rotate-180",
                )}
              />
            </button>
            <div className="h-4 w-px shrink-0 bg-line" />

            <nav className="flex flex-1 items-center justify-between gap-4 overflow-x-auto pr-4 scrollbar-none">
              {navCategories.map((cat) => {
                const isActive =
                  (cat.slug && activeCategorySlug === cat.slug) ||
                  (cat.id === "new-in" && activeFilter === "new-in") ||
                  (cat.id === "sale" && activeFilter === "sale") ||
                  pathname === cat.href;

                return (
                  <Link
                    key={cat.id || cat.label}
                    href={cat.href}
                    className={cn(
                      "relative flex items-center gap-1 whitespace-nowrap py-1 text-label-sm font-medium transition-colors hover:text-accent",
                      isActive ? "font-semibold text-accent" : "text-ink",
                    )}
                  >
                    <span>{cat.label}</span>
                    {cat.isHot && (
                      <span className="rounded-full bg-danger px-1.5 py-0.2 text-[9px] font-bold text-white uppercase">
                        Hot
                      </span>
                    )}
                    {cat.badge && (
                      <span className="rounded-full bg-highlight px-1.5 py-0.2 text-[9px] font-bold text-white uppercase">
                        {cat.badge}
                      </span>
                    )}
                    {isActive ? (
                      <motion.span
                        layoutId="nav-active-underline"
                        transition={ISLAND_TRANSITION}
                        className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-accent"
                      />
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="ml-4 flex shrink-0 items-center gap-4 text-[12px] text-subtle">
            <Link href="/admin" className="font-semibold text-accent hover:underline">
              Admin Portal
            </Link>
          </div>
        </Container>

        {/* REQ-style Floating Island Mega Menu */}
        <AnimatePresence>
          {megaOpen ? (
            <motion.div
              initial={{ opacity: 0, y: -10, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
              transition={ISLAND_TRANSITION}
              className="absolute inset-x-0 top-full z-50 mx-auto max-w-6xl px-4 pt-2"
            >
              <div className="rounded-3xl border border-line bg-page/98 p-6 shadow-2xl backdrop-blur-xl">
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {(liveCategories.length
                    ? liveCategories.slice(0, 6)
                    : navCategories.slice(0, 6)
                  ).map((cat) => (
                    <div key={cat._id || cat.label} className="space-y-2">
                      <Link
                        href={
                          cat.slug ? `/shop?category=${encodeURIComponent(cat.slug)}` : cat.href
                        }
                        onClick={() => setMegaOpen(false)}
                        className="flex items-center justify-between text-label-md font-semibold text-ink transition-colors hover:text-accent"
                      >
                        <span>{cat.name || cat.label}</span>
                        <Sparkles className="size-3.5 text-accent/70" />
                      </Link>
                      {cat.children?.length ? (
                        <ul className="space-y-1 border-l border-line pl-3">
                          {cat.children.map((sub) => (
                            <li key={sub._id}>
                              <Link
                                href={`/shop?subcategoryId=${encodeURIComponent(sub._id)}`}
                                onClick={() => setMegaOpen(false)}
                                className="block py-0.5 text-body-sm text-muted transition-colors hover:text-accent"
                              >
                                {sub.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-body-sm text-subtle">
                          Explore {cat.name || cat.label} collection
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Mobile Drawer Menu */}
      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" side="right">
        <div className="mb-4">
          <form action="/shop" method="GET" className="relative">
            <input
              type="text"
              name="q"
              placeholder="Search..."
              className="h-10 w-full rounded-md border border-line bg-surface px-4 pr-10 text-body text-ink"
            />
            <button
              type="submit"
              className="absolute top-0 right-0 flex h-10 w-10 items-center justify-center text-subtle"
            >
              <Search className="size-4" />
            </button>
          </form>
        </div>

        <div className="border-b border-line pb-3">
          <p className="text-label-sm font-bold tracking-wider text-subtle uppercase">
            Shop by Category
          </p>
          <nav className="mt-2 flex flex-col space-y-1">
            {navCategories.map((item) => (
              <Link
                key={item.id || item.label}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between py-2 text-body font-medium text-ink hover:text-accent"
              >
                <span>{item.label}</span>
                {item.isHot && (
                  <span className="rounded bg-danger px-1.5 py-0.5 text-[9px] font-bold text-white">
                    HOT
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </div>

        <nav aria-label="Mobile navigation" className="mt-4 flex flex-col">
          {storefrontNavigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="border-b border-line py-3 text-body font-medium text-ink transition-colors hover:text-accent"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={user ? "/account" : "/login"}
            onClick={() => setMenuOpen(false)}
            className="border-b border-line py-3 text-body font-medium text-ink"
          >
            {user ? `Account (${user.name})` : "Sign In"}
          </Link>
          <Link
            href="/admin"
            onClick={() => setMenuOpen(false)}
            className="py-3 text-body font-semibold text-accent"
          >
            Admin Panel
          </Link>
        </nav>

        <div className="mt-8 space-y-1 text-body-sm text-muted">
          <p>{site.email}</p>
          <p>{site.phone}</p>
        </div>
      </Drawer>
    </header>
  );
}
