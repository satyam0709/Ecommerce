"use client";
import { ArrowUpRight, CreditCard, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { footerNavigation } from "@/constants/navigation";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { apiGet } from "@/lib/api";
import { useRealtimeSync } from "@/lib/realtime";
import { useSiteSettings } from "@/lib/site-settings";

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.04 },
  },
};

const riseItem = {
  hidden: { opacity: 0, y: 18, filter: "blur(4px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", duration: 0.55, bounce: 0 },
  },
};

const giantTextVariant = {
  hidden: { opacity: 0, y: 24, filter: "blur(8px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", duration: 0.8, bounce: 0 },
  },
};

function initials(name) {
  return String(name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function SiteFooter() {
  const site = useSiteSettings();
  const reducedMotion = usePrefersReducedMotion();
  const fabricWordmarkRef = useRef(null);
  const [categories, setCategories] = useState([]);
  const [pages, setPages] = useState([]);

  const handleFooterPointerMove = (event) => {
    if (reducedMotion || !fabricWordmarkRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    fabricWordmarkRef.current.style.backgroundPosition = `calc(50% + ${(nx * 24).toFixed(1)}px) calc(50% + ${(ny * 16).toFixed(1)}px)`;
  };

  const handleFooterPointerLeave = () => {
    if (!fabricWordmarkRef.current) return;
    fabricWordmarkRef.current.style.backgroundPosition = "50% 50%";
  };

  const fetchFooterData = useCallback(() => {
    let cancelled = false;
    void Promise.all([
      apiGet("/categories?isActive=true", { auth: false }).catch(() => null),
      apiGet("/pages?isActive=true", { auth: false }).catch(() => null),
    ]).then(([catsData, pagesData]) => {
      if (cancelled) return;
      if (Array.isArray(catsData)) setCategories(catsData);
      else if (Array.isArray(catsData?.items)) setCategories(catsData.items);
      if (Array.isArray(pagesData)) setPages(pagesData);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => fetchFooterData(), [fetchFooterData]);
  useRealtimeSync(fetchFooterData, { intervalMs: 30000 });

  const social = Object.entries(site.social ?? {}).filter(([, url]) => Boolean(url));

  const socialLinks = social.length
    ? social.map(([network, url]) => ({ label: network, href: url, external: true }))
    : [
        { label: "Instagram", href: "https://instagram.com", external: true },
        { label: "Facebook", href: "https://facebook.com", external: true },
        { label: "Pinterest", href: "https://pinterest.com", external: true },
        { label: "YouTube", href: "https://youtube.com", external: true },
      ];

  const columns = [
    {
      title: "Shop",
      items: [
        { label: "All products", href: "/shop" },
        { label: "New arrivals", href: "/shop?sort=latest" },
        ...categories.slice(0, 4).map((c) => ({
          label: c.name,
          href: `/shop?category=${encodeURIComponent(c.slug)}`,
        })),
      ],
    },
    {
      title: "Help",
      items: [
        { label: "My Account", href: "/account" },
        { label: "Track Orders", href: "/account/orders" },
        { label: "Wishlist", href: "/wishlist" },
        { label: "Shopping Cart", href: "/cart" },
      ],
    },
    {
      title: "Company",
      items: [
        { label: "Contact", href: "/contact" },
        ...pages.slice(0, 4).map((p) => ({
          label: p.title,
          href: `/pages/${encodeURIComponent(p.slug)}`,
        })),
        ...(pages.length === 0
          ? footerNavigation[1].items.filter((item) => item.href !== "/contact").slice(0, 2)
          : []),
      ],
    },
  ];

  return (
    <footer
      onPointerMove={handleFooterPointerMove}
      onPointerLeave={handleFooterPointerLeave}
      className="overflow-hidden bg-inverse text-on-inverse"
    >
      <Container className="py-16 lg:py-20">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="grid gap-12 lg:grid-cols-[1.2fr_2fr]"
        >
          <motion.div variants={riseItem} className="max-w-sm space-y-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-md bg-accent text-label-md font-bold text-on-accent">
                {initials(site.name)}
              </span>
              <span className="text-label-lg font-semibold tracking-[-0.02em]">{site.name}</span>
            </Link>
            <p className="text-body text-on-inverse/75">{site.description}</p>
            <div className="space-y-1 text-body text-on-inverse/75">
              <p>{site.email}</p>
              <p>{site.phone}</p>
              <p>{site.address}</p>
            </div>
          </motion.div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {columns.map((column) => (
              <motion.div key={column.title} variants={riseItem} className="space-y-4">
                <h2 className="text-label-sm font-semibold tracking-[0.14em] text-on-inverse/60 uppercase">
                  {column.title}
                </h2>
                <ul className="space-y-2.5">
                  {column.items.map((item) => (
                    <li key={`${column.title}-${item.href}-${item.label}`}>
                      <Link
                        href={item.href}
                        className="group inline-flex items-center gap-1 text-body text-on-inverse/80 transition-colors hover:text-accent"
                      >
                        <span>{item.label}</span>
                        <ArrowUpRight className="size-3 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}

            <motion.div variants={riseItem} className="space-y-4">
              <h2 className="text-label-sm font-semibold tracking-[0.14em] text-on-inverse/60 uppercase">
                Social
              </h2>
              <ul className="space-y-2.5">
                {socialLinks.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      className="group inline-flex items-center gap-1 capitalize text-body text-on-inverse/80 transition-colors hover:text-accent"
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight className="size-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </a>
                  </li>
                ))}
              </ul>
            </motion.div>
          </div>
        </motion.div>

        <div className="mt-14 flex flex-col gap-4 border-t border-on-inverse/15 pt-6 text-body-sm text-on-inverse/70 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p>
              © {new Date().getFullYear()} {site.name}. All rights reserved.
            </p>
            <p className="text-on-inverse/60">
              {site.tagline || "Designed for a slower wardrobe."}
            </p>
          </div>

          <div
            aria-label="Accepted payment methods"
            className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wider text-on-inverse/85 uppercase"
          >
            <span className="inline-flex items-center gap-1 text-on-inverse/65">
              <ShieldCheck aria-hidden="true" className="size-3.5 text-accent" />
              <CreditCard aria-hidden="true" className="size-3.5" />
            </span>
            {["UPI", "Visa", "Mastercard", "RuPay", "COD"].map((method) => (
              <span
                key={method}
                className="rounded-md border border-on-inverse/20 bg-on-inverse/8 px-2 py-0.5"
              >
                {method}
              </span>
            ))}
          </div>
        </div>

        {/* Giant fabric-filled brand wordmark */}
        <motion.div
          ref={fabricWordmarkRef}
          variants={giantTextVariant}
          initial={reducedMotion ? false : "hidden"}
          whileInView={reducedMotion ? undefined : "visible"}
          viewport={{ once: true, amount: 0.2 }}
          aria-hidden="true"
          style={{
            backgroundImage:
              'url("/images/products/men/1024x904-Men-OxfordShirt-Indigo-251020_800x720.webp")',
            backgroundSize: "125%",
            backgroundPosition: "50% 50%",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
          className="mt-10 select-none text-center text-[clamp(3.2rem,12.5vw,11rem)] leading-[0.92] font-extrabold tracking-tight uppercase transition-[background-position] duration-300 ease-out"
        >
          {site.name || "Loom & Line"}
        </motion.div>
      </Container>
    </footer>
  );
}
