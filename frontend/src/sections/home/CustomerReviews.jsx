"use client";
import { BadgeCheck, ChevronLeft, ChevronRight, PenLine, Star } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { shortDate } from "@/lib/format";
import { useSocketEvent } from "@/lib/realtime";
import { cn } from "@/lib/utils/cn";

const AVATAR_TONES = [
  "bg-[#3d8287]",
  "bg-accent",
  "bg-[#4f5a45]",
  "bg-[#a67c52]",
  "bg-[#3f6a4d]",
];

const SHOWCASE_REVIEWS = [
  {
    _id: "showcase-1",
    name: "Ananya Sharma",
    city: "Mumbai",
    rating: 5,
    title: "Quietly effortless tailoring",
    comment:
      "The linen weave, the drape around the shoulders, and how thoughtfully the studio accommodated my sleeve note — I reach for it every week.",
    isVerifiedPurchase: true,
    isShowcase: true,
  },
  {
    _id: "showcase-2",
    name: "Rohan & Meera Kapoor",
    city: "Bengaluru",
    rating: 5,
    title: "Consistent sizing & fast dispatch",
    comment:
      "Our matching overshirts became the favorite pieces in our wardrobe. Reviewing the proof before dispatch was seamless and the packaging felt truly personal.",
    isVerifiedPurchase: true,
    isShowcase: true,
  },
  {
    _id: "showcase-3",
    name: "Rahul Mehta",
    city: "New Delhi",
    rating: 5,
    title: "Built to stay in rotation",
    comment:
      "Effortless ordering, thoughtful fit guidance from the team, and heavyweight cotton that feels genuinely restorative after every wash.",
    isVerifiedPurchase: true,
    isShowcase: true,
  },
];

function getInitials(name) {
  const cleaned = String(name ?? "").trim();
  if (!cleaned) return "LL";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  if (cleaned.includes("&") && parts.length >= 3) {
    return `${parts[0][0]}&`.toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function avatarToneFor(name) {
  const text = String(name ?? "");
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % AVATAR_TONES.length;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

function ReviewCard({ review }) {
  const productObj =
    review.productId && typeof review.productId === "object" ? review.productId : null;
  const filledStars = Math.min(5, Math.max(1, Math.round(Number(review.rating ?? 5))));
  const initials = getInitials(review.name);
  const avatarTone = avatarToneFor(review.name);

  return (
    <div className="pt-6 pb-6">
      <article className="group relative flex h-full flex-col justify-between rounded-2xl border border-line/90 bg-surface px-7 pt-9 pb-7 shadow-[0_10px_30px_-18px_rgb(36_36_32/0.2)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-2 hover:border-accent/45 hover:shadow-[0_26px_48px_-22px_rgb(36_36_32/0.28)]">
        {/* Top-left olive circular opening-quote badge */}
        <span
          aria-hidden="true"
          className="absolute -top-4 -left-3 flex size-10 items-center justify-center rounded-full bg-accent font-display text-2xl leading-none text-on-accent shadow-sm ring-4 ring-page transition-transform duration-300 ease-out group-hover:scale-105"
        >
          “
        </span>

        {/* Top-right framed circular initials avatar */}
        <div className="absolute -top-5 -right-2 rounded-2xl border border-line bg-surface p-1.5 shadow-sm transition-transform duration-300 ease-out group-hover:scale-105">
          <div
            className={cn(
              "flex size-11 items-center justify-center rounded-xl text-label-md font-semibold tracking-wide text-white shadow-2xs",
              avatarTone,
            )}
          >
            {initials}
          </div>
        </div>

        {/* Bottom-right closing-quote badge */}
        <span
          aria-hidden="true"
          className="absolute -right-2 -bottom-4 flex size-9 items-center justify-center rounded-full border border-line bg-surface font-display text-xl leading-none text-accent shadow-xs transition-transform duration-300 ease-out group-hover:scale-105"
        >
          ”
        </span>

        {/* Bottom-center speech-bubble double-chevron pointer */}
        <svg
          width="24"
          height="18"
          viewBox="0 0 24 18"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2"
        >
          <polygon points="3,0 21,0 12,9" className="fill-accent/30" />
          <polygon points="6,9 18,9 12,16" className="fill-page" />
        </svg>

        <div>
          {/* 5-star row + verified indicator */}
          <div className="flex flex-wrap items-center gap-2 pr-14">
            <div
              className="flex items-center gap-1"
              aria-label={`${filledStars} out of 5 stars`}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  aria-hidden="true"
                  className={cn(
                    "size-4 transition-transform duration-200",
                    star <= filledStars
                      ? "fill-accent text-accent"
                      : "text-line-strong",
                  )}
                />
              ))}
            </div>
            {review.isVerifiedPurchase ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                <BadgeCheck aria-hidden="true" className="size-3.5" />
                Verified
              </span>
            ) : null}
          </div>

          {productObj?.name ? (
            <div className="mt-2.5">
              {productObj.slug ? (
                <Link
                  href={`/product/${encodeURIComponent(productObj.slug)}`}
                  className="inline-block text-body-sm font-medium text-subtle underline-offset-4 hover:text-accent hover:underline"
                >
                  {productObj.name}
                </Link>
              ) : (
                <span className="inline-block text-body-sm font-medium text-subtle">
                  {productObj.name}
                </span>
              )}
            </div>
          ) : null}

          {review.title ? (
            <p className="mt-3 text-label-md font-semibold text-ink">{review.title}</p>
          ) : null}

          <blockquote className="mt-3 text-body leading-relaxed text-ink/85 italic">
            “{review.comment}”
          </blockquote>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 pt-1">
          <span className="text-body-sm text-subtle">
            {review.isShowcase
              ? "Featured feedback"
              : review.createdAt
                ? shortDate(review.createdAt)
                : "Recent review"}
          </span>
          <p className="text-right text-label-md font-semibold text-accent">
            — {review.name}
            {review.city ? (
              <span className="font-normal text-subtle">, {review.city}</span>
            ) : null}
          </p>
        </div>
      </article>
    </div>
  );
}

