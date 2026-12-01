import { NextResponse } from "next/server";

const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/admin/installation"]);

export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  // This readable hint is only for navigation; the API and AdminShell enforce actual access.
  if (PUBLIC_ADMIN_PATHS.has(pathname) || request.cookies.get("ll_admin_hint")?.value === "1") {
    return NextResponse.next();
  }

  const loginUrl = new URL("/admin/login", request.url);
  loginUrl.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*"],
};
