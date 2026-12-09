/**
 * Storefront & product review security, sanitization, home aggregation,
 * and realtime Socket.IO moderation broadcast tests.
 */

import "../setup/env.js";

import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import { io as createClient } from "socket.io-client";
import { createApp } from "../../src/app.js";
import { closeRealtime, initRealtime } from "../../src/lib/realtime.js";
import { Review } from "../../src/models/commerce.js";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { authHeader, seedTestUsers } from "../setup/harness.js";

let httpServer;
let baseUrl;
let app;
let users;

function connectSocket(token) {
  return new Promise((resolve, reject) => {
    const socket = createClient(baseUrl, {
      transports: ["websocket"],
      reconnection: false,
      auth: token ? { token } : {},
    });
    const timer = setTimeout(() => {
      socket.disconnect();
      reject(new Error("Socket connect timeout"));
    }, 5000);
    socket.on("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.on("connect_error", (err) => {
      clearTimeout(timer);
      socket.disconnect();
      reject(err);
    });
  });
}

function waitForEvent(socket, eventName, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for event "${eventName}"`));
    }, timeoutMs);
    socket.once(eventName, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

before(async () => {
  await startDatabase();
  users = await seedTestUsers();
  app = createApp();
  httpServer = createServer(app);
  initRealtime(httpServer, { rateLimitMaxEvents: 20, rateLimitWindowMs: 10_000 });
  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await closeRealtime();
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await stopDatabase();
});

describe("Storefront reviews security & realtime flow", () => {
  let submittedReviewId;

  it("sanitizes storefront review input, forces pending status, and omits PII", async () => {
    const res = await request(app).post("/api/v1/reviews").send({
      name: "<b>Alice Tester</b>",
      email: "alice-private@example.com",
      rating: 5,
      title: "<i>Great studio</i>",
      comment: "Wonderful linen texture <script>alert('xss')</script>",
      status: "approved",
      isVerifiedPurchase: true,
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    const data = res.body.data;
    submittedReviewId = data._id;

    assert.equal(data.productId, null);
    assert.equal(data.status, "pending");
    assert.equal(data.isVerifiedPurchase, false);
    assert.equal(data.name, "Alice Tester");
    assert.equal(data.title, "Great studio");
    assert.equal(data.comment, "Wonderful linen texture");
    assert.equal(Object.hasOwn(data, "email"), false);
    assert.equal(Object.hasOwn(data, "userId"), false);

    const storedReview = await Review.findById(submittedReviewId).lean();
    assert.ok(storedReview);
    assert.equal(storedReview.status, "pending");
    assert.equal(storedReview.email, "alice-private@example.com");
    assert.ok(storedReview.createdAt);

    const adminQueue = await request(app)
      .get("/api/v1/reviews?status=pending")
      .set("Authorization", authHeader(users.superadmin.token));
    assert.equal(adminQueue.status, 200);
    assert.ok(
      adminQueue.body.data.some((review) => String(review._id) === String(submittedReviewId)),
    );

    // Public GET must not expose pending reviews
    const publicList = await request(app).get("/api/v1/reviews");
    assert.equal(publicList.status, 200);
    assert.equal(
      (publicList.body.data || []).some((r) => String(r._id) === String(submittedReviewId)),
      false,
    );
  });

  it("rejects invalid productId query and out-of-range review fields", async () => {
    const badQuery = await request(app).get("/api/v1/reviews?productId=not-a-valid-objectid");
    assert.equal(badQuery.status, 400);

    const badBody = await request(app).post("/api/v1/reviews").send({
      name: "A",
      rating: 6,
      comment: "no",
    });
    assert.equal(badBody.status, 422);
  });

  it("broadcasts review:published and review:removed in real time and exposes stats on /home", async () => {
    const publicSocket = await connectSocket(null);
    try {
      const publishedPromise = waitForEvent(publicSocket, "review:published");
      const approveRes = await request(app)
        .patch(`/api/v1/reviews/${submittedReviewId}`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ status: "approved" });

      assert.equal(approveRes.status, 200);
      const published = await publishedPromise;
      assert.equal(String(published._id), String(submittedReviewId));
      assert.equal(published.name, "Alice Tester");
      assert.equal(published.rating, 5);
      assert.equal(Object.hasOwn(published, "email"), false);
      assert.equal(Object.hasOwn(published, "userId"), false);

      // Verify /home returns approved review without PII and accurate reviewStats
      const homeRes = await request(app).get("/api/v1/home");
      assert.equal(homeRes.status, 200);
      const homeData = homeRes.body.data;
      assert.equal(homeData.reviewStats.total, 1);
      assert.equal(homeData.reviewStats.average, 5);
      const homeReview = homeData.reviews.find(
        (entry) => String(entry._id) === String(submittedReviewId),
      );
      assert.ok(homeReview);
      assert.equal(Object.hasOwn(homeReview, "email"), false);
      assert.equal(Object.hasOwn(homeReview, "userId"), false);

      // Reject emits review:removed
      const removedOnReject = waitForEvent(publicSocket, "review:removed");
      const rejectRes = await request(app)
        .patch(`/api/v1/reviews/${submittedReviewId}`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ status: "rejected" });
      assert.equal(rejectRes.status, 200);
      const rejectedPayload = await removedOnReject;
      assert.equal(String(rejectedPayload.reviewId), String(submittedReviewId));

      const homeAfterReject = await request(app).get("/api/v1/home");
      assert.equal(homeAfterReject.body.data.reviewStats.total, 0);

      // Re-approve then delete also emits review:removed
      await request(app)
        .patch(`/api/v1/reviews/${submittedReviewId}`)
        .set("Authorization", authHeader(users.superadmin.token))
        .send({ status: "approved" });

      const removedOnDelete = waitForEvent(publicSocket, "review:removed");
      const deleteRes = await request(app)
        .delete(`/api/v1/reviews/${submittedReviewId}`)
        .set("Authorization", authHeader(users.superadmin.token));
      assert.equal(deleteRes.status, 200);
      const deletedPayload = await removedOnDelete;
      assert.equal(String(deletedPayload.reviewId), String(submittedReviewId));
      assert.equal(await Review.exists({ _id: submittedReviewId }), null);
    } finally {
      publicSocket.disconnect();
    }
  });
});
