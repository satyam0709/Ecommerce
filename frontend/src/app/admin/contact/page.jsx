"use client";
import { ResourceManager } from "@/components/admin/ResourceManager";
const fields = [
  { name: "name", label: "Name", form: false },
  { name: "email", label: "Email", kind: "email", form: false },
  { name: "phone", label: "Phone", table: false, form: false },
  { name: "subject", label: "Subject", form: false },
  { name: "message", label: "Message", kind: "textarea", wide: true, form: false },
  {
    name: "status",
    label: "Status",
    kind: "select",
    wide: true,
    options: [
      { label: "New", value: "new" },
      { label: "Read", value: "read" },
      { label: "Replied", value: "replied" },
      { label: "Archived", value: "archived" },
    ],
  },
  { name: "createdAt", label: "Received", kind: "date", form: false },
];
export default function AdminContactMessagesPage() {
  return (
    <ResourceManager
      endpoint="/contact"
      title="Contact messages"
      eyebrow="Content"
      description="Messages submitted through the storefront contact form. Update each message as you triage it."
      fields={fields}
      canCreate={false}
      searchPlaceholder="Search messages…"
    />
  );
}
