"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
const fields = [
  { section: "Basics", name: "title", label: "Title", required: true, placeholder: "About us" },
  {
    section: "Basics",
    name: "slug",
    label: "Slug",
    hint: "Leave blank to generate from the title.",
    placeholder: "about-us",
    table: false,
  },
  {
    section: "Basics",
    name: "type",
    label: "Type",
    kind: "select",
    wide: true,
    options: [
      { label: "About", value: "about" },
      { label: "Contact", value: "contact" },
      { label: "Privacy", value: "privacy" },
      { label: "Terms", value: "terms" },
      { label: "Shipping", value: "shipping" },
      { label: "Returns", value: "returns" },
      { label: "FAQ", value: "faq" },
      { label: "Size guide", value: "size-guide" },
      { label: "Custom", value: "custom" },
    ],
  },
  {
    section: "Basics",
    name: "content",
    label: "Content",
    kind: "textarea",
    hint: "HTML or plain text shown on the page.",
    table: false,
  },
  {
    section: "Search engines",
    name: "seo.title",
    label: "SEO title",
    hint: "Overrides the default browser title.",
    table: false,
  },
  {
    section: "Search engines",
    name: "seo.description",
    label: "SEO description",
    hint: "Shown in search results.",
    table: false,
  },
  { section: "Visibility", name: "isActive", label: "Active", kind: "boolean", wide: true },
];
export default function AdminPagesPage() {
  return (
    <ResourceManager
      endpoint="/pages"
      query={{ isActive: "false" }}
      title="Pages"
      eyebrow="Content"
      description="Create and maintain informational storefront pages and their metadata."
      fields={fields}
      defaultValues={{ type: "custom", isActive: true, seo: { title: "", description: "" } }}
      searchPlaceholder="Search pages…"
    />
  );
}
