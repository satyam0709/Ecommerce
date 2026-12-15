"use client";
import { Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { PermissionGate } from "@/components/admin/PermissionGate";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiList, apiPatch, errorMessage } from "@/lib/api";
import { notifyStorefrontSync } from "@/lib/realtime";

const DEFAULT_TICKER = {
  enabled: true,
  text: "NEW SEASON • UP TO 30% OFF • SHOP NOW • SALE • FREE DELIVERY ON ORDERS OVER ₹999",
  bgColor: "#b5472b",
  textColor: "#ffffff",
  accentColor: "#c9993f",
  linkLabel: "SHOP NOW",
  linkUrl: "/shop?discounted=true",
  direction: "rtl",
  speedSeconds: 26,
};

const TICKER_PRESETS = [
  { label: "Terracotta Rust", bgColor: "#b5472b", textColor: "#ffffff", accentColor: "#c9993f" },
  { label: "Jet Obsidian", bgColor: "#231f1c", textColor: "#fbf6ef", accentColor: "#c9993f" },
  { label: "Forest Sage", bgColor: "#284b36", textColor: "#ffffff", accentColor: "#e6b85c" },
  { label: "Royal Indigo", bgColor: "#1d3557", textColor: "#ffffff", accentColor: "#eab308" },
  { label: "Festive Gold", bgColor: "#c9993f", textColor: "#231f1c", accentColor: "#b5472b" },
];

const defaultSections = {
  featuredProductIds: [],
  featuredCategoryIds: [],
  showBanners: true,
  showNewArrivals: true,
  showFeatured: true,
  showBestSellers: true,
  showOffers: true,
  showBrands: true,
  showProcess: true,
  showReviews: true,
  offerTitle: "Season offers",
  offerDescription: "Selected pieces, reduced for a limited time.",
};

const toggleFields = [
  { name: "showBanners", label: "Hero slider", hint: "Show the promotional hero banners." },
  {
    name: "showNewArrivals",
    label: "New arrivals",
    hint: "Show the latest published products.",
  },
  { name: "showFeatured", label: "Featured products", hint: "Show the handpicked selection." },
  { name: "showBestSellers", label: "Best sellers", hint: "Show best-selling products." },
  { name: "showOffers", label: "Special offers", hint: "Show discounted products." },
  { name: "showBrands", label: "Brand section", hint: "Show the brand directory strip." },
  {
    name: "showProcess",
    label: "Customization process",
    hint: "Show the 3-step ordering and crafting journey.",
  },
  {
    name: "showReviews",
    label: "Customer reviews",
    hint: "Show live moderated customer testimonials and review form.",
  },
];

