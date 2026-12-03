import "../setup/env.js";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { io as ioc } from "socket.io-client";
import { startDatabase, stopDatabase } from "../setup/db.js";
import { api, app } from "../setup/harness.js";
import { seedRoleAccounts } from "../../src/lib/seed.js";
import { initRealtime } from "../../src/lib/realtime.js";

describe("Role Credentials, RBAC, and Realtime (Admin, Staff, User)", () => {
  let httpServer;
  let baseUrl;
  let adminToken;
  let staffToken;
  let userToken;

  before(async () => {
    await startDatabase();
    await seedRoleAccounts({
      admin: { email: "admin@loomline.test", password: "AdminPassword123!", name: "Admin One" },
      staff: { email: "staff@loomline.test", password: "StaffPassword123!", name: "Staff One" },
      user: { email: "user@loomline.test", password: "UserPassword123!", name: "User One" },
    });

    httpServer = createServer(app);
    initRealtime(httpServer);
    await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const addr = httpServer.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => httpServer.close(resolve));
    await stopDatabase();
  });

  it("authenticates Admin, Staff, and User through their respective login endpoints", async () => {
    const adminLogin = await api
      .post("/api/v1/auth/admin/login")
      .send({ email: "admin@loomline.test", password: "AdminPassword123!" });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.data.user.role, "superadmin");
    adminToken = adminLogin.body.data.accessToken;

    const staffLogin = await api
      .post("/api/v1/auth/admin/login")
      .send({ email: "staff@loomline.test", password: "StaffPassword123!" });
    assert.equal(staffLogin.status, 200);
    assert.equal(staffLogin.body.data.user.role, "staff");
    staffToken = staffLogin.body.data.accessToken;

    const userLogin = await api
      .post("/api/v1/auth/login")
      .send({ email: "user@loomline.test", password: "UserPassword123!" });
    assert.equal(userLogin.status, 200);
    assert.equal(userLogin.body.data.user.role, "customer");
    userToken = userLogin.body.data.accessToken;

    // Customer cannot log in via admin login
    const custAdminLogin = await api
      .post("/api/v1/auth/admin/login")
      .send({ email: "user@loomline.test", password: "UserPassword123!" });
    assert.equal(custAdminLogin.status, 403);
  });

  it("enforces RBAC boundaries across Admin, Staff, and User", async () => {
    const adminCreate = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Role Test Tee", sku: "ROLE-TEE-1", regularPrice: 499 });
    assert.equal(adminCreate.status, 201);

    const userCreate = await api
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ name: "User Blocked Tee", sku: "ROLE-TEE-2", regularPrice: 499 });
    assert.equal(userCreate.status, 403);

    const staffOrders = await api
      .get("/api/v1/orders")
      .set("Authorization", `Bearer ${staffToken}`);
    assert.equal(staffOrders.status, 200);
  });

  it("connects Admin, Staff, and User to Socket.IO realtime with valid tokens", async () => {
    for (const token of [adminToken, staffToken, userToken]) {
      const socket = ioc(baseUrl, {
        auth: { token },
        transports: ["websocket"],
      });
      await new Promise((resolve, reject) => {
        socket.once("connect", resolve);
        socket.once("connect_error", reject);
      });
      assert.equal(socket.connected, true);
      socket.disconnect();
    }
  });
});
