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
  { name: "code", label: "Code", required: true, placeholder: "SUMMER20" },
  { name: "description", label: "Description", kind: "textarea", table: false },
  {
    name: "type",
    label: "Discount type",
    kind: "select",
    required: true,
    options: [
      { label: "Fixed amount", value: "fixed" },
      { label: "Percentage", value: "percent" },
    ],
  },
  { name: "value", label: "Value", kind: "number", required: true, transform: numeric },
  { name: "minCartAmount", label: "Minimum cart amount", kind: "number", transform: numeric },
  { name: "maxDiscount", label: "Maximum discount", kind: "number", transform: numeric },
  { name: "usageLimit", label: "Usage limit (0 = unlimited)", kind: "number", transform: numeric },
  { name: "usedCount", label: "Used", form: false },
  { name: "expiresAt", label: "Expires on", kind: "date", table: false },
  { name: "freeShipping", label: "Free shipping", kind: "boolean", table: false },
  { name: "firstOrderOnly", label: "First order only", kind: "boolean", table: false },
  { name: "isActive", label: "Active", kind: "boolean" },
];
export default function AdminCouponsPage() {
  return (
    <ResourceManager
      endpoint="/coupons"
      eyebrow="Sales"
      title="Coupons"
      description="Create and manage discount codes, usage limits and expiry dates."
      searchPlaceholder="Search coupons…"
      fields={fields}
      defaultValues={{
        type: "percent",
        value: 0,
        minCartAmount: 0,
        maxDiscount: 0,
        usageLimit: 0,
        freeShipping: false,
        firstOrderOnly: false,
        isActive: true,
      }}
      transformPayload={(values) => ({
        ...values,
        expiresAt: values.expiresAt ? values.expiresAt : null,
      })}
    />
  );
}
