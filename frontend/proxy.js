import { NextResponse } from "next/server";

const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/admin/installation"]);

export function proxy(request) {
  const { pathname, search } = request.nextUrl;

  if (PUBLIC_ADMIN_PATHS.has(pathname)) {
    return NextResponse.next();
  }

  const hasAdminHint = request.cookies.get("ll_admin_hint")?.value === "1";
  if (!hasAdminHint) {
    const loginUrl = new URL("/admin/login", request.url);
    const targetPath = pathname === "/admin" ? "/admin/dashboard" : pathname;
    loginUrl.searchParams.set("next", `${targetPath}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/admin") {
    const dashboardUrl = new URL("/admin/dashboard", request.url);
    dashboardUrl.search = search;
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
