import { NextResponse, type NextRequest } from "next/server";
import { isAuthBypassed } from "@/lib/auth/config";
import { AUTH_COOKIE_NAME } from "@/lib/auth/session-crypto";

const PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/session",
]);

const AUTH_PROBE = "x-auth-probe";

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  if (pathname.startsWith("/_next/")) return true;
  if (pathname === "/favicon.ico") return true;
  return false;
}

async function sessionOk(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return false;
  const url = new URL("/api/auth/session", request.url);
  try {
    const res = await fetch(url, {
      headers: {
        cookie: request.headers.get("cookie") ?? "",
        [AUTH_PROBE]: "1",
      },
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (request.headers.get(AUTH_PROBE) === "1") {
    return NextResponse.next();
  }
  if (isAuthBypassed()) {
    return NextResponse.next();
  }
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const ok = await sessionOk(request);

  if (ok) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "認証が必要です" },
      { status: 401 },
    );
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};