"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
function numeric(value) {
  if (value === "" || value === null || value === undefined) {
    return 0;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
const fields = [
  { name: "name", label: "Name", required: true, placeholder: "e.g. Loom & Line" },
  { name: "slug", label: "Slug", table: false, hint: "Leave blank to generate from the name." },
  { name: "logo", label: "Logo URL", table: false },
  { name: "description", label: "Description", kind: "textarea", table: false },
  { name: "displayOrder", label: "Display order", kind: "number", transform: numeric },
  { name: "seo.title", label: "SEO title", form: true, table: false },
  {
    name: "seo.description",
    label: "Meta description",
    kind: "textarea",
    form: true,
    table: false,
  },
  { name: "isActive", label: "Active", kind: "boolean" },
];
export default function AdminBrandsPage() {
  return (
    <ResourceManager
      endpoint="/brands"
      eyebrow="Catalog"
      title="Brands"
      description="Maintain the brands used across the catalogue."
      searchPlaceholder="Search brands…"
      fields={fields}
      defaultValues={{ displayOrder: 0, isActive: true }}
    />
  );
}
