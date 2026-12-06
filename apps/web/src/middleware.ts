import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED = ["/sell", "/account", "/orders", "/checkout"];

export function middleware(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  const pathname = req.nextUrl.pathname;
  const isProtected = PROTECTED.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  if (isProtected && !token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/sell/:path*", "/account/:path*", "/orders/:path*", "/checkout/:path*"],
};
