"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
const fields = [
  { name: "email", label: "Email", kind: "email", required: true },
  {
    name: "status",
    label: "Status",
    kind: "select",
    options: [
      { label: "Subscribed", value: "subscribed" },
      { label: "Unsubscribed", value: "unsubscribed" },
    ],
  },
  { name: "source", label: "Source", table: false },
  { name: "createdAt", label: "Subscribed on", kind: "date", form: false },
];
export default function AdminNewsletterPage() {
  return (
    <ResourceManager
      endpoint="/newsletter"
      title="Newsletter"
      eyebrow="Content"
      description="View subscribers collected from the storefront. Subscribers can only be removed here."
      fields={fields}
      canCreate={false}
      canEdit={false}
      searchPlaceholder="Search subscribers…"
    />
  );
}
