"use client";

import {
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { Drawer } from "@/components/ui/Drawer";
import { apiGet } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRealtimeSync } from "@/lib/realtime";
import { useShop } from "@/lib/shop";
import { useSiteSettings } from "@/lib/site-settings";
import { cn } from "@/lib/utils/cn";

const FALLBACK_NAV_CATEGORIES = [
  {
    key: "women",
    label: "Women",
    href: "/shop?category=women",
    children: [
      { label: "Dresses", href: "/shop?category=dresses" },
      { label: "Kurtis", href: "/shop?category=kurtis" },
      { label: "Tops", href: "/shop?category=tops" },
      { label: "Sarees", href: "/shop?category=sarees" },
      { label: "Jeans", href: "/shop?category=jeans" },
    ],
  },
  {
    key: "men",
    label: "Men",
    href: "/shop?category=men",
    children: [
      { label: "Shirts", href: "/shop?category=shirts" },
      { label: "T-Shirts", href: "/shop?category=t-shirts" },
      { label: "Jeans", href: "/shop?category=jeans" },
      { label: "Trousers", href: "/shop?category=trousers" },
      { label: "Jackets", href: "/shop?category=jackets" },
    ],
  },
  {
    key: "kids",
    label: "Kids",
    href: "/shop?category=kids",
    children: [
      { label: "Boys", href: "/shop?category=boys" },
      { label: "Girls", href: "/shop?category=girls" },
      { label: "Baby Clothing", href: "/shop?category=baby-clothing" },
    ],
  },
  {
    key: "accessories",
    label: "Accessories",
    href: "/shop?category=accessories",
    children: [
      { label: "Bags", href: "/shop?category=bags" },
      { label: "Belts", href: "/shop?category=belts" },
      { label: "Caps", href: "/shop?category=caps" },
      { label: "Other Accessories", href: "/shop?category=other-accessories" },
    ],
  },
];

