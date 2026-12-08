"use client";
import { Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiList, apiPatch, errorMessage } from "@/lib/api";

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
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [home, productResult, categoryResult] = await Promise.all([
        apiGet("/home"),
        apiList("/products?limit=100&isActive=true"),
        apiList("/categories?limit=100&all=true&isActive=true"),
      ]);
      setSections({ ...defaultSections, ...(home.sections ?? {}) });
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

  const save = async () => {
    setSaving(true);
    try {
      await apiPatch("/home", sections);
      toast({ title: "Homepage settings saved", variant: "success" });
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
          <Button onClick={() => void save()} disabled={saving || loading}>
            <Save aria-hidden="true" className="size-4" /> {saving ? "Saving…" : "Save changes"}
          </Button>
        }
      />

      {loading ? (
        <Card className="py-12 text-center text-body text-muted">Loading homepage…</Card>
      ) : (
        <>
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
