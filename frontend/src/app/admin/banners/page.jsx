"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
const fields = [
  {
    section: "Basics",
    name: "title",
    label: "Title",
    required: true,
    wide: true,
    placeholder: "Summer collection",
  },
  {
    section: "Basics",
    name: "description",
    label: "Description",
    kind: "textarea",
    placeholder: "Short supporting copy",
    table: false,
  },
  {
    section: "Call to action",
    name: "buttonText",
    label: "Button text",
    placeholder: "Shop now",
    table: false,
  },
  {
    section: "Call to action",
    name: "buttonLink",
    label: "Button link",
    placeholder: "/shop",
    table: false,
  },
  {
    section: "Images",
    name: "desktopImage",
    label: "Desktop image",
    hint: "Paste a data URL or an /uploads/ image URL.",
    placeholder: "/uploads/banner-1.jpg",
    table: false,
  },
  {
    section: "Images",
    name: "mobileImage",
    label: "Mobile image",
    hint: "Optional. Paste a data URL or an /uploads/ image URL.",
    placeholder: "/uploads/banner-1-mobile.jpg",
    table: false,
  },
  {
    section: "Schedule & visibility",
    name: "alignment",
    label: "Alignment",
    kind: "select",
    options: [
      { label: "Left", value: "left" },
      { label: "Center", value: "center" },
      { label: "Right", value: "right" },
    ],
  },
  {
    section: "Schedule & visibility",
    name: "displayOrder",
    label: "Display order",
    kind: "number",
    table: false,
  },
  { section: "Schedule & visibility", name: "startAt", label: "Starts at", kind: "date", table: false },
  { section: "Schedule & visibility", name: "endAt", label: "Ends at", kind: "date", table: false },
  {
    section: "Schedule & visibility",
    name: "isActive",
    label: "Active",
    kind: "boolean",
    wide: true,
  },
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
