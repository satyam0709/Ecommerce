"use client";
import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TrendingProducts } from "@/components/home/TrendingProducts";
import { ProductGrid } from "@/components/product/ProductGrid";
import { Container } from "@/components/ui/Container";
import { apiGet } from "@/lib/api";
import { useRealtimeSync } from "@/lib/realtime";
import { CraftingProcess } from "@/sections/home/CraftingProcess";
import { CustomerReviews } from "@/sections/home/CustomerReviews";
import { EditorialSplit } from "@/sections/home/EditorialSplit";
import { FeaturedCategories } from "@/sections/home/FeaturedCategories";
import { Hero } from "@/sections/home/Hero";
import { NewArrivals } from "@/sections/home/NewArrivals";
import { Newsletter } from "@/sections/home/Newsletter";
import { ValuesStrip } from "@/sections/home/ValuesStrip";

const reveal = {
  hidden: { opacity: 0, y: 20, filter: "blur(4px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { type: "spring", duration: 0.6, bounce: 0 },
  },
};

function SectionHeading({ eyebrow, title, href, linkLabel }) {
  return (
    <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div>
        <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">{eyebrow}</p>
        <h2 className="mt-2 text-h2 font-medium tracking-tight">{title}</h2>
      </div>
      {href ? (
        <Link
          href={href}
          className="group flex items-center gap-1.5 text-label-md font-medium text-accent hover:text-ink"
        >
          {linkLabel}
          <ArrowRight
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-1"
          />
        </Link>
      ) : null}
    </div>
  );
}

