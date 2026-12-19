"use client";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { apiDelete, apiGet, apiPatch, apiPost, errorMessage } from "@/lib/api";
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}
export default function ProductMediaPage() {
  const params = useParams();
  const productId = params.id;
  const { toast } = useToast();
  const inputRef = useRef(null);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      const data = await apiGet(`/products/${productId}`);
      setProduct(data);
    } catch (error) {
      toast({
        title: "Unable to load product",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);
  const upload = async (files) => {
    if (!files?.length) return;
    setSaving(true);
    try {
      const images = await Promise.all([...files].map(readAsDataUrl));
      const updated = await apiPost(`/products/${productId}/images`, { images });
      setProduct((current) => (current ? { ...current, images: updated } : current));
      toast({ title: "Images added", variant: "success" });
    } catch (error) {
      toast({ title: "Upload failed", description: errorMessage(error), variant: "error" });
    } finally {
      setSaving(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };
  const saveOrder = async (images) => {
    setProduct((current) => (current ? { ...current, images } : current));
    setSaving(true);
    try {
      const updated = await apiPatch(`/products/${productId}/images`, { images });
      setProduct((current) => (current ? { ...current, images: updated } : current));
      toast({ title: "Gallery saved", variant: "success" });
    } catch (error) {
      toast({
        title: "Could not save gallery",
        description: errorMessage(error),
        variant: "error",
      });
      void load();
    } finally {
      setSaving(false);
    }
  };
  const move = (index, to) => {
    if (!product || to < 0 || to >= product.images.length) return;
    const images = [...product.images];
    const [item] = images.splice(index, 1);
    if (!item) return;
    images.splice(to, 0, item);
    void saveOrder(images);
  };
  const remove = async (image) => {
    if (!product) return;
    setSaving(true);
    try {
      const updated = await apiDelete(`/products/${productId}/images`, { image });
      setProduct({ ...product, images: updated });
      toast({ title: "Image removed", variant: "success" });
    } catch (error) {
      toast({
        title: "Could not remove image",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog"
        title="Product media"
        description={product ? `Manage photos for ${product.name}` : "Manage product photos"}
        actions={
          <ButtonLink href="/admin/products" variant="secondary" size="sm">
            <ArrowLeft aria-hidden="true" className="size-4" /> Back to products
          </ButtonLink>
        }
      />

      <Card className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-h4 text-ink">Gallery</h2>
            <p className="mt-1 text-label-sm text-muted">
              The first image is the primary photo. Drag-free reordering with the arrow buttons.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline">{product?.images.length ?? 0} / 10 images</Badge>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(event) => void upload(event.target.files)}
            />
            <Button
              size="sm"
              disabled={saving || (product?.images.length ?? 0) >= 10}
              onClick={() => inputRef.current?.click()}
            >
              <ImagePlus aria-hidden="true" className="size-4" /> Add images
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="text-label-md text-muted">Loading gallery…</p>
        ) : !product?.images.length ? (
          <div className="rounded-lg border border-dashed border-line-strong p-12 text-center">
            <p className="text-label-md text-muted">
              No images yet. Add at least one product photo.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {product.images.map((image, index) => (
              <div
                key={`${image.slice(0, 60)}-${index}`}
                className="overflow-hidden rounded-lg border border-line bg-section"
              >
                <div className="relative aspect-square bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image}
                    alt={`${product.name} photo ${index + 1}`}
                    className="size-full object-contain object-center p-2"
                  />
                  {index === 0 && (
                    <div className="absolute left-2 top-2">
                      <Badge variant="new">
                        <Star aria-hidden="true" className="mr-1 size-3" /> Primary
                      </Badge>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 p-2">
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="size-9 px-0"
                      aria-label={`Move image ${index + 1} left`}
                      disabled={saving || index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowLeft aria-hidden="true" className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="size-9 px-0"
                      aria-label={`Move image ${index + 1} right`}
                      disabled={saving || index === product.images.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowRight aria-hidden="true" className="size-4" />
                    </Button>
                    {index > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={saving}
                        onClick={() => move(index, 0)}
                      >
                        Make primary
                      </Button>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="size-9 px-0"
                    aria-label={`Delete image ${index + 1}`}
                    disabled={saving}
                    onClick={() => void remove(image)}
                  >
                    <Trash2 aria-hidden="true" className="size-4 text-danger" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
