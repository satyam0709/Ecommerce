"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
const fields = [
  { name: "title", label: "Title", required: true, placeholder: "Summer collection" },
  {
    name: "description",
    label: "Description",
    kind: "textarea",
    placeholder: "Short supporting copy",
    table: false,
  },
  { name: "buttonText", label: "Button text", placeholder: "Shop now", table: false },
  { name: "buttonLink", label: "Button link", placeholder: "/shop", table: false },
  {
    name: "desktopImage",
    label: "Desktop image",
    hint: "Paste a data URL or an /uploads/ image URL.",
    placeholder: "/uploads/banner-1.jpg",
    table: false,
  },
  {
    name: "mobileImage",
    label: "Mobile image",
    hint: "Optional. Paste a data URL or an /uploads/ image URL.",
    placeholder: "/uploads/banner-1-mobile.jpg",
    table: false,
  },
  {
    name: "alignment",
    label: "Alignment",
    kind: "select",
    options: [
      { label: "Left", value: "left" },
      { label: "Center", value: "center" },
      { label: "Right", value: "right" },
    ],
  },
  { name: "startAt", label: "Starts at", kind: "date", table: false },
  { name: "endAt", label: "Ends at", kind: "date", table: false },
  { name: "isActive", label: "Active", kind: "boolean" },
  { name: "displayOrder", label: "Display order", kind: "number", table: false },
];
export default function AdminBannersPage() {
  return (
    <ResourceManager
      endpoint="/banners"
      query={{ admin: "true" }}
      title="Banners"
      eyebrow="Content"
      description="Manage homepage hero banners, their schedules, and display order."
      fields={fields}
      defaultValues={{ alignment: "left", isActive: true, displayOrder: 0 }}
      searchPlaceholder="Search banners…"
    />
  );
}