export default function HomePage() {
  const [home, setHome] = useState({});
  const [loaded, setLoaded] = useState(false);

  const fetchHome = useCallback(() => {
    let cancelled = false;
    void apiGet("/home")
      .then((data) => {
        if (!cancelled) setHome(data);
      })
      .catch(() => {
        // Static fallbacks still render when the API is unavailable.
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => fetchHome(), [fetchHome]);
  useRealtimeSync(fetchHome, { intervalMs: 15000 });

  const sections = home.sections ?? {};
  const visible = (key) => sections[key] !== false;
  const liveCategories = home.categoryTree?.length ? home.categoryTree : (home.categories ?? []);

  const { hasSale, maxDiscountPercent } = useMemo(() => {
    const offers = home.offers ?? [];
    if (!loaded) {
      return { hasSale: true, maxDiscountPercent: 30 };
    }
    const maxPct = offers.reduce((max, item) => {
      const regular = Number(item.regularPrice ?? 0);
      const discounted = Number(item.discountedPrice ?? 0);
      if (regular > 0 && discounted > 0 && discounted < regular) {
        const pct = Math.round(((regular - discounted) / regular) * 100);
        return Math.max(max, pct);
      }
      return max;
    }, 0);
    return {
      hasSale: offers.length > 0 && maxPct > 0,
      maxDiscountPercent: maxPct > 0 ? maxPct : 30,
    };
  }, [home.offers, loaded]);

  const trendingProducts = useMemo(() => {
    const merged = [
      ...(home.trending ?? []),
      ...(home.bestSellers ?? []),
      ...(home.newArrivals ?? []),
    ];
    const seen = new Set();
    const withImages = [];
    const withoutImages = [];
    for (const product of merged) {
      if (!product?._id || seen.has(product._id)) continue;
      seen.add(product._id);
      if (product.images?.[0]) {
        withImages.push(product);
      } else {
        withoutImages.push(product);
      }
    }
    return [...withImages, ...withoutImages].slice(0, 8);
  }, [home.trending, home.bestSellers, home.newArrivals]);

  return (
    <>
      {visible("showBanners") ? (
        <Hero
          hasSale={hasSale}
          maxDiscountPercent={maxDiscountPercent}
          storyProducts={home.storyProducts}
        />
      ) : null}

      <TrendingProducts products={trendingProducts} loading={!loaded} />

      <ValuesStrip />
      <FeaturedCategories categories={liveCategories} />

      {home.categories?.length ? (
        <section className="border-b border-line bg-surface py-12">
          <Container>
            <div className="flex flex-wrap items-center gap-3">
              <p className="mr-2 text-label-md font-medium text-ink">Shop by category</p>
              {home.categories.map((category) => (
                <Link
                  key={category._id}
                  href={`/shop?category=${encodeURIComponent(category.slug)}`}
                  className="rounded-full border border-line px-4 py-2 text-label-sm text-muted transition-all duration-200 hover:-translate-y-0.5 hover:border-accent hover:text-accent"
                >
                  {category.name}
                  {typeof category.productCount === "number" ? (
                    <span className="ml-1.5 text-subtle">({category.productCount})</span>
                  ) : null}
                </Link>
              ))}
            </div>
          </Container>
        </section>
      ) : null}

      {visible("showNewArrivals") ? <NewArrivals products={home.newArrivals} /> : null}

      {visible("showFeatured") && loaded && home.featured?.length ? (
        <motion.section
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          className="border-b border-line bg-surface py-16 lg:py-24"
        >
          <Container>
            <SectionHeading
              eyebrow="Handpicked for you"
              title="Featured Pieces"
              href="/shop?isFeatured=true"
              linkLabel="Shop all featured"
            />
            <div className="mt-10">
              <ProductGrid products={home.featured} emptyAction={false} />
            </div>
          </Container>
        </motion.section>
      ) : null}

      {visible("showOffers") && loaded && home.offers?.length ? (
        <motion.section
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          className="border-b border-line bg-page py-16 lg:py-24"
        >
          <Container>
            <SectionHeading
              eyebrow="Limited time"
              title={sections.offerTitle || "Season offers"}
              href="/shop?discounted=true"
              linkLabel="Shop all offers"
            />
            <p className="mt-2 max-w-2xl text-body text-muted">
              {sections.offerDescription || "Selected pieces, reduced for a limited time."}
            </p>
            <div className="mt-10">
              <ProductGrid products={home.offers} emptyAction={false} />
            </div>
          </Container>
        </motion.section>
      ) : null}

      <EditorialSplit />

      {visible("showBestSellers") &&
      loaded &&
      (home.bestSellers?.length || home.trending?.length) ? (
        <motion.section
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          className="border-b border-line bg-page py-16 lg:py-24"
        >
          <Container>
            <SectionHeading
              eyebrow="Most loved"
              title="Best Sellers"
              href="/shop?sort=popular"
              linkLabel="See what's popular"
            />
            <div className="mt-10">
              <ProductGrid
                products={home.bestSellers?.length ? home.bestSellers : (home.trending ?? [])}
                emptyAction={false}
              />
            </div>
          </Container>
        </motion.section>
      ) : null}

      {visible("showBrands") && home.brands?.length ? (
        <motion.section
          variants={reveal}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.1 }}
          className="border-b border-line bg-surface py-16 lg:py-20"
        >
          <Container>
            <SectionHeading
              eyebrow="Labels we carry"
              title="Our Brands"
              href="/shop"
              linkLabel="Browse the shop"
            />
            <div className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
              {home.brands.map((brand) => (
                <Link
                  key={brand._id}
                  href={`/shop?brandId=${encodeURIComponent(brand._id)}`}
                  className="group relative flex min-h-28 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border border-line/90 bg-gradient-to-b from-surface to-page/70 px-4 py-5 text-center shadow-[0_2px_10px_-4px_rgb(36_36_32/0.06)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-accent/40 hover:shadow-[0_18px_36px_-20px_rgb(36_36_32/0.25)]"
                >
                  <span className="flex size-9 items-center justify-center rounded-xl border border-accent/15 bg-accent-soft/80 text-label-sm font-bold tracking-wider text-accent uppercase transition-colors duration-300 group-hover:bg-accent group-hover:text-on-accent">
                    {String(brand.name ?? "LL")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <span className="text-label-md font-semibold text-ink transition-colors group-hover:text-accent">
                    {brand.name}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-subtle transition-colors group-hover:text-ink">
                    <span>Explore label</span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-3 transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </Container>
        </motion.section>
      ) : null}

      {visible("showProcess") ? <CraftingProcess /> : null}

      {visible("showReviews") ? (
        <CustomerReviews
          initialReviews={home.reviews}
          reviewStats={home.reviewStats}
          products={[
            ...(home.featured ?? []),
            ...(home.newArrivals ?? []),
            ...(home.bestSellers ?? []),
          ]}
        />
      ) : null}

      <Newsletter />
    </>
  );
}
