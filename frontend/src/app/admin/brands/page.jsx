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
  { section: "Basics", name: "name", label: "Name", required: true, placeholder: "e.g. Loom & Line" },
  {
    section: "Basics",
    name: "slug",
    label: "Slug",
    table: false,
    placeholder: "e.g. loom-and-line",
    hint: "Leave blank to generate from the name.",
  },
  {
    section: "Basics",
    name: "logo",
    label: "Logo URL",
    wide: true,
    table: false,
    placeholder: "/uploads/brand-logo.png",
  },
  {
    section: "Basics",
    name: "description",
    label: "Description",
    kind: "textarea",
    table: false,
    placeholder: "A short brand story shown on the brand page.",
  },
  {
    section: "Organisation",
    name: "displayOrder",
    label: "Display order",
    kind: "number",
    transform: numeric,
  },
  { section: "Organisation", name: "isActive", label: "Active", kind: "boolean" },
  {
    section: "Search engines",
    name: "seo.title",
    label: "SEO title",
    form: true,
    table: false,
    wide: true,
    placeholder: "e.g. Loom & Line Collection",
  },
  {
    section: "Search engines",
    name: "seo.description",
    label: "Meta description",
    kind: "textarea",
    form: true,
    table: false,
    placeholder: "Concise summary for search engine results.",
  },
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
