"use client";
import { Edit2, MapPin, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { apiDelete, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
const emptyAddress = {
  label: "Home",
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  isDefault: false,
};
function asAddresses(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => Boolean(item && typeof item === "object"))
    .map((item) => ({
      _id: typeof item._id === "string" ? item._id : undefined,
      label: typeof item.label === "string" ? item.label : "Home",
      fullName: typeof item.fullName === "string" ? item.fullName : "",
      phone: typeof item.phone === "string" ? item.phone : "",
      line1: typeof item.line1 === "string" ? item.line1 : "",
      line2: typeof item.line2 === "string" ? item.line2 : "",
      city: typeof item.city === "string" ? item.city : "",
      state: typeof item.state === "string" ? item.state : "",
      postalCode: typeof item.postalCode === "string" ? item.postalCode : "",
      country: typeof item.country === "string" ? item.country : "India",
      isDefault: Boolean(item.isDefault),
    }));
}
export default function AddressesPage() {
  const router = useRouter();
  const { user, ready, refresh, updateUser } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyAddress);
  const [saving, setSaving] = useState(false);
  const addresses = asAddresses(user?.addresses);
  useEffect(() => {
    if (ready && !user) router.replace("/login?next=/account/addresses");
  }, [ready, user, router]);
  if (!ready)
    return (
      <Container className="py-20 text-center text-body text-muted">Loading addresses…</Container>
    );
  if (!user) return null;
  const openCreate = () => {
    setForm({ ...emptyAddress, isDefault: addresses.length === 0 });
    setEditing({ ...emptyAddress });
  };
  const openEdit = (address) => {
    setEditing(address);
    setForm({ ...address });
  };
  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };
  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, _id: undefined };
      const result = editing?._id
        ? await apiPatch(`/auth/addresses/${editing._id}`, payload)
        : await apiPost("/auth/addresses", payload);
      updateUser({ addresses: result });
      await refresh();
      toast({ title: editing?._id ? "Address updated" : "Address saved", variant: "success" });
      setEditing(null);
    } catch (cause) {
      toast({
        title: "Could not save address",
        description: errorMessage(cause),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };
  const handleDelete = async (address) => {
    if (!address._id) return;
    try {
      const result = await apiDelete(`/auth/addresses/${address._id}`);
      updateUser({ addresses: result });
      await refresh();
      toast({ title: "Address removed", variant: "success" });
    } catch (cause) {
      toast({
        title: "Could not remove address",
        description: errorMessage(cause),
        variant: "error",
      });
    }
  };
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">
              Delivery details
            </p>
            <h1 className="mt-2 text-h1 font-medium tracking-tight">Saved addresses</h1>
          </div>
          <Button onClick={openCreate}>
            <Plus aria-hidden="true" className="size-4" />
            Add address
          </Button>
        </div>

        {addresses.length ? (
          <div className="grid gap-5 md:grid-cols-2">
            {addresses.map((address, index) => (
              <Card key={address._id ?? `${address.line1}-${index}`} interactive padding="md">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <MapPin aria-hidden="true" className="size-5 text-accent" />
                    <h2 className="text-label-lg font-medium">{address.label || "Address"}</h2>
                    {address.isDefault ? <Badge variant="success">Default</Badge> : null}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit ${address.label ?? "address"}`}
                      onClick={() => openEdit(address)}
                    >
                      <Edit2 aria-hidden="true" className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${address.label ?? "address"}`}
                      onClick={() => void handleDelete(address)}
                    >
                      <Trash2 aria-hidden="true" className="size-4 text-danger" />
                    </Button>
                  </div>
                </div>
                <address className="mt-4 space-y-0.5 text-body text-muted not-italic">
                  <p className="text-ink">{address.fullName}</p>
                  <p>{address.line1}</p>
                  {address.line2 ? <p>{address.line2}</p> : null}
                  <p>
                    {address.city}, {address.state} {address.postalCode}
                  </p>
                  <p>{address.country}</p>
                  <p>{address.phone}</p>
                </address>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<MapPin aria-hidden="true" className="size-8" />}
            title="No saved addresses"
            description="Add an address to make checkout faster next time."
            action={<Button onClick={openCreate}>Add your first address</Button>}
          />
        )}

        <Modal
          open={Boolean(editing)}
          onClose={() => setEditing(null)}
          title={editing?._id ? "Edit address" : "Add address"}
          description="We will use this address for delivery and billing by default."
          footer={
            <>
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" form="address-form" disabled={saving}>
                {saving ? "Saving…" : "Save address"}
              </Button>
            </>
          }
        >
          <form
            id="address-form"
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(event) => void handleSave(event)}
          >
            <FormField id="address-label" label="Label" required>
              {(field) => (
                <Input
                  {...field}
                  value={form.label ?? ""}
                  onChange={(event) => setField("label", event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="address-phone" label="Phone" required>
              {(field) => (
                <Input
                  {...field}
                  value={form.phone}
                  onChange={(event) => setField("phone", event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="address-fullName" label="Full name" required className="sm:col-span-2">
              {(field) => (
                <Input
                  {...field}
                  value={form.fullName}
                  onChange={(event) => setField("fullName", event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="address-line1" label="Address line 1" required className="sm:col-span-2">
              {(field) => (
                <Input
                  {...field}
                  value={form.line1}
                  onChange={(event) => setField("line1", event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="address-line2" label="Address line 2" className="sm:col-span-2">
              {(field) => (
                <Input
                  {...field}
                  value={form.line2 ?? ""}
                  onChange={(event) => setField("line2", event.target.value)}
                />
              )}
            </FormField>
            <FormField id="address-city" label="City" required>
              {(field) => (
                <Input
                  {...field}
                  value={form.city}
                  onChange={(event) => setField("city", event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="address-state" label="State" required>
              {(field) => (
                <Input
                  {...field}
                  value={form.state}
                  onChange={(event) => setField("state", event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="address-postalCode" label="Postal code" required>
              {(field) => (
                <Input
                  {...field}
                  value={form.postalCode}
                  onChange={(event) => setField("postalCode", event.target.value)}
                  required
                />
              )}
            </FormField>
            <FormField id="address-country" label="Country" required>
              {(field) => (
                <Input
                  {...field}
                  value={form.country}
                  onChange={(event) => setField("country", event.target.value)}
                  required
                />
              )}
            </FormField>
            <Checkbox
              label="Set as default address"
              checked={Boolean(form.isDefault)}
              onChange={(event) => setField("isDefault", event.target.checked)}
              className="sm:col-span-2"
            />
          </form>
        </Modal>
      </Container>
    </div>
  );
}
