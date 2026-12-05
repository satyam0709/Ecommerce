"use client";
import { useCallback, useEffect, useState } from "react";
import { ResourceManager } from "@/components/admin/ResourceManager";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { apiGet, apiList, errorMessage } from "@/lib/api";
function numeric(value) {
  if (value === "" || value === null || value === undefined) {
    return 0;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}
const fields = [
  { section: "Basics", name: "name", label: "Name", required: true, placeholder: "e.g. Menswear" },
  {
    section: "Basics",
    name: "slug",
    label: "Slug",
    table: false,
    placeholder: "e.g. menswear",
    hint: "Leave blank to generate from the name.",
  },
  {
    section: "Basics",
    name: "description",
    label: "Description",
    kind: "textarea",
    table: false,
    placeholder: "A short summary shown on the category page.",
  },
  {
    section: "Organisation",
    name: "parentId",
    label: "Parent category",
    kind: "select",
    table: false,
    options: [],
  },
  {
    section: "Organisation",
    name: "displayOrder",
    label: "Display order",
    kind: "number",
    transform: numeric,
  },
  { section: "Organisation", name: "isActive", label: "Active", kind: "boolean", wide: true },
  { section: "Images", name: "image", label: "Category image", kind: "image", table: false },
  { section: "Images", name: "banner", label: "Category banner", kind: "image", table: false },
  {
    section: "Search engines",
    name: "seo.title",
    label: "SEO title",
    form: true,
    table: false,
    wide: true,
    placeholder: "e.g. Shop Menswear | Loom & Line",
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
function HierarchyBranch({ node, depth = 0 }) {
  const children = node.children ?? [];
  return (
    <li>
      <div
        className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-surface px-3 py-2"
        style={{ marginLeft: depth * 20 }}
      >
        <span className="text-label-md text-ink">{node.name ?? "Untitled category"}</span>
        {node.isActive === false ? <Badge variant="outline">Inactive</Badge> : null}
      </div>
      {children.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {children.map((child) => (
            <HierarchyBranch key={child._id} node={child} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
export default function AdminCategoriesPage() {
  const { toast } = useToast();
  const [parentOptions, setParentOptions] = useState([]);
  const [tree, setTree] = useState([]);
  const loadHierarchy = useCallback(async () => {
    try {
      const [all, nodes] = await Promise.all([
        apiList("/categories?all=true&limit=200"),
        apiGet("/categories/tree"),
      ]);
      setParentOptions(
        all.items
          .filter((item) => !item.parentId)
          .map((item) => ({ label: item.name ?? item._id, value: item._id })),
      );
      setTree(nodes);
    } catch (error) {
      toast({
        title: "Could not load the category hierarchy",
        description: errorMessage(error),
        variant: "error",
      });
    }
  }, [toast]);
  useEffect(() => {
    void loadHierarchy();
  }, [loadHierarchy]);
  const formFields = fields.map((field) =>
    field.name === "parentId" ? { ...field, options: parentOptions } : field,
  );
  return (
    <div className="space-y-6">
      <Card padding="none" className="space-y-4 p-6">
        <div>
          <h2 className="text-h3">Category hierarchy</h2>
          <p className="text-body-sm text-muted">
            Active categories and their subcategories as shown in the storefront.
          </p>
        </div>
        {tree.length === 0 ? (
          <p className="text-body text-muted">
            No active categories yet. Add a category below to get started.
          </p>
        ) : (
          <ul className="space-y-2">
            {tree.map((node) => (
              <HierarchyBranch key={node._id} node={node} />
            ))}
          </ul>
        )}
      </Card>

      <ResourceManager
        endpoint="/categories"
        eyebrow="Catalog"
        title="Categories"
        description="Organise products into departments and subcategories."
        searchPlaceholder="Search categories…"
        query={{ all: "true" }}
        fields={formFields}
        defaultValues={{ displayOrder: 0, isActive: true, parentId: "" }}
        onSaved={() => void loadHierarchy()}
        transformPayload={(values) => ({
          ...values,
          parentId: values.parentId ? values.parentId : null,
        })}
      />
    </div>
  );
}
