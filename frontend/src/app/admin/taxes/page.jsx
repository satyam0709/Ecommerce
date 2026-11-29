"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
function toStringList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value !== "string" || !value.trim()) {
    return [];
  }
  const trimmed = value.trim();
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      // Fall through to comma/newline parsing.
    }
  }
  return trimmed
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}
const fields = [
  { name: "name", label: "Name", required: true, placeholder: "GST 5%" },
  { name: "rate", label: "Rate (%)", kind: "number", required: true, placeholder: "5" },
  {
    name: "gstType",
    label: "GST type",
    kind: "select",
    options: [
      { label: "CGST + SGST", value: "CGST_SGST" },
      { label: "IGST", value: "IGST" },
      { label: "None", value: "NONE" },
    ],
  },
  { name: "inclusive", label: "Inclusive", kind: "boolean" },
  {
    name: "hsnCodes",
    label: "HSN codes",
    kind: "json",
    hint: 'JSON array or comma-separated list, e.g. ["6101", "6102"]',
    transform: toStringList,
    table: false,
  },
  {
    name: "categoryIds",
    label: "Category IDs",
    hint: "Comma-separated category IDs. Leave empty to apply to all categories.",
    transform: toStringList,
    table: false,
  },
  {
    name: "productIds",
    label: "Product IDs",
    hint: "Comma-separated product IDs. Leave empty to apply to all products.",
    transform: toStringList,
    table: false,
  },
  { name: "isActive", label: "Active", kind: "boolean" },
];
export default function AdminTaxesPage() {
  return (
    <ResourceManager
      endpoint="/tax"
      title="Taxes"
      eyebrow="System"
      description="Configure GST rates, HSN codes, and product or category overrides."
      fields={fields}
      defaultValues={{
        gstType: "CGST_SGST",
        inclusive: false,
        hsnCodes: [],
        categoryIds: [],
        productIds: [],
        isActive: true,
      }}
      searchPlaceholder="Search tax rates…"
    />
  );
}
