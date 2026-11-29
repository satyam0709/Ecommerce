"use client";
import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Container } from "@/components/ui/Container";
import { footerNavigation } from "@/constants/navigation";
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
  const [categories, setCategories] = useState([]);
  const [pages, setPages] = useState([]);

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
    {
      title: "Help & Account",
      items: [
        { label: "My Account", href: "/account" },
        { label: "Track Orders", href: "/account/orders" },
        { label: "Wishlist", href: "/wishlist" },
        { label: "Shopping Cart", href: "/cart" },
      ],
    },
  ];

  return (
    <footer className="overflow-hidden bg-inverse text-on-inverse">
      <Container className="py-16 lg:py-20">
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          className="grid gap-12 lg:grid-cols-[1.4fr_2fr]"
        >
          <motion.div variants={riseItem} className="max-w-sm space-y-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-md bg-on-inverse text-label-md text-inverse">
                {initials(site.name)}
              </span>
              <span className="text-label-lg tracking-[-0.02em]">{site.name}</span>
            </Link>
            <p className="text-body text-on-inverse/70">{site.description}</p>
            <div className="space-y-1 text-body text-on-inverse/70">
              <p>{site.email}</p>
              <p>{site.phone}</p>
              <p>{site.address}</p>
            </div>
            {social.length ? (
              <div className="flex flex-wrap gap-3 text-body-sm">
                {social.map(([network, url]) => (
                  <a
                    key={network}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 capitalize text-on-inverse/70 underline underline-offset-4 transition-colors hover:text-on-inverse"
                  >
                    {network}
                    <ArrowUpRight className="size-3.5" />
                  </a>
                ))}
              </div>
            ) : null}
          </motion.div>

          <div className="grid gap-8 sm:grid-cols-3">
            {columns.map((column) => (
              <motion.div key={column.title} variants={riseItem} className="space-y-4">
                <h2 className="text-label-sm tracking-[0.14em] text-on-inverse/50 uppercase">
                  {column.title}
                </h2>
                <ul className="space-y-2.5">
                  {column.items.map((item) => (
                    <li key={`${column.title}-${item.href}-${item.label}`}>
                      <Link
                        href={item.href}
                        className="group inline-flex items-center gap-1 text-body text-on-inverse/75 transition-colors hover:text-on-inverse"
                      >
                        <span>{item.label}</span>
                        <ArrowUpRight className="size-3 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <div className="mt-14 flex flex-col gap-3 border-t border-on-inverse/15 pt-6 text-body-sm text-on-inverse/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {site.name}. All rights reserved.
          </p>
          <p>{site.tagline || "Designed for a slower wardrobe."}</p>
        </div>

        {/* Giant watermark brand text inspired by REQ/footer.txt */}
        <motion.div
          variants={giantTextVariant}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          aria-hidden="true"
          className="mt-10 select-none text-center text-[clamp(3.2rem,11vw,8.5rem)] leading-none font-bold tracking-tighter text-on-inverse/6 uppercase"
        >
          {site.name}
        </motion.div>
      </Container>
    </footer>
  );
}
