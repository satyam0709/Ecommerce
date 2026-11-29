import assert from "node:assert/strict";
import test from "node:test";
import { verifyGoogleIdToken } from "../src/services/google-auth.js";

const validProfile = {
  sub: "google-subject",
  email: "Customer@Example.com",
  email_verified: "true",
  aud: "configured-client-id",
  iss: "https://accounts.google.com",
  name: "Customer",
};

function response(profile, ok = true) {
  return { ok, json: async () => profile };
}

test("Google sign-in requires a verified token for this client", async () => {
  const profile = await verifyGoogleIdToken("signed-id-token", "configured-client-id", async () =>
    response(validProfile),
  );
  assert.deepEqual(profile, {
    googleId: "google-subject",
    email: "customer@example.com",
    name: "Customer",
  });
});

test("Google sign-in rejects tokens issued to another client", async () => {
  await assert.rejects(
    verifyGoogleIdToken("signed-id-token", "configured-client-id", async () =>
      response({ ...validProfile, aud: "different-client-id" }),
    ),
    { statusCode: 401 },
  );
});

test("Google sign-in rejects unverified email addresses", async () => {
  await assert.rejects(
    verifyGoogleIdToken("signed-id-token", "configured-client-id", async () =>
      response({ ...validProfile, email_verified: "false" }),
    ),
    { statusCode: 401 },
  );
});

test("Google sign-in fails closed when no client ID is configured", async () => {
  let fetchCalled = false;
  await assert.rejects(
    verifyGoogleIdToken("signed-id-token", "", async () => {
      fetchCalled = true;
      return response(validProfile);
    }),
    { statusCode: 503 },
  );
  assert.equal(fetchCalled, false);
});
