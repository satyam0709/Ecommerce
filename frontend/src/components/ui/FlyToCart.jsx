"use client";

import { useEffect, useState } from "react";

const FLY_EVENT = "ll-fly-to-cart";
const LAND_EVENT = "ll-cart-landed";

/**
 * Triggers a parabolic "Moving in Arcs" fly-to-cart animation from `sourceEl`
 * to `[data-cart-target="true"]` in the header.
 */
export function triggerFlyToCart({ sourceEl, imageSrc } = {}) {
  if (typeof window === "undefined") return;
  const rect = sourceEl?.getBoundingClientRect?.();
  if (!rect) return;
  window.dispatchEvent(
    new CustomEvent(FLY_EVENT, {
      detail: {
        startX: rect.left + rect.width / 2,
        startY: rect.top + rect.height / 2,
        imageSrc: imageSrc || "",
      },
    }),
  );
}

function FlyingItem({ item, onDone }) {
  const [style, setStyle] = useState({
    left: item.startX,
    top: item.startY,
    transform: "translate(-50%, -50%) scale(0.85)",
    opacity: 1,
  });

  useEffect(() => {
    const target = document.querySelector('[data-cart-target="true"]');
    if (!target) {
      onDone(item.id);
      return;
    }
    const targetRect = target.getBoundingClientRect();
    const endX = targetRect.left + targetRect.width / 2;
    const endY = targetRect.top + targetRect.height / 2;

    // Control point for a graceful upward parabolic arc (Principle 07: Moving in Arcs)
    const ctrlX = (item.startX + endX) / 2;
    const ctrlY = Math.min(item.startY, endY) - Math.max(90, Math.abs(endX - item.startX) * 0.25);

    const duration = 620;
    const start = performance.now();
    let rafId = 0;

    // Slow-in, slow-out cubic easing (Principle 06)
    const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const tick = (now) => {
      const raw = Math.min(1, (now - start) / duration);
      const t = easeInOutCubic(raw);
      const inv = 1 - t;

      const x = inv * inv * item.startX + 2 * inv * t * ctrlX + t * t * endX;
      const y = inv * inv * item.startY + 2 * inv * t * ctrlY + t * t * endY;

      // Subtle squash & stretch along the flight path (Principle 01)
      const scale = raw < 0.2 ? 0.85 + raw * 1.5 : 1.15 - raw * 0.75;
      const opacity = raw > 0.85 ? 1 - (raw - 0.85) / 0.15 : 1;

      setStyle({
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${scale.toFixed(3)})`,
        opacity,
      });

      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        window.dispatchEvent(new CustomEvent(LAND_EVENT));
        onDone(item.id);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [item, onDone]);

  return (
    <div
      aria-hidden="true"
      style={style}
      className="pointer-events-none fixed z-[9999] size-12 overflow-hidden rounded-full border-2 border-accent bg-surface shadow-lg"
    >
      {item.imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageSrc} alt="" className="size-full object-cover" />
      ) : (
        <div className="size-full bg-accent/20" />
      )}
    </div>
  );
}

export function FlyToCartLayer() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const onFly = (event) => {
      const detail = event.detail;
      if (!detail) return;
      setItems((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          startX: detail.startX,
          startY: detail.startY,
          imageSrc: detail.imageSrc,
        },
      ]);
    };
    window.addEventListener(FLY_EVENT, onFly);
    return () => window.removeEventListener(FLY_EVENT, onFly);
  }, []);

  if (!items.length) return null;

  return (
    <>
      {items.map((item) => (
        <FlyingItem
          key={item.id}
          item={item}
          onDone={(id) => setItems((prev) => prev.filter((x) => x.id !== id))}
        />
      ))}
    </>
  );
}