function initials(name) {
  return (
    String(name ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "LL"
  );
}

export function Header() {
  const site = useSiteSettings();
  const { user, isAdmin, logout } = useAuth();
  const { cart, wishlist } = useShop();
  const router = useRouter();
  const pathname = usePathname();

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [openDropdown, setOpenDropdown] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const [liveCategories, setLiveCategories] = useState([]);
  const [suggestions, setSuggestions] = useState({
    products: [],
    categories: [],
    brands: [],
  });

  const headerRef = useRef(null);
  const searchInputRef = useRef(null);

  const fetchCategories = useCallback(() => {
    let cancelled = false;
    void apiGet("/categories/tree", { auth: false })
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setLiveCategories(data);
        }
      })
      .catch(() => {
        // Keep static navigation fallback if API is offline.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => fetchCategories(), [fetchCategories]);
  useRealtimeSync(fetchCategories, { intervalMs: 20000 });

  useEffect(() => {
    setOpenDropdown(null);
    setAccountOpen(false);
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setOpenDropdown(null);
        setAccountOpen(false);
        setSearchOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenDropdown(null);
        setAccountOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!searchOpen) return undefined;
    const rafId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen || !searchQuery.trim()) {
      setSuggestions({ products: [], categories: [], brands: [] });
      return undefined;
    }
    const timer = window.setTimeout(() => {
      void apiGet(`/search?q=${encodeURIComponent(searchQuery.trim())}&suggest=true`, {
        auth: false,
      })
        .then((data) => {
          setSuggestions({
            products: data.products ?? [],
            categories: data.categories ?? [],
            brands: data.brands ?? [],
          });
        })
        .catch(() => {
          // Suggestions are optional; form submit remains available.
        });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchOpen, searchQuery]);

  const dropdownCategories = useMemo(() => {
    return FALLBACK_NAV_CATEGORIES.map((fallbackItem) => {
      const matched = liveCategories.find((cat) => cat.slug?.toLowerCase() === fallbackItem.key);
      if (!matched) return fallbackItem;
      const children =
        Array.isArray(matched.children) && matched.children.length > 0
          ? matched.children.map((sub) => ({
              label: sub.name,
              href: `/shop?category=${encodeURIComponent(sub.slug)}`,
            }))
          : fallbackItem.children;
      return {
        key: matched.slug || fallbackItem.key,
        label: matched.name || fallbackItem.label,
        href: `/shop?category=${encodeURIComponent(matched.slug || fallbackItem.key)}`,
        children,
      };
    });
  }, [liveCategories]);

  const cartCount = useMemo(
    () => (cart?.items ?? []).reduce((sum, item) => sum + (Number(item.quantity) || 1), 0),
    [cart?.items],
  );
  const wishlistCount = wishlist?.length ?? 0;

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    router.push(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
  };

  return (
    <header
      ref={headerRef}
      className={cn(
        "sticky top-0 z-40 border-b border-line backdrop-blur-md transition-[background-color,box-shadow] duration-300",
        scrolled
          ? "bg-page/88 shadow-[0_10px_28px_-14px_rgb(35_31_28/0.18)]"
          : "bg-page/98",
      )}
    >
      <Container className="relative flex h-18 items-center justify-between gap-2 px-4 md:px-5 lg:gap-4 lg:px-8">
        {/* Left: Brand Logo */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-1.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:gap-2"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent text-label-sm font-bold text-on-accent shadow-xs transition-transform duration-200 group-hover:scale-105 lg:size-9 lg:text-label-md">
            {site.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={site.logo}
                alt={`${site.name} logo`}
                className="size-8 rounded-lg object-cover lg:size-9"
              />
            ) : (
              initials(site.name)
            )}
          </span>
          <span className="font-display text-base font-semibold tracking-tight whitespace-nowrap text-ink sm:text-lg lg:text-xl">
            {site.name}
          </span>
        </Link>

        {/* Center: Primary Navigation (>=768px) */}
        <nav
          aria-label="Primary navigation"
          className={cn(
            "hidden min-w-0 items-center md:flex md:gap-2 lg:gap-4 xl:gap-6",
            searchOpen && "lg:opacity-20 lg:pointer-events-none",
          )}
        >
          {dropdownCategories.map((cat) => {
            const isOpen = openDropdown === cat.key;
            return (
              <div
                key={cat.key}
                className="relative"
                onMouseEnter={() => setOpenDropdown(cat.key)}
                onMouseLeave={() => setOpenDropdown((curr) => (curr === cat.key ? null : curr))}
              >
                <div className="flex items-center">
                  <Link
                    href={cat.href}
                    className="group relative whitespace-nowrap py-2 text-[12px] font-medium text-ink transition-colors hover:text-accent lg:text-label-md"
                  >
                    <span>{cat.label}</span>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-0 bottom-1 left-0 h-[1.5px] origin-left scale-x-0 bg-accent transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100"
                    />
                  </Link>
                  <button
                    type="button"
                    aria-label={`${cat.label} subcategories`}
                    aria-expanded={isOpen}
                    onClick={() => setOpenDropdown(isOpen ? null : cat.key)}
                    className="inline-flex h-5 w-4 items-center justify-center rounded-full text-muted transition-colors hover:text-ink lg:ml-0.5 lg:size-5"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "size-3 transition-transform duration-200 lg:size-3.5",
                        isOpen && "rotate-180",
                      )}
                    />
                  </button>
                </div>

                {isOpen ? (
                  <div className="absolute top-full left-0 z-50 w-48 pt-1">
                    <div className="rounded-xl border border-line bg-surface p-2 shadow-float">
                      <Link
                        href={cat.href}
                        onClick={() => setOpenDropdown(null)}
                        className="block rounded-lg px-3 py-1.5 text-label-sm font-semibold text-ink transition-colors hover:bg-accent-soft hover:text-accent"
                      >
                        All {cat.label}
                      </Link>
                      <div className="my-1 border-t border-line" />
                      {cat.children.map((sub) => (
                        <Link
                          key={sub.href + sub.label}
                          href={sub.href}
                          onClick={() => setOpenDropdown(null)}
                          className="block rounded-lg px-3 py-1.5 text-body-sm text-muted transition-colors hover:bg-accent-soft hover:text-ink"
                        >
                          {sub.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}

          <Link
            href="/shop?sort=latest"
            className="group relative inline-flex items-center gap-1 whitespace-nowrap py-2 text-[12px] font-medium text-ink transition-colors hover:text-accent lg:gap-1.5 lg:text-label-md"
          >
            <span>New In</span>
            <span className="rounded-full border border-accent/25 bg-accent-soft px-1.5 py-0.5 text-[8px] font-bold tracking-wider text-accent uppercase lg:text-[9px]">
              NEW
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-1 left-0 h-[1.5px] origin-left scale-x-0 bg-ink transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100"
            />
          </Link>

          <Link
            href="/shop?discounted=true"
            className="inline-flex items-center whitespace-nowrap rounded-full bg-highlight-surface px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-charcoal transition-opacity hover:opacity-90 lg:px-3 lg:py-1 lg:text-label-sm"
          >
            Sale
          </Link>
        </nav>

        {/* Right: Search + Account + Wishlist + Cart + Mobile Menu */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1 lg:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label={searchOpen ? "Close search" : "Open search"}
            aria-expanded={searchOpen}
            className="inline-flex size-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-accent-soft lg:size-9"
          >
            <Search aria-hidden="true" className="size-4.5 lg:size-5" />
          </button>

          {/* Sign In / Account (Desktop >=768px) */}
          <div className="hidden md:block">
            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  aria-expanded={accountOpen}
                  aria-label="Account menu"
                  className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1 text-ink transition-colors hover:border-accent lg:px-2.5"
                >
                  <span className="flex size-6 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">
                    {initials(user.name || user.email)}
                  </span>
                  <span className="hidden max-w-[96px] truncate text-label-sm font-medium xl:inline">
                    {user.name?.split(" ")[0] || "Account"}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={cn(
                      "size-3.5 text-muted transition-transform duration-200",
                      accountOpen && "rotate-180",
                    )}
                  />
                </button>

                {accountOpen ? (
                  <div className="absolute top-full right-0 z-50 mt-2 w-56 rounded-2xl border border-line bg-surface p-2 shadow-float">
                    <div className="border-b border-line px-3 py-2">
                      <p className="truncate text-label-sm font-semibold text-ink">{user.name}</p>
                      <p className="truncate text-body-sm text-subtle">{user.email}</p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/account"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-body-sm text-ink transition-colors hover:bg-accent-soft"
                      >
                        <User aria-hidden="true" className="size-4 text-subtle" />
                        Profile &amp; Account
                      </Link>
                      <Link
                        href="/account/orders"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-body-sm text-ink transition-colors hover:bg-accent-soft"
                      >
                        <Package aria-hidden="true" className="size-4 text-subtle" />
                        My Orders
                      </Link>
                      {isAdmin ? (
                        <Link
                          href="/admin/dashboard"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-body-sm font-semibold text-accent transition-colors hover:bg-accent-soft"
                        >
                          <ShieldCheck aria-hidden="true" className="size-4" />
                          Admin Dashboard
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          void logout().then(() => router.replace("/"));
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-body-sm text-danger transition-colors hover:bg-danger/10"
                      >
                        <LogOut aria-hidden="true" className="size-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <Link
                href="/login"
                aria-label="Sign In"
                className="inline-flex size-8 items-center justify-center gap-1.5 rounded-full text-ink transition-colors hover:bg-accent-soft lg:size-9 xl:w-auto xl:px-2.5 xl:py-2"
              >
                <User aria-hidden="true" className="size-4.5 lg:size-5" />
                <span className="hidden text-label-sm font-medium xl:inline">Sign In</span>
              </Link>
            )}
          </div>

          {/* Wishlist (Desktop >=768px) */}
          <Link
            href="/wishlist"
            aria-label={wishlistCount > 0 ? `Wishlist (${wishlistCount} items)` : "Wishlist"}
            className="relative hidden size-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-accent-soft md:inline-flex lg:size-9"
          >
            <Heart aria-hidden="true" className="size-4.5 lg:size-5" />
            {wishlistCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-highlight text-[10px] font-bold text-on-accent">
                {wishlistCount}
              </span>
            ) : null}
          </Link>

          {/* Cart (Always visible, badge hidden when 0) */}
          <Link
            href="/cart"
            data-cart-target="true"
            aria-label={cartCount > 0 ? `Shopping Cart (${cartCount} items)` : "Shopping Cart"}
            className="relative inline-flex size-8 items-center justify-center rounded-full text-ink transition-colors hover:bg-accent-soft lg:size-9"
          >
            <ShoppingBag aria-hidden="true" className="size-4.5 lg:size-5" />
            {cartCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 flex size-4.5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-on-accent">
                {cartCount}
              </span>
            ) : null}
          </Link>

          {/* Mobile Menu Trigger (<768px) */}
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="inline-flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-accent-soft md:hidden"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
        </div>

        {/* Expandable Search Bar Overlay */}
        {searchOpen ? (
          <div className="absolute inset-0 z-50 flex items-center bg-page px-3 sm:px-6 lg:px-10">
            <div className="relative w-full">
              <form
                onSubmit={handleSearchSubmit}
                role="search"
                className="flex h-11 w-full items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 shadow-sm transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/10 sm:h-12 sm:gap-2 sm:px-4"
              >
                <Search aria-hidden="true" className="size-4 shrink-0 text-subtle" />
                <input
                  ref={searchInputRef}
                  type="search"
                  name="q"
                  autoComplete="off"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search pieces, denim, coats..."
                  aria-label="Search products"
                  className="h-full min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-subtle focus:outline-none sm:text-body"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-full bg-inverse px-2.5 py-1 text-xs font-medium text-on-inverse transition-colors hover:bg-accent sm:px-3.5 sm:py-1.5 sm:text-label-sm"
                >
                  Search
                </button>
                <button
                  type="button"
                  aria-label="Close search"
                  onClick={() => setSearchOpen(false)}
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-accent-soft hover:text-ink"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </form>

              {searchQuery.trim() &&
              (suggestions.products.length > 0 || suggestions.categories.length > 0) ? (
                <div className="absolute top-full right-0 left-0 z-50 mt-2 rounded-2xl border border-line bg-surface p-3 shadow-float">
                  {suggestions.products.length > 0 ? (
                    <ul className="space-y-0.5">
                      {suggestions.products.slice(0, 5).map((product) => (
                        <li key={product._id}>
                          <Link
                            href={`/product/${product.slug}`}
                            onClick={() => setSearchOpen(false)}
                            className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-body text-ink transition-colors hover:bg-accent-soft"
                          >
                            <span className="truncate">{product.name}</span>
                            <span className="shrink-0 text-body-sm text-subtle">{product.sku}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </Container>

      {/* Mobile Navigation Drawer (<768px) */}
      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" side="right">
        <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-line">
          {dropdownCategories.map((cat) => {
            const expanded = mobileExpanded === cat.key;
            return (
              <div key={cat.key} className="py-1">
                <div className="flex items-center justify-between">
                  <Link
                    href={cat.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 py-2.5 text-label-md font-medium text-ink hover:text-accent"
                  >
                    {cat.label}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Toggle ${cat.label} subcategories`}
                    aria-expanded={expanded}
                    onClick={() => setMobileExpanded(expanded ? null : cat.key)}
                    className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-accent-soft hover:text-ink"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        "size-4 transition-transform duration-200",
                        expanded && "rotate-180",
                      )}
                    />
                  </button>
                </div>
                {expanded ? (
                  <div className="mb-2 ml-3 flex flex-col space-y-1 border-l border-line pl-3">
                    {cat.children.map((sub) => (
                      <Link
                        key={sub.href + sub.label}
                        href={sub.href}
                        onClick={() => setMenuOpen(false)}
                        className="py-1.5 text-body text-muted hover:text-accent"
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}

          <Link
            href="/shop?sort=latest"
            onClick={() => setMenuOpen(false)}
            className="flex items-center justify-between py-3 text-label-md font-medium text-ink hover:text-accent"
          >
            <span>New In</span>
            <span className="rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[10px] font-bold tracking-wider text-accent uppercase">
              NEW
            </span>
          </Link>

          <Link
            href="/shop?discounted=true"
            onClick={() => setMenuOpen(false)}
            className="flex items-center justify-between py-3 text-label-md font-medium text-ink hover:text-accent"
          >
            <span>Sale</span>
            <span className="rounded-full bg-danger px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-on-accent uppercase">
              Sale
            </span>
          </Link>

          <Link
            href="/wishlist"
            onClick={() => setMenuOpen(false)}
            className="flex items-center justify-between py-3 text-label-md font-medium text-ink hover:text-accent"
          >
            <span>Wishlist</span>
            {wishlistCount > 0 ? (
              <span className="rounded-full bg-highlight-soft px-2 py-0.5 text-body-sm font-semibold text-highlight">
                {wishlistCount}
              </span>
            ) : null}
          </Link>

          <Link
            href={user ? (isAdmin ? "/admin/dashboard" : "/account") : "/login"}
            onClick={() => setMenuOpen(false)}
            className="py-3 text-label-md font-medium text-ink hover:text-accent"
          >
            {user ? (isAdmin ? "Admin Dashboard" : `Account (${user.name})`) : "Sign In"}
          </Link>
        </nav>
      </Drawer>
    </header>
  );
}
