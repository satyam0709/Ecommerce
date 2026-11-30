/**
 * Phase 0 – Permission-matrix test helper.
 *
 * For every route in the route map, verifies:
 *   • Unauthenticated → 401
 *   • Roles that should be denied → 401 or 403
 *   • Roles that should be allowed → NOT 401/403
 *
 * Usage:
 *   import { runPermissionMatrix } from "./permissionMatrix.js";
 *
 *   runPermissionMatrix(ROUTE_MAP, users);
 *
 * Where ROUTE_MAP is an array of:
 *   { method, path, body?, allowed: ["superadmin", "manager", ...], denied: ["customerA", ...] }
 *
 * And `users` is the object returned by seedTestUsers().
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { api, authHeader } from "../setup/harness.js";

/**
 * Runs a permission matrix test suite against the given route map.
 *
 * @param {string} suiteName – Name for the test suite
 * @param {Array<{
 *   method: "get"|"post"|"patch"|"put"|"delete",
 *   path: string,
 *   body?: object,
 *   allowed: string[],
 *   denied: string[],
 *   description?: string,
 * }>} routes
 * @param {Record<string, {user: any, token: string}>} users
 */
export function runPermissionMatrix(suiteName, routes, users) {
  describe(`Permission matrix: ${suiteName}`, () => {
    for (const route of routes) {
      const label = route.description ?? `${route.method.toUpperCase()} ${route.path}`;

      it(`${label} → unauthenticated should be 401`, async () => {
        const res = await api[route.method](route.path).send(route.body ?? {});
        assert.equal(res.status, 401, `Expected 401, got ${res.status}`);
      });

      for (const roleKey of route.denied) {
        it(`${label} → ${roleKey} should be denied (401 or 403)`, async () => {
          const userEntry = users[roleKey];
          if (!userEntry) {
            throw new Error(`Unknown user key "${roleKey}" in denied list`);
          }
          const res = await api[route.method](route.path)
            .set("Authorization", authHeader(userEntry.token))
            .send(route.body ?? {});
          assert.ok(
            res.status === 401 || res.status === 403,
            `Expected 401 or 403 for ${roleKey}, got ${res.status}`,
          );
        });
      }

      for (const roleKey of route.allowed) {
        it(`${label} → ${roleKey} should be allowed (not 401/403)`, async () => {
          const userEntry = users[roleKey];
          if (!userEntry) {
            throw new Error(`Unknown user key "${roleKey}" in allowed list`);
          }
          const res = await api[route.method](route.path)
            .set("Authorization", authHeader(userEntry.token))
            .send(route.body ?? {});
          assert.ok(
            res.status !== 401 && res.status !== 403,
            `Expected access for ${roleKey}, got ${res.status}: ${res.body?.message ?? ""}`,
          );
        });
      }
    }
  });
}