function toggleId(list, id) {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

export default function AdminHomepagePage() {
  const { toast } = useToast();
  const [sections, setSections] = useState(defaultSections);
  const [ticker, setTicker] = useState(DEFAULT_TICKER);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingTicker, setSavingTicker] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [home, productResult, categoryResult, tickerResult] = await Promise.all([
        apiGet("/home"),
        apiList("/products?limit=100&isActive=true"),
        apiList("/categories?limit=100&all=true&isActive=true"),
        apiGet("/settings/ticker"),
      ]);
      setSections({ ...defaultSections, ...(home.sections ?? {}) });
      if (tickerResult && typeof tickerResult === "object") {
        setTicker({ ...DEFAULT_TICKER, ...tickerResult });
      }
      setProducts(productResult.items);
      setCategories(categoryResult.items);
    } catch (error) {
      toast({
        title: "Could not load homepage",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const setValue = (name, value) => setSections((current) => ({ ...current, [name]: value }));
  const setTickerValue = (name, value) => setTicker((current) => ({ ...current, [name]: value }));

  const saveTicker = async () => {
    setSavingTicker(true);
    try {
      const saved = await apiPatch("/settings/ticker", {
        ...ticker,
        speedSeconds: Number(ticker.speedSeconds) || 26,
      });
      setTicker({ ...DEFAULT_TICKER, ...(saved ?? {}) });
      notifyStorefrontSync("ticker");
      toast({
        title: "Top navbar ticker updated",
        description: "Storefront updated live.",
        variant: "success",
      });
    } catch (error) {
      toast({ title: "Could not save ticker", description: errorMessage(error), variant: "error" });
    } finally {
      setSavingTicker(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const [savedSections, savedTicker] = await Promise.all([
        apiPatch("/home", sections),
        apiPatch("/settings/ticker", {
          ...ticker,
          speedSeconds: Number(ticker.speedSeconds) || 26,
        }),
      ]);
      setSections({ ...defaultSections, ...(savedSections ?? {}) });
      setTicker({ ...DEFAULT_TICKER, ...(savedTicker ?? {}) });
      notifyStorefrontSync("home");
      notifyStorefrontSync("ticker");
      toast({
        title: "Homepage & top ticker saved",
        description: "Storefront updated live.",
        variant: "success",
      });
    } catch (error) {
      toast({ title: "Save failed", description: errorMessage(error), variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Content"
        title="Homepage"
        description="Choose the products and categories featured on the storefront home page, and control which sections appear."
        actions={
          <PermissionGate permission="banners:update">
            <Button onClick={() => void save()} disabled={saving || loading}>
              <Save aria-hidden="true" className="size-4" /> {saving ? "Saving…" : "Save changes"}
            </Button>
          </PermissionGate>
        }
      />

      {loading ? (
        <Card className="py-12 text-center text-body text-muted">Loading homepage…</Card>
      ) : (
        <>
          <Card className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-h3">Top Navbar Promo Ticker</h2>
                <p className="text-body-sm text-muted">
                  Scrolling single-line announcement bar at the very top of the storefront navbar.
                  Updates in real time for all visitors.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Switch
                  checked={Boolean(ticker.enabled)}
                  onCheckedChange={(checked) => setTickerValue("enabled", checked)}
                  label={ticker.enabled ? "Visible" : "Hidden"}
                />
                <PermissionGate permission="banners:update">
                  <Button
                    size="sm"
                    onClick={() => void saveTicker()}
                    disabled={savingTicker}
                  >
                    <Save aria-hidden="true" className="size-4" />
                    {savingTicker ? "Saving…" : "Save ticker"}
                  </Button>
                </PermissionGate>
              </div>
            </div>

            {/* Live Preview */}
            <div className="space-y-1.5">
              <p className="text-label-sm font-medium text-muted">Live preview</p>
              {ticker.enabled ? (
                <div
                  style={{ backgroundColor: ticker.bgColor, color: ticker.textColor }}
                  className="flex h-9 items-center justify-between overflow-hidden rounded-lg px-4 text-xs font-bold tracking-[0.16em] uppercase shadow-xs"
                >
                  <span className="truncate">{ticker.text || "Your promo ticker message…"}</span>
                  {ticker.linkLabel ? (
                    <span
                      style={{ backgroundColor: ticker.accentColor, color: "#231f1c" }}
                      className="ml-3 shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider"
                    >
                      {ticker.linkLabel}
                    </span>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-line bg-page px-4 py-2 text-center text-body-sm text-subtle">
                  Top navbar ticker is currently hidden from the storefront.
                </div>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block space-y-1.5 md:col-span-2">
                <span className="block text-label-md text-ink">Ticker message</span>
                <Input
                  maxLength={280}
                  value={ticker.text}
                  onChange={(event) => setTickerValue("text", event.target.value)}
                  placeholder="NEW SEASON • UP TO 30% OFF • SHOP NOW • SALE"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-label-md text-ink">CTA badge label (optional)</span>
                <Input
                  maxLength={40}
                  value={ticker.linkLabel}
                  onChange={(event) => setTickerValue("linkLabel", event.target.value)}
                  placeholder="SHOP NOW"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-label-md text-ink">CTA destination URL</span>
                <Input
                  maxLength={200}
                  value={ticker.linkUrl}
                  onChange={(event) => setTickerValue("linkUrl", event.target.value)}
                  placeholder="/shop?discounted=true"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-label-md text-ink">Scroll direction</span>
                <Select
                  value={ticker.direction}
                  onChange={(event) => setTickerValue("direction", event.target.value)}
                >
                  <option value="rtl">Right to Left (Classic Marquee)</option>
                  <option value="ltr">Left to Right</option>
                </Select>
              </label>

              <label className="block space-y-1.5">
                <span className="block text-label-md text-ink">Scroll speed (seconds per loop)</span>
                <Input
                  type="number"
                  min={10}
                  max={60}
                  value={ticker.speedSeconds}
                  onChange={(event) => setTickerValue("speedSeconds", Number(event.target.value) || 26)}
                />
              </label>
            </div>

            <div className="space-y-3 border-t border-line pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-label-sm font-medium text-muted">Color presets:</span>
                {TICKER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setTicker((current) => ({
                        ...current,
                        bgColor: preset.bgColor,
                        textColor: preset.textColor,
                        accentColor: preset.accentColor,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-body-sm font-medium text-ink transition-colors hover:border-accent"
                  >
                    <span
                      style={{ backgroundColor: preset.bgColor }}
                      className="size-3 rounded-full border border-black/15"
                    />
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                  <span className="text-body-sm font-medium text-ink">Background</span>
                  <input
                    type="color"
                    value={ticker.bgColor}
                    onChange={(event) => setTickerValue("bgColor", event.target.value)}
                    className="h-7 w-11 cursor-pointer rounded border border-line bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                  <span className="text-body-sm font-medium text-ink">Text</span>
                  <input
                    type="color"
                    value={ticker.textColor}
                    onChange={(event) => setTickerValue("textColor", event.target.value)}
                    className="h-7 w-11 cursor-pointer rounded border border-line bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2">
                  <span className="text-body-sm font-medium text-ink">CTA Badge</span>
                  <input
                    type="color"
                    value={ticker.accentColor}
                    onChange={(event) => setTickerValue("accentColor", event.target.value)}
                    className="h-7 w-11 cursor-pointer rounded border border-line bg-transparent"
                  />
                </label>
              </div>
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-h3">Sections</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {toggleFields.map((field) => (
                <div
                  key={field.name}
                  className="flex items-center justify-between gap-4 rounded-lg border border-line px-4 py-3"
                >
                  <div>
                    <p className="text-label-md text-ink">{field.label}</p>
                    <p className="text-body-sm text-subtle">{field.hint}</p>
                  </div>
                  <Switch
                    checked={Boolean(sections[field.name])}
                    onCheckedChange={(checked) => setValue(field.name, checked)}
                    label={field.label}
                  />
                </div>
              ))}
            </div>
            <div className="grid gap-4 border-t border-line pt-4 md:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="block text-label-md text-ink">Offers heading</span>
                <Input
                  value={sections.offerTitle}
                  onChange={(event) => setValue("offerTitle", event.target.value)}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="block text-label-md text-ink">Offers description</span>
                <Textarea
                  rows={2}
                  value={sections.offerDescription}
                  onChange={(event) => setValue("offerDescription", event.target.value)}
                />
              </label>
            </div>
          </Card>

          <Card className="space-y-4">
            <div>
              <h2 className="text-h3">Featured products</h2>
              <p className="text-body-sm text-muted">
                Pick up to 8 products. When nothing is selected, products flagged as featured are
                used automatically.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <label
                  key={product._id}
                  className="flex items-center gap-3 rounded-lg border border-line/80 bg-surface px-3 py-2.5 text-body shadow-xs transition-colors hover:border-accent/30 hover:bg-accent-soft/30"
                >
                  <input
                    type="checkbox"
                    checked={sections.featuredProductIds.includes(product._id)}
                    onChange={() =>
                      setValue(
                        "featuredProductIds",
                        toggleId(sections.featuredProductIds, product._id),
                      )
                    }
                    className="size-4 shrink-0 accent-[var(--color-accent)] focus-visible:ring-4 focus-visible:ring-accent/20"
                  />
                  <span className="min-w-0 flex-1 truncate text-ink">{product.name}</span>
                  <span className="text-body-sm text-subtle">{product.sku}</span>
                </label>
              ))}
            </div>
          </Card>

          <Card className="space-y-4">
            <div>
              <h2 className="text-h3">Featured categories</h2>
              <p className="text-body-sm text-muted">
                Pick up to 8 categories. When nothing is selected, top-level categories are used.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {categories.map((category) => (
                <label
                  key={category._id}
                  className="flex items-center gap-3 rounded-lg border border-line/80 bg-surface px-3 py-2.5 text-body shadow-xs transition-colors hover:border-accent/30 hover:bg-accent-soft/30"
                >
                  <input
                    type="checkbox"
                    checked={sections.featuredCategoryIds.includes(category._id)}
                    onChange={() =>
                      setValue(
                        "featuredCategoryIds",
                        toggleId(sections.featuredCategoryIds, category._id),
                      )
                    }
                    className="size-4 shrink-0 accent-[var(--color-accent)] focus-visible:ring-4 focus-visible:ring-accent/20"
                  />
                  <span className="min-w-0 flex-1 truncate text-ink">{category.name}</span>
                  <span className="text-body-sm text-subtle">{category.slug}</span>
                </label>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
