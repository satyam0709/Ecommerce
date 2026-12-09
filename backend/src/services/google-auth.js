import { AppError } from "../lib/AppError.js";

export async function verifyGoogleIdToken(idToken, clientId, fetchImpl = fetch) {
  if (!clientId) {
    throw new AppError("Google sign-in is not configured", 503, { code: "OAUTH_NOT_CONFIGURED" });
  }

  let response;
  try {
    response = await fetchImpl(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: AbortSignal.timeout(5000) },
    );
  } catch (error) {
    throw new AppError("Google sign-in is temporarily unavailable", 503, {
      code: "OAUTH_PROVIDER_UNAVAILABLE",
      cause: error,
    });
  }

  if (!response.ok) {
    throw AppError.unauthorized("Invalid Google credential");
  }

  const profile = await response.json();
  if (
    !profile.sub ||
    !profile.email ||
    profile.aud !== clientId ||
    !["accounts.google.com", "https://accounts.google.com"].includes(profile.iss) ||
    ![true, "true"].includes(profile.email_verified)
  ) {
    throw AppError.unauthorized("Invalid Google credential");
  }

  let avatar = "";
  if (typeof profile.picture === "string" && profile.picture.length <= 2048) {
    try {
      const picture = new URL(profile.picture);
      if (
        picture.protocol === "https:" &&
        (picture.hostname === "googleusercontent.com" ||
          picture.hostname.endsWith(".googleusercontent.com"))
      ) {
        avatar = picture.href;
      }
    } catch {
      avatar = "";
    }
  }

  return {
    googleId: profile.sub,
    email: String(profile.email).toLowerCase(),
    name:
      (typeof profile.name === "string" ? profile.name.trim().slice(0, 120) : "") ||
      String(profile.email).split("@")[0],
    avatar,
  };
}
