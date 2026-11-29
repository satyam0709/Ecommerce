"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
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
const fields = [
  { name: "title", label: "Title", required: true, placeholder: "e.g. Men's shirt size guide" },
  {
    name: "unit",
    label: "Unit",
    kind: "select",
    options: [
      { label: "Centimetres", value: "CM" },
      { label: "Inches", value: "Inches" },
    ],
  },
  {
    name: "categoryId",
    label: "Category ID",
    table: false,
    hint: "Optional category this chart applies to.",
  },
  { name: "productId", label: "Product ID", table: false, hint: "Optional product override." },
  {
    name: "measurements",
    label: "Measurements (JSON array)",
    kind: "json",
    table: false,
    placeholder: '[{"size":"M","values":{"Chest":"38","Length":"28"}}]',
    hint: "Each entry needs a size and a values object keyed by measurement name.",
    transform: parseArray,
  },
  { name: "isActive", label: "Active", kind: "boolean" },
];
export default function AdminSizeChartsPage() {
  return (
    <ResourceManager
      endpoint="/size-charts"
      eyebrow="Catalog"
      title="Size charts"
      description="Define sizing tables that can be attached to categories or products."
      searchPlaceholder="Search size charts…"
      fields={fields}
      defaultValues={{ unit: "CM", measurements: [], isActive: true }}
    />
  );
}
