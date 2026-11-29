"use client";
import { CheckCircle2, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
export default function ContactPage() {
  const [site, setSite] = useState({
    name: "Loom & Line",
    email: "hello@loomandline.local",
    phone: "+91 98765 43210",
    address: "New Delhi, India",
  });
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  useEffect(() => {
    let cancelled = false;
    void apiGet("/settings")
      .then((data) => {
        if (!cancelled && data.site) setSite((current) => ({ ...current, ...data.site }));
      })
      .catch(() => {
        // Fall back to the default store details.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await apiPost(
        "/contact",
        {
          name: form.name.trim(),
          email: form.email.trim(),
          subject: form.subject.trim(),
          message: form.message.trim(),
        },
        { auth: false },
      );
      setSent(true);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="bg-page py-10 lg:py-14">
      <Container>
        <div className="mb-10 space-y-2">
          <p className="text-label-sm tracking-[0.18em] text-subtle uppercase">Say hello</p>
          <h1 className="text-h1 font-medium tracking-tight">Contact us</h1>
          <p className="max-w-2xl text-body text-muted">
            Questions about sizing, an order or anything else? Send us a note and we will get back
            to you.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Card padding="lg">
            {sent ? (
              <div className="flex flex-col items-center py-12 text-center" role="status">
                <CheckCircle2 aria-hidden="true" className="size-12 text-success" />
                <h2 className="mt-5 text-h3">Message sent</h2>
                <p className="mt-3 max-w-md text-body text-muted">
                  Thanks for reaching out, {form.name}. Our team will reply to {form.email} shortly.
                  You can also email us at{" "}
                  <a
                    href={`mailto:${site.email}`}
                    className="text-accent underline underline-offset-4"
                  >
                    {site.email}
                  </a>
                  .
                </p>
                <Button
                  className="mt-6"
                  variant="secondary"
                  onClick={() => {
                    setSent(false);
                    setForm({ name: "", email: "", subject: "", message: "" });
                  }}
                >
                  Send another message
                </Button>
              </div>
            ) : (
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField id="contact-name" label="Your name" required>
                    {(field) => (
                      <Input
                        {...field}
                        value={form.name}
                        onChange={(event) => setField("name", event.target.value)}
                        required
                      />
                    )}
                  </FormField>
                  <FormField id="contact-email" label="Email" required>
                    {(field) => (
                      <Input
                        {...field}
                        type="email"
                        value={form.email}
                        onChange={(event) => setField("email", event.target.value)}
                        required
                      />
                    )}
                  </FormField>
                </div>
                <FormField id="contact-subject" label="Subject" required>
                  {(field) => (
                    <Input
                      {...field}
                      value={form.subject}
                      onChange={(event) => setField("subject", event.target.value)}
                      required
                    />
                  )}
                </FormField>
                <FormField id="contact-message" label="Message" required>
                  {(field) => (
                    <Textarea
                      {...field}
                      rows={6}
                      value={form.message}
                      onChange={(event) => setField("message", event.target.value)}
                      required
                    />
                  )}
                </FormField>
                {error ? (
                  <p className="text-body-sm text-danger" role="alert">
                    {error}
                  </p>
                ) : null}
                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting ? "Sending…" : "Send message"}
                </Button>
              </form>
            )}
          </Card>

          <div className="space-y-5">
            <Card padding="md">
              <h2 className="text-h3">Store details</h2>
              <ul className="mt-5 space-y-4 text-body text-muted">
                <li className="flex gap-3">
                  <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
                  <span>
                    <span className="block text-label-sm text-subtle">Email</span>
                    <a href={`mailto:${site.email ?? ""}`} className="text-ink hover:text-accent">
                      {site.email}
                    </a>
                  </span>
                </li>
                <li className="flex gap-3">
                  <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
                  <span>
                    <span className="block text-label-sm text-subtle">Phone</span>
                    <a
                      href={`tel:${(site.phone ?? "").replace(/\s/g, "")}`}
                      className="text-ink hover:text-accent"
                    >
                      {site.phone}
                    </a>
                  </span>
                </li>
                <li className="flex gap-3">
                  <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
                  <span>
                    <span className="block text-label-sm text-subtle">Address</span>
                    <span className="text-ink">{site.address}</span>
                  </span>
                </li>
              </ul>
            </Card>

            <Card padding="md">
              <h2 className="text-h3">Helpful links</h2>
              <ul className="mt-4 space-y-2 text-body">
                {[
                  ["/pages/faq", "Frequently asked questions"],
                  ["/pages/shipping-policy", "Shipping policy"],
                  ["/pages/return-refund-policy", "Returns & refunds"],
                  ["/pages/size-guide", "Size guide"],
                ].map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className="text-accent underline underline-offset-4">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </Container>
    </div>
  );
}
