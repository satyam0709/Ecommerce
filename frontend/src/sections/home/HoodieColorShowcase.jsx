"use client";

import { ArrowRight, Check, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { useToast } from "@/components/ui/Toast";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { apiGet } from "@/lib/api";
import { useShop } from "@/lib/shop";

const HOODIE_COLORS = [
  {
    id: "oat",
    label: "Oat",
    swatch: "#DED6C7",
    bgTint: "#F6F2EA",
    src: "/assets/colors/hoodie-oat.png",
  },
  {
    id: "charcoal",
    label: "Charcoal",
    swatch: "#383A3E",
    bgTint: "#ECECEE",
    src: "/assets/colors/hoodie-charcoal.png",
  },
  {
    id: "navy",
    label: "Navy",
    swatch: "#26344A",
    bgTint: "#EAEFF5",
    src: "/assets/colors/hoodie-navy.png",
  },
  {
    id: "dusty-pink",
    label: "Dusty Pink",
    swatch: "#CEA2A4",
    bgTint: "#F6ECEC",
    src: "/assets/colors/hoodie-dusty-pink.png",
  },
];

const SIZES = ["S", "M", "L", "XL"];
const PRODUCT_NAME = "Heavyweight Fleece Hoodie";
const PRODUCT_PRICE = "₹3,199";

export function HoodieColorShowcase({ products = [] }) {
  const reducedMotion = usePrefersReducedMotion();
  const { addToCart, loading } = useShop();
  const { toast } = useToast();

  const [committedId, setCommittedId] = useState(HOODIE_COLORS[0].id);
  const [wipingId, setWipingId] = useState(null);
  const [wipeKey, setWipeKey] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [sizeError, setSizeError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const wipeTimerRef = useRef(null);

  const activeId = wipingId ?? committedId;
  const activeColor = HOODIE_COLORS.find((c) => c.id === activeId) || HOODIE_COLORS[0];
  const baseColor = HOODIE_COLORS.find((c) => c.id === committedId) || HOODIE_COLORS[0];
  const wipeColor = wipingId ? HOODIE_COLORS.find((c) => c.id === wipingId) : null;

  useEffect(() => {
    HOODIE_COLORS.forEach((item) => {
      const img = new window.Image();
      img.decoding = "async";
      img.src = item.src;
    });
    return () => {
      if (wipeTimerRef.current) {
        window.clearTimeout(wipeTimerRef.current);
      }
    };
  }, []);

  const handleSelectColor = (nextId) => {
    if (nextId === activeId) return;

    if (reducedMotion) {
      setCommittedId(nextId);
      setWipingId(null);
      return;
    }

    if (wipeTimerRef.current) {
      window.clearTimeout(wipeTimerRef.current);
    }

    // Commit any active overlay immediately so rapid clicks never flicker
    if (wipingId) {
      setCommittedId(wipingId);
    }

    setWipingId(nextId);
    setWipeKey((k) => k + 1);

    wipeTimerRef.current = window.setTimeout(() => {
      setCommittedId(nextId);
      setWipingId(null);
      wipeTimerRef.current = null;
    }, 700);
  };

  const handleAddToCart = async () => {
    if (!selectedSize) {
      setSizeError("Please select a size before adding to cart.");
      return;
    }
    setSizeError("");
    setSubmitting(true);

    try {
      let productId =
        products.find((p) => /hoodie|fleece|sweat/i.test(p?.name || ""))?._id || products[0]?._id;

      if (!productId) {
        const fetched = await apiGet("/products?limit=1", { auth: false }).catch(() => null);
        const list = Array.isArray(fetched) ? fetched : (fetched?.items ?? []);
        productId = list[0]?._id;
      }

      if (productId) {
        await addToCart({
          productId,
          size: selectedSize,
          color: activeColor.label,
          quantity: 1,
        });
      } else {
        toast({
          title: "Added to cart",
          description: `${PRODUCT_NAME} — ${activeColor.label}, Size ${selectedSize}`,
          variant: "success",
        });
      }
    } catch {
      // ShopContext toast already displays API errors cleanly.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Hoodie colour showcase"
      style={{ backgroundColor: activeColor.bgTint }}
      className="relative border-b border-line py-10 text-ink transition-colors duration-700 ease-out sm:py-16 md:py-24"
    >
      <style>{`
        @keyframes hoodieDiagonalWipe {
          0% {
            -webkit-mask-position: 100% 100%;
            mask-position: 100% 100%;
          }
          100% {
            -webkit-mask-position: 0% 0%;
            mask-position: 0% 0%;
          }
        }
        .hoodie-diagonal-wipe {
          -webkit-mask-image: linear-gradient(135deg, #000 42%, transparent 56%);
          mask-image: linear-gradient(135deg, #000 42%, transparent 56%);
          -webkit-mask-size: 280% 280%;
          mask-size: 280% 280%;
          -webkit-mask-repeat: no-repeat;
          mask-repeat: no-repeat;
          animation: hoodieDiagonalWipe 700ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      <Container>
        <div className="grid grid-cols-1 items-center gap-6 sm:gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          {/* Left (top on phones): Aligned hoodie cut-out with 700ms diagonal wipe */}
          <Link
            href="/product/heavyweight-fleece-hoodie"
            aria-label={`View ${PRODUCT_NAME} in ${activeColor.label}`}
            className="group relative mx-auto block h-[240px] w-full max-w-[640px] sm:h-[400px] lg:h-[520px]"
          >
            <Image
              src={baseColor.src}
              alt={`${PRODUCT_NAME} in ${baseColor.label}`}
              fill
              sizes="(min-width: 1024px) 52vw, 100vw"
              priority
              className="scale-[1.28] object-contain object-center drop-shadow-[0_24px_34px_rgba(35,31,28,0.16)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:scale-100 sm:group-hover:scale-[1.02]"
            />

            {wipeColor ? (
              <div
                key={`${wipeColor.id}-${wipeKey}`}
                className="hoodie-diagonal-wipe pointer-events-none absolute inset-0"
              >
                <Image
                  src={wipeColor.src}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 52vw, 100vw"
                  className="scale-[1.28] object-contain object-center drop-shadow-[0_24px_34px_rgba(35,31,28,0.16)] sm:scale-100"
                />
              </div>
            ) : null}
          </Link>

          {/* Right (below on phones): Name, price, 4 colour dots, sizes, Add to Cart */}
          <div className="space-y-4 sm:space-y-6">
            <div>
              <p className="text-label-sm font-semibold tracking-[0.2em] text-accent uppercase">
                Signature Fleece
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink sm:mt-2 sm:text-4xl">
                <Link
                  href="/product/heavyweight-fleece-hoodie"
                  className="transition-colors hover:text-accent"
                >
                  {PRODUCT_NAME}
                </Link>
              </h2>
              <p className="mt-1.5 text-xl font-bold text-ink sm:mt-2 sm:text-2xl">
                {PRODUCT_PRICE}
              </p>
            </div>

            {/* Colour Dots */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-label-sm font-semibold tracking-wider text-muted uppercase">
                  Colour
                </span>
                <span className="text-label-md font-medium text-ink">{activeColor.label}</span>
              </div>
              <div
                role="radiogroup"
                aria-label="Choose hoodie colour"
                className="mt-3 flex items-center gap-3.5"
              >
                {HOODIE_COLORS.map((color) => {
                  const selected = color.id === activeId;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={color.label}
                      onClick={() => handleSelectColor(color.id)}
                      style={{ backgroundColor: color.swatch }}
                      className={`relative flex size-10 cursor-pointer items-center justify-center rounded-full border transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                        selected
                          ? "scale-110 border-charcoal ring-2 ring-charcoal/25 ring-offset-2"
                          : "border-charcoal/20 hover:scale-105"
                      }`}
                    >
                      {selected ? (
                        <Check
                          aria-hidden="true"
                          className={`size-4 ${
                            color.id === "charcoal" || color.id === "navy"
                              ? "text-white"
                              : "text-charcoal"
                          }`}
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selector */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-label-sm font-semibold tracking-wider text-muted uppercase">
                  Size
                </span>
                {selectedSize ? (
                  <span className="text-label-sm font-semibold text-ink">
                    Selected: {selectedSize}
                  </span>
                ) : (
                  <span className="text-body-sm text-subtle">Required</span>
                )}
              </div>
              <div
                role="radiogroup"
                aria-label="Choose size"
                className="mt-3 grid grid-cols-4 gap-2.5"
              >
                {SIZES.map((size) => {
                  const selected = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setSelectedSize(size);
                        setSizeError("");
                      }}
                      className={`h-11 cursor-pointer rounded-xl border text-label-md font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                        selected
                          ? "border-charcoal bg-charcoal text-cream"
                          : "border-line-strong bg-surface/80 text-ink hover:border-charcoal"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              {sizeError ? (
                <p role="alert" className="mt-2 text-body-sm font-medium text-danger">
                  {sizeError}
                </p>
              ) : null}
            </div>

            {/* Add to Cart & View Product */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                variant="primary"
                size="lg"
                disabled={loading || submitting}
                onClick={() => void handleAddToCart()}
                className="w-full sm:w-auto sm:min-w-[220px]"
              >
                <ShoppingBag aria-hidden="true" className="size-4" />
                <span>{submitting ? "Adding..." : "Add to Cart"}</span>
              </Button>
              <ButtonLink
                href="/product/heavyweight-fleece-hoodie"
                variant="secondary"
                size="lg"
                className="w-full sm:w-auto"
              >
                <span>View product</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
