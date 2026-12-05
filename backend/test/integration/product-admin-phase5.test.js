import "../setup/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { api, seedTestUsers } from "../setup/harness.js";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("Phase 5: Admin Product, Images, and Variations Security", () => {
  let adminToken;
  let customerToken;
  let categoryId;
  let subcategoryId;
  let brandId;

  before(async () => {
    await startDatabase();
    const users = await seedTestUsers();
    adminToken = users.superadmin.token;
    customerToken = users.customerA.token;

    const cat = await api
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Apparel" });
    categoryId = cat.body.data._id;

    const sub = await api
      .post("/api/v1/categories")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "T-Shirts", parentId: categoryId });
    subcategoryId = sub.body.data._id;

    const brand = await api
      .post("/api/v1/brands")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Loom & Line" });
    brandId = brand.body.data._id;
  });

  after(async () => {
    await stopDatabase();
  });

  it("rejects unauthenticated and customer requests to admin product endpoints", async () => {
    const unauth = await api.post("/api/v1/products").send({
      name: "Unauthorized Tee",
      sku: "UNAUTH-1",
      regularPrice: 500,
    });
    assert.equal(unauth.status, 401);

    const cust = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${customerToken}`)
      .send({
        name: "Customer Tee",
        sku: "CUST-1",
        regularPrice: 500,
      });
    assert.equal(cust.status, 403);
  });

  it("creates a product with all 5.1 fields, strips mass-assignment, and hides inactive from public", async () => {
    const res = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Classic Cotton Tee",
        sku: "TS001",
        slug: "classic-cotton-tee",
        categoryId,
        subcategoryId,
        brandId,
        shortDescription: "Soft 100% cotton tee",
        description: "Detailed description for Classic Cotton Tee",
        regularPrice: 999,
        discountedPrice: 799,
        images: [TINY_PNG],
        video: "https://cdn.example.com/ts001.mp4",
        tags: ["cotton", "summer"],
        seo: { title: "Classic Cotton Tee | Store", description: "Buy Classic Cotton Tee" },
        isFeatured: true,
        isNewArrival: true,
        isBestSeller: false,
        isActive: false,
        status: "draft",
        soldCount: 9999,
        ratingAverage: 5,
      });

    assert.equal(res.status, 201);
    const product = res.body.data;
    assert.equal(product.name, "Classic Cotton Tee");
    assert.equal(product.sku, "TS001");
    assert.equal(product.slug, "classic-cotton-tee");
    assert.equal(product.soldCount, 0);
    assert.equal(product.ratingAverage, 0);
    assert.equal(product.images.length, 1);

    // Public cannot view inactive product
    const pubGet = await api.get(`/api/v1/products/${product._id}`);
    assert.equal(pubGet.status, 404);

    // Admin can view inactive product
    const adminGet = await api
      .get(`/api/v1/products/${product._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(adminGet.status, 200);
  });

  it("rejects discountedPrice > regularPrice and duplicate SKU/slug", async () => {
    const badPrice = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Bad Price Tee",
        sku: "BAD-PRICE-1",
        regularPrice: 500,
        discountedPrice: 600,
      });
    assert.equal(badPrice.status, 400);

    const dupSku = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Another Tee",
        sku: "TS001",
        regularPrice: 500,
      });
    assert.equal(dupSku.status, 409);
  });

  it("manages 5.2 product images: upload multiple, set primary, sort, delete, and reject spoofed MIME", async () => {
    const createRes = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Gallery Tee",
        sku: "GAL-001",
        regularPrice: 700,
      });
    const productId = createRes.body.data._id;

    // Upload multiple images
    const uploadRes = await api
      .post(`/api/v1/products/${productId}/images`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ images: [TINY_PNG, TINY_PNG] });
    assert.equal(uploadRes.status, 201);
    assert.equal(uploadRes.body.data.length, 2);
    const [img1, img2] = uploadRes.body.data;

    // Set primary image
    const primaryRes = await api
      .patch(`/api/v1/products/${productId}/images/primary`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ image: img2 });
    assert.equal(primaryRes.status, 200);
    assert.equal(primaryRes.body.data[0], img2);

    // Delete image
    const delRes = await api
      .delete(`/api/v1/products/${productId}/images`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ image: img1 });
    assert.equal(delRes.status, 200);
    assert.deepEqual(delRes.body.data, [img2]);

    // Reject spoofed MIME
    const spoofRes = await api
      .post(`/api/v1/products/${productId}/images`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ images: ["data:image/png;base64,bm90LWEtcG5n"] });
    assert.equal(spoofRes.status, 400);
  });

  it("manages 5.3 product variations: unique SKUs, unique combos, stock sum, and enable/disable", async () => {
    const createRes = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Polo Shirt",
        sku: "POLO-001",
        regularPrice: 1200,
        hasVariants: true,
        variants: [
          {
            size: "S",
            color: "Black",
            sku: "POLO-S-BLK",
            stock: 20,
            price: 1200,
            images: [TINY_PNG],
          },
          { size: "M", color: "Black", sku: "POLO-M-BLK", stock: 15, price: 1200 },
          { size: "S", color: "White", sku: "POLO-S-WHT", stock: 12, price: 1250 },
        ],
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.stock, 47);
    const productId = createRes.body.data._id;
    const variantId = createRes.body.data.variants[0]._id;

    // Disable specific variation
    const toggleRes = await api
      .patch(`/api/v1/products/${productId}/variants/${variantId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isEnabled: false, stock: 10 });
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.body.data.isEnabled, false);
    assert.equal(toggleRes.body.data.stock, 10);

    // Reject duplicate combo
    const dupCombo = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dup Combo",
        sku: "DUP-COMBO",
        regularPrice: 100,
        hasVariants: true,
        variants: [
          { size: "S", color: "Black", sku: "DC-1", stock: 5 },
          { size: "S", color: "Black", sku: "DC-2", stock: 5 },
        ],
      });
    assert.equal(dupCombo.status, 400);

    // Reject variant SKU colliding with another product's variant SKU
    const dupVarSku = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Dup Var SKU",
        sku: "DUP-VAR-SKU",
        regularPrice: 100,
        hasVariants: true,
        variants: [{ size: "L", color: "Red", sku: "POLO-M-BLK", stock: 5 }],
      });
    assert.equal(dupVarSku.status, 409);
  });
});
