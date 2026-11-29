"use client";
import { SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/utils/cn";
const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const DEFAULT_COLORS = ["Black", "White", "Blue", "Grey", "Beige", "Green", "Red", "Brown", "Pink"];
function splitValues(value) {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
export function ProductFilters({
  categories,
  brands,
  sizes = DEFAULT_SIZES,
  colors = DEFAULT_COLORS,
  className,
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [minPrice, setMinPrice] = useState(searchParams.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setMinPrice(searchParams.get("minPrice") ?? "");
      setMaxPrice(searchParams.get("maxPrice") ?? "");
    });
    return () => {
      active = false;
    };
  }, [searchParams]);
  const selectedCategory = searchParams.get("categoryId") ?? "";
  const selectedSubcategory = searchParams.get("subcategoryId") ?? "";
  const selectedBrand = searchParams.get("brandId") ?? "";
  const selectedSizes = splitValues(searchParams.get("size"));
  const selectedColors = splitValues(searchParams.get("color"));
  const inStockOnly = searchParams.get("availability") === "in-stock";
  const sort = searchParams.get("sort") ?? "latest";
  const update = (changes) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (!value) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    }
    params.delete("page");
    const query = params.toString();
    router.push(query ? `/shop?${query}` : "/shop", { scroll: false });
  };
  const toggleListValue = (key, value) => {
    const current = key === "size" ? selectedSizes : selectedColors;
    const next = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    update({ [key]: next.join(",") });
  };
  const applyPrice = () => {
    update({ minPrice, maxPrice });
  };
  const clearFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    for (const key of [
      "category",
      "categoryId",
      "subcategoryId",
      "brandId",
      "minPrice",
      "maxPrice",
      "size",
      "color",
      "availability",
      "isFeatured",
      "tag",
      "page",
    ]) {
      params.delete(key);
    }
    const query = params.toString();
    router.push(query ? `/shop?${query}` : "/shop", { scroll: false });
  };
  const hasFilters = Boolean(
    selectedCategory ||
    selectedSubcategory ||
    selectedBrand ||
    minPrice ||
    maxPrice ||
    selectedSizes.length ||
    selectedColors.length ||
    inStockOnly ||
    searchParams.get("category") ||
    searchParams.get("tag") ||
    searchParams.get("isFeatured"),
  );
  const renderCategory = (node, depth) => {
    // Seeded data stores the top level as subcategoryId and leaves as categoryId.
    const paramKey = depth === 0 ? "subcategoryId" : "categoryId";
    const selected = (depth === 0 ? selectedSubcategory : selectedCategory) === node._id;
    return (
      <li key={node._id}>
        <Checkbox
          label={node.name}
          checked={selected}
          className={cn("py-1 text-body", depth > 0 && "pl-4 text-muted")}
          onChange={() => update({ [paramKey]: selected ? null : node._id, category: null })}
        />
        {node.children?.length ? (
          <ul className="ml-3 border-l border-line pl-3">
            {node.children.map((child) => renderCategory(child, depth + 1))}
          </ul>
        ) : null}
      </li>
    );
  };
  return (
    <aside className={cn("space-y-6", className)} aria-label="Product filters">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
        <h2 className="flex items-center gap-2 text-label-lg font-medium text-ink">
          <SlidersHorizontal aria-hidden="true" className="size-4" />
          Filters
        </h2>
        {hasFilters ? (
          <Button variant="tertiary" size="sm" className="px-0" onClick={clearFilters}>
            Clear all
          </Button>
        ) : null}
      </div>

      <section className="space-y-3" aria-labelledby="filter-sort">
        <h3 id="filter-sort" className="text-label-md font-medium text-ink">
          Sort by
        </h3>
        <Select
          aria-label="Sort products"
          value={sort === "newest" ? "latest" : sort}
          onChange={(event) => update({ sort: event.target.value })}
          className="w-full"
        >
          <option value="latest">Latest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="popular">Most popular</option>
          <option value="rating">Top rated</option>
        </Select>
      </section>

      {categories.length ? (
        <section className="space-y-3" aria-labelledby="filter-category">
          <h3 id="filter-category" className="text-label-md font-medium text-ink">
            Category
          </h3>
          <ul className="space-y-1">{categories.map((node) => renderCategory(node, 0))}</ul>
        </section>
      ) : null}

      {brands.length ? (
        <section className="space-y-3" aria-labelledby="filter-brand">
          <h3 id="filter-brand" className="text-label-md font-medium text-ink">
            Brand
          </h3>
          <div className="space-y-2">
            {brands.map((brand) => (
              <Checkbox
                key={brand._id}
                label={brand.name}
                checked={selectedBrand === brand._id}
                onChange={() => update({ brandId: selectedBrand === brand._id ? null : brand._id })}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3" aria-labelledby="filter-price">
        <h3 id="filter-price" className="text-label-md font-medium text-ink">
          Price
        </h3>
        <div className="flex items-center gap-2">
          <Input
            aria-label="Minimum price"
            inputMode="numeric"
            placeholder="Min"
            value={minPrice}
            onChange={(event) => setMinPrice(event.target.value.replace(/[^\d.]/g, ""))}
            className="h-10 rounded-md px-3 text-body-sm"
          />
          <span className="text-subtle">–</span>
          <Input
            aria-label="Maximum price"
            inputMode="numeric"
            placeholder="Max"
            value={maxPrice}
            onChange={(event) => setMaxPrice(event.target.value.replace(/[^\d.]/g, ""))}
            className="h-10 rounded-md px-3 text-body-sm"
          />
        </div>
        <Button variant="secondary" size="sm" className="w-full" onClick={applyPrice}>
          Apply price
        </Button>
      </section>

      <section className="space-y-3" aria-labelledby="filter-size">
        <h3 id="filter-size" className="text-label-md font-medium text-ink">
          Size
        </h3>
        <div className="flex flex-wrap gap-2">
          {sizes.map((size) => {
            const active = selectedSizes.includes(size);
            return (
              <button
                key={size}
                type="button"
                aria-pressed={active}
                onClick={() => toggleListValue("size", size)}
                className={cn(
                  "min-w-10 rounded-full border px-3 py-1.5 text-label-sm transition-colors",
                  active
                    ? "border-accent bg-accent text-on-accent"
                    : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                {size}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="filter-color">
        <h3 id="filter-color" className="text-label-md font-medium text-ink">
          Colour
        </h3>
        <div className="flex flex-wrap gap-2">
          {colors.map((color) => {
            const active = selectedColors.includes(color);
            return (
              <button
                key={color}
                type="button"
                aria-pressed={active}
                onClick={() => toggleListValue("color", color)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-label-sm transition-colors",
                  active
                    ? "border-accent bg-accent text-on-accent"
                    : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                {color}
              </button>
            );
          })}
        </div>
      </section>

      <section
        className="space-y-3 border-t border-line pt-5"
        aria-labelledby="filter-availability"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 id="filter-availability" className="text-label-md font-medium text-ink">
            In stock only
          </h3>
          <Switch
            checked={inStockOnly}
            onCheckedChange={(checked) => update({ availability: checked ? "in-stock" : null })}
            label="Show in-stock products only"
          />
        </div>
      </section>

      {hasFilters ? (
        <Button variant="secondary" size="sm" className="w-full" onClick={clearFilters}>
          <X aria-hidden="true" className="size-4" />
          Clear filters
        </Button>
      ) : null}
    </aside>
  );
}
