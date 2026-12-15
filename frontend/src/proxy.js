import { NextResponse } from "next/server";

const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/admin/installation"]);

export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const hasAdminHint = request.cookies.get("ll_admin_hint")?.value === "1";
  const hasSessionHint = request.cookies.get("ll_has_session")?.value === "1";

  if (PUBLIC_ADMIN_PATHS.has(pathname)) {
    if (pathname === "/admin/login" && hasAdminHint) {
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!hasAdminHint) {
      return NextResponse.redirect(new URL(hasSessionHint ? "/account" : "/", request.url));
    }

    if (pathname === "/admin") {
      const dashboardUrl = new URL("/admin/dashboard", request.url);
      dashboardUrl.search = search;
      return NextResponse.redirect(dashboardUrl);
    }

    return NextResponse.next();
  }

  if (pathname === "/account" || pathname.startsWith("/account/")) {
    if (hasAdminHint) {
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    }
    if (!hasSessionHint) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/account", "/account/:path*"],
};
