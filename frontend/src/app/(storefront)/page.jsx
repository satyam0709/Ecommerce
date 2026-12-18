"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TrendingProducts } from "@/components/home/TrendingProducts";
import { apiGet } from "@/lib/api";
import { useRealtimeSync, useSocketEvent } from "@/lib/realtime";
import { CharacterScrollSequence } from "@/sections/home/CharacterScrollSequence";
import { CustomerReviews } from "@/sections/home/CustomerReviews";
import { FeaturedCategories } from "@/sections/home/FeaturedCategories";
import { HangerScrollRail } from "@/sections/home/HangerScrollRail";
import { Hero } from "@/sections/home/Hero";
import { HoodieColorShowcase } from "@/sections/home/HoodieColorShowcase";
import { JacketScrollShowcase } from "@/sections/home/JacketScrollShowcase";
import { OutfitShowcase } from "@/sections/home/OutfitShowcase";
import { LookbookGrid } from "@/sections/home/LookbookGrid";
import { NewArrivals } from "@/sections/home/NewArrivals";
import { Newsletter } from "@/sections/home/Newsletter";
import { OfferBanner } from "@/sections/home/OfferBanner";
import { StorePromises } from "@/sections/home/StorePromises";
import { ValuesStrip } from "@/sections/home/ValuesStrip";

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
  useSocketEvent("home:updated", fetchHome);

  const sections = home.sections ?? {};
  const visible = (key) => sections[key] !== false;
  const liveCategories =
    sections.featuredCategoryIds?.length > 0 && home.categories?.length > 0
      ? home.categories
      : home.categoryTree?.length
        ? home.categoryTree
        : (home.categories ?? []);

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

  const featuredProductIds = home.sections?.featuredProductIds;
  const trendingProducts = useMemo(() => {
    const hasFeaturedSelection = (featuredProductIds?.length ?? 0) > 0;
    const merged = hasFeaturedSelection
      ? [
          ...(home.featured ?? []),
          ...(home.trending ?? []),
          ...(home.bestSellers ?? []),
          ...(home.newArrivals ?? []),
        ]
      : [...(home.trending ?? []), ...(home.bestSellers ?? []), ...(home.newArrivals ?? [])];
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
  }, [featuredProductIds, home.featured, home.trending, home.bestSellers, home.newArrivals]);

  return (
    <>
      {visible("showBanners") ? (
        <>
          <Hero
            hasSale={hasSale}
            maxDiscountPercent={maxDiscountPercent}
            storyProducts={home.storyProducts}
          />
          <CharacterScrollSequence />
          <OutfitShowcase />
          <JacketScrollShowcase />
          <HangerScrollRail />
          <HoodieColorShowcase products={trendingProducts} />
        </>
      ) : null}

      <FeaturedCategories categories={liveCategories} />

      {visible("showBestSellers") || visible("showFeatured") ? (
        <TrendingProducts products={trendingProducts} loading={!loaded} />
      ) : null}

      {visible("showOffers") ? (
        <OfferBanner title={sections.offerTitle} description={sections.offerDescription} />
      ) : null}

      {visible("showNewArrivals") ? <NewArrivals products={home.newArrivals} /> : null}

      <ValuesStrip />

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

      <LookbookGrid />

      <StorePromises />

      <Newsletter />
    </>
  );
}
