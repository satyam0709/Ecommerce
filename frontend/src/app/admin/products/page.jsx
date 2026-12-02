"use client";
import { useEffect, useMemo, useState } from "react";
import { ResourceManager } from "@/components/admin/ResourceManager";
import { useToast } from "@/components/ui/Toast";
import { apiList, errorMessage } from "@/lib/api";
function parseArray(value) {
  if (typeof value !== "string") {
    return value;
  }
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function numeric(value) {
  if (value === "" || value === null || value === undefined) {
    return 0;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
const fields = [
  { name: "name", label: "Name", required: true, placeholder: "e.g. Linen Overshirt" },
  { name: "sku", label: "SKU", required: true, placeholder: "LL-LIN-OS-001" },
  {
    name: "slug",
    label: "URL slug",
    form: true,
    table: false,
    hint: "Leave blank to generate from the name.",
  },
  {
    name: "status",
    label: "Status",
    kind: "select",
    options: [
      { label: "Draft", value: "draft" },
      { label: "Published", value: "published" },
    ],
  },
  {
    name: "categoryId",
    label: "Category",
    kind: "select",
    form: true,
    table: false,
    options: [],
    hint: "Top-level category this product belongs to.",
  },
  {
    name: "subcategoryId",
    label: "Subcategory",
    kind: "select",
    form: true,
    table: false,
    options: [],
    hint: "Optional. Choose a subcategory under the selected category.",
  },
  { name: "brandId", label: "Brand", kind: "select", form: true, table: false, options: [] },
  {
    name: "regularPrice",
    label: "Regular price",
    kind: "number",
    required: true,
    transform: numeric,
  },
  { name: "discountedPrice", label: "Discounted price", kind: "number", transform: numeric },
  { name: "stock", label: "Stock", kind: "number", transform: numeric },
  {
    name: "images",
    label: "Images (JSON array of URLs or data URLs)",
    kind: "json",
    table: false,
    placeholder: '["https://…/front.jpg","https://…/back.jpg"]',
    transform: parseArray,
  },
  { name: "video", label: "Video URL", form: true, table: false },
  {
    name: "tags",
    label: "Tags (JSON array)",
    kind: "json",
    table: false,
    placeholder: '["new","summer"]',
    transform: parseArray,
  },
  {
    name: "shortDescription",
    label: "Short description",
    kind: "textarea",
    form: true,
    table: false,
  },
  { name: "description", label: "Description", kind: "textarea", form: true, table: false },
  { name: "hsnCode", label: "HSN code", form: true, table: false },
  { name: "sizeChartId", label: "Size chart ID", form: true, table: false },
  { name: "seo.title", label: "SEO title", form: true, table: false },
  {
    name: "seo.description",
    label: "Meta description",
    kind: "textarea",
    form: true,
    table: false,
  },
  {
    name: "lowStockThreshold",
    label: "Low stock threshold",
    kind: "number",
    form: true,
    table: false,
    transform: numeric,
  },
  { name: "hasVariants", label: "Has variants", kind: "boolean", form: true, table: false },
  {
    name: "variants",
    label: "Variants (JSON array)",
    kind: "json",
    table: false,
    placeholder:
      '[{"size":"M","color":"Olive","sku":"LL-LIN-OS-M","stock":12,"price":1999,"images":[],"isEnabled":true}]',
    hint: "Each variant needs size, color, sku, stock, price, images and isEnabled.",
    transform: parseArray,
  },
  { name: "isFeatured", label: "Featured", kind: "boolean", form: true, table: false },
  { name: "isNewArrival", label: "New arrival", kind: "boolean", form: true, table: false },
  { name: "isBestSeller", label: "Best seller", kind: "boolean", form: true, table: false },
  { name: "isActive", label: "Active", kind: "boolean" },
];
export default function AdminProductsPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.all([apiList("/categories?all=true&limit=200"), apiList("/brands?limit=200")])
      .then(([cats, brandList]) => {
        if (!active) return;
        setCategories(cats.items);
        setBrands(brandList.items);
      })
      .catch((error) => {
        toast({
          title: "Could not load category and brand options",
          description: errorMessage(error),
          variant: "error",
        });
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const formFields = useMemo(() => {
    const topLevel = categories.filter((item) => !item.parentId);
    const subs = categories.filter((item) => item.parentId);
    const parentName = (id) => topLevel.find((item) => String(item._id) === String(id))?.name;
    return fields.map((field) => {
      if (field.name === "categoryId") {
        return {
          ...field,
          options: topLevel.map((item) => ({ label: item.name, value: item._id })),
        };
      }
      if (field.name === "subcategoryId") {
        return {
          ...field,
          options: subs.map((item) => ({
            label: `${parentName(item.parentId) ?? "?"} › ${item.name}`,
            value: item._id,
          })),
        };
      }
      if (field.name === "brandId") {
        return { ...field, options: brands.map((item) => ({ label: item.name, value: item._id })) };
      }
      return field;
    });
  }, [categories, brands]);

  return (
    <ResourceManager
      endpoint="/products"
      eyebrow="Catalog"
      title="Products"
      description="Manage product details, pricing, media, tags and variants."
      searchPlaceholder="Search products by name or SKU…"
      fields={formFields}
      defaultValues={{
        status: "draft",
        regularPrice: 0,
        discountedPrice: 0,
        stock: 0,
        lowStockThreshold: 5,
        images: [],
        tags: [],
        variants: [],
        hasVariants: false,
        isFeatured: false,
        isNewArrival: false,
        isBestSeller: false,
        isActive: true,
      }}
    />
  );
}