const EMPTY_ARRAY = [];

const EMPTY_FORM = {
  name: "",
  email: "",
  productId: "",
  rating: 5,
  title: "",
  comment: "",
};

export function CustomerReviews({
  initialReviews = null,
  reviewStats = null,
  products = EMPTY_ARRAY,
}) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [reviews, setReviews] = useState(() =>
    Array.isArray(initialReviews) ? initialReviews : [],
  );
  const [stats, setStats] = useState(() => ({
    average: Number(reviewStats?.average ?? 0),
    total: Number(reviewStats?.total ?? 0),
  }));
  const [startIndex, setStartIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(3);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);

  // Sync with parent HomePage polling/realtime updates
  useEffect(() => {
    if (!Array.isArray(initialReviews)) return;
    setReviews((current) => {
      if (
        current.length === initialReviews.length &&
        current.every((item, idx) => String(item._id) === String(initialReviews[idx]?._id))
      ) {
        return current;
      }
      return initialReviews;
    });
  }, [initialReviews]);

  useEffect(() => {
    if (reviewStats && typeof reviewStats.total === "number") {
      setStats({
        average: Number(reviewStats.average ?? 0),
        total: Number(reviewStats.total ?? 0),
      });
    }
  }, [reviewStats]);

  // Pre-fill user details when opening modal
  useEffect(() => {
    if (modalOpen && user) {
      setForm((current) => ({
        ...current,
        name: current.name || user.name || "",
        email: current.email || user.email || "",
      }));
    }
  }, [modalOpen, user]);

  // Responsive visible card count (1 mobile, 2 tablet, 3 desktop)
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const updateCount = () => {
      if (window.innerWidth >= 1024) {
        setVisibleCount(3);
      } else if (window.innerWidth >= 640) {
        setVisibleCount(2);
      } else {
        setVisibleCount(1);
      }
    };
    updateCount();
    window.addEventListener("resize", updateCount);
    return () => window.removeEventListener("resize", updateCount);
  }, []);

  // Direct fallback fetch if rendered standalone without initialReviews
  useEffect(() => {
    if (Array.isArray(initialReviews) && initialReviews.length > 0) return;
    let active = true;
    void apiGet("/reviews?limit=12", { auth: false })
      .then((res) => {
        if (!active || !Array.isArray(res)) return;
        if (res.length > 0) {
          setReviews(res);
          const avg =
            Math.round(
              (res.reduce((sum, entry) => sum + Number(entry.rating ?? 5), 0) / res.length) * 10,
            ) / 10;
          setStats((prev) => (prev.total > 0 ? prev : { average: avg, total: res.length }));
        }
      })
      .catch(() => {
        // Keep showcase fallback when offline
      });
    return () => {
      active = false;
    };
  }, [initialReviews]);

  // Realtime Socket.IO: newly approved review appears immediately
  const handlePublished = useCallback((published) => {
    if (!published?._id) return;
    setReviews((current) => {
      const exists = current.some((entry) => String(entry._id) === String(published._id));
      const updated = exists
        ? current.map((entry) =>
            String(entry._id) === String(published._id) ? published : entry,
          )
        : [published, ...current];
      const avg = updated.length
        ? Math.round(
            (updated.reduce((sum, entry) => sum + Number(entry.rating ?? 5), 0) / updated.length) *
              10,
          ) / 10
        : 0;
      setStats((prev) => ({
        average: avg || prev.average,
        total: exists ? prev.total : Math.max(prev.total + 1, updated.length),
      }));
      return updated;
    });
    setStartIndex(0);
  }, []);

  // Realtime Socket.IO: rejected/deleted review disappears immediately
  const handleRemoved = useCallback((payload) => {
    const id = payload?.reviewId;
    if (!id) return;
    setReviews((current) => {
      const filtered = current.filter((entry) => String(entry._id) !== String(id));
      if (filtered.length !== current.length) {
        setStats((prev) => ({
          ...prev,
          total: Math.max(0, prev.total - 1),
        }));
      }
      return filtered;
    });
  }, []);

  useSocketEvent("review:published", handlePublished);
  useSocketEvent("review:removed", handleRemoved);

  const uniqueProducts = useMemo(() => {
    const map = new Map();
    for (const prod of products) {
      if (prod?._id && !map.has(String(prod._id))) {
        map.set(String(prod._id), prod);
      }
    }
    return [...map.values()];
  }, [products]);

  const displayReviews = reviews.length > 0 ? reviews : SHOWCASE_REVIEWS;
  const maxStart = Math.max(0, displayReviews.length - visibleCount);
  const clampedStart = Math.min(startIndex, maxStart);
  const visibleReviews = displayReviews.slice(clampedStart, clampedStart + visibleCount);

  const handlePrev = () => {
    setStartIndex((curr) => (curr <= 0 ? maxStart : Math.max(0, curr - 1)));
  };

  const handleNext = () => {
    setStartIndex((curr) => (curr >= maxStart ? 0 : Math.min(maxStart, curr + 1)));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    const trimmedName = form.name.trim();
    const trimmedComment = form.comment.trim();
    if (trimmedName.length < 2) {
      setFormError("Please enter your name (at least 2 characters).");
      return;
    }
    if (trimmedComment.length < 10) {
      setFormError("Please share at least 10 characters in your review.");
      return;
    }
    setSubmitting(true);
    try {
      await apiPost(
        "/reviews",
        {
          ...(form.productId ? { productId: form.productId } : {}),
          name: trimmedName,
          ...(form.email.trim() ? { email: form.email.trim() } : {}),
          rating: Number(form.rating),
          title: form.title.trim(),
          comment: trimmedComment,
        },
        { auth: Boolean(user) },
      );
      toast({
        title: "Review submitted for approval",
        description: "Thank you — once moderated, it will appear live here immediately.",
        variant: "success",
      });
      setForm({
        ...EMPTY_FORM,
        name: user?.name ?? "",
        email: user?.email ?? "",
      });
      setModalOpen(false);
    } catch (cause) {
      const msg = errorMessage(cause);
      setFormError(msg);
      toast({
        title: "Could not submit review",
        description: msg,
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="customer-reviews"
      className="scroll-mt-20 border-b border-line bg-surface py-16 lg:py-24"
    >
      <Container>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ type: "spring", duration: 0.55, bounce: 0 }}
          className="flex flex-col justify-between gap-6 md:flex-row md:items-end"
        >
          <div>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block size-2 rounded-full bg-success"
              />
              <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
                Customer Voices · Live
              </p>
            </div>
            <h2 className="mt-2 font-display text-h2 font-medium tracking-tight text-ink">
              What Customers Say
            </h2>
            <p className="mt-2 text-body text-muted">
              {stats.total > 0
                ? `${stats.average.toFixed(1)} average rating across ${stats.total} verified review${stats.total === 1 ? "" : "s"}.`
                : "Honest notes from people wearing our pieces every day."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setFormError("");
                setModalOpen(true);
              }}
              className="transition-transform duration-200 hover:-translate-y-0.5"
            >
              <PenLine aria-hidden="true" className="size-4" />
              Write a Review
            </Button>

            {displayReviews.length > 1 ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous customer reviews"
                  onClick={handlePrev}
                  className="inline-flex size-10 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next customer reviews"
                  onClick={handleNext}
                  className="inline-flex size-10 items-center justify-center rounded-full border border-line-strong bg-surface text-ink transition-all duration-200 hover:-translate-y-0.5 hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
              </div>
            ) : null}
          </div>
        </motion.div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleReviews.map((review) => (
            <ReviewCard key={review._id} review={review} />
          ))}
        </div>

        {maxStart > 0 ? (
          <div className="mt-6 flex items-center justify-center gap-2">
            {Array.from({ length: maxStart + 1 }, (_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Show review slide ${idx + 1}`}
                aria-current={clampedStart === idx ? "true" : undefined}
                onClick={() => setStartIndex(idx)}
                className={cn(
                  "h-2 rounded-full transition-all duration-300",
                  clampedStart === idx ? "w-6 bg-accent" : "w-2 bg-line-strong hover:bg-accent/50",
                )}
              />
            ))}
          </div>
        ) : null}
      </Container>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Share your experience"
        description="Your review is verified and published in real time once approved by our team."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="home-review-form" disabled={submitting}>
              {submitting ? "Submitting…" : "Submit review"}
            </Button>
          </>
        }
      >
        <form id="home-review-form" onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-body-sm text-danger"
            >
              {formError}
            </div>
          ) : null}

          <div>
            <p className="mb-2 text-label-md text-ink">Your rating</p>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((value) => {
                const active = value <= form.rating;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={`Rate ${value} out of 5 stars`}
                    aria-pressed={form.rating === value}
                    onClick={() => setForm((curr) => ({ ...curr, rating: value }))}
                    className="rounded-full p-1.5 transition-transform duration-150 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <Star
                      aria-hidden="true"
                      className={cn(
                        "size-6",
                        active ? "fill-accent text-accent" : "text-line-strong",
                      )}
                    />
                  </button>
                );
              })}
              <span className="ml-2 text-body-sm text-muted">{form.rating} / 5</span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="block text-label-md text-ink">Name *</span>
              <Input
                required
                minLength={2}
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm((curr) => ({ ...curr, name: e.target.value }))}
                placeholder="e.g. Ananya Sharma"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="block text-label-md text-ink">Email (optional)</span>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((curr) => ({ ...curr, email: e.target.value }))}
                placeholder="you@example.com"
              />
            </label>
          </div>

          {uniqueProducts.length > 0 ? (
            <label className="block space-y-1.5">
              <span className="block text-label-md text-ink">Piece or experience</span>
              <Select
                value={form.productId}
                onChange={(e) => setForm((curr) => ({ ...curr, productId: e.target.value }))}
              >
                <option value="">Overall Store Experience</option>
                {uniqueProducts.map((product) => (
                  <option key={product._id} value={product._id}>
                    {product.name}
                  </option>
                ))}
              </Select>
            </label>
          ) : null}

          <label className="block space-y-1.5">
            <span className="block text-label-md text-ink">Headline (optional)</span>
            <Input
              maxLength={120}
              value={form.title}
              onChange={(e) => setForm((curr) => ({ ...curr, title: e.target.value }))}
              placeholder="Summarize your experience"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label-md text-ink">Your review *</span>
              <span className="text-body-sm text-subtle">{form.comment.length} / 1000</span>
            </div>
            <Textarea
              required
              minLength={10}
              maxLength={1000}
              rows={4}
              value={form.comment}
              onChange={(e) => setForm((curr) => ({ ...curr, comment: e.target.value }))}
              placeholder="Tell others about the fabric, fit, or service…"
            />
          </label>
        </form>
      </Modal>
    </section>
  );
}
