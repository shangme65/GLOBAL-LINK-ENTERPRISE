import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";

export default withAuth(
  function middleware(req) {
    const path = req.nextUrl.pathname;
    const forwardedFor = req.headers.get("x-forwarded-for");
    const ip = forwardedFor?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";

    const isAuth = path.startsWith("/api/auth/");
    const isPublicTracking = path.startsWith("/api/tracking/");
    const isPublicApi = path.startsWith("/api/v1/");
    const isCheckout = path.startsWith("/api/payments/checkout");

    const limit = isAuth ? 10 : isPublicTracking ? 30 : isPublicApi ? 60 : isCheckout ? 20 : null;
    if (limit) {
      const result = checkRateLimit(
        `${ip}:${path.split("/").slice(0, 4).join("/")}`,
        limit,
        60_000
      );

      if (!result.allowed) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((result.resetAt - Date.now()) / 1000)
        );
        return NextResponse.json(
          { error: "Too many requests" },
          {
            status: 429,
            headers: {
              "Retry-After": retryAfterSeconds.toString(),
              "X-RateLimit-Limit": limit.toString(),
              "X-RateLimit-Remaining": "0",
            },
          }
        );
      }
    }

    const token = req.nextauth.token;

    // Check if user is trying to access admin routes (except setup page)
    if (path.startsWith("/admin") && path !== "/admin/setup") {
      // User must be admin
      if (
        token?.role !== "ADMIN" &&
        token?.role !== "OPERATIONS" &&
        token?.role !== "SUPPORT"
      ) {
        return NextResponse.redirect(new URL("/", req.url));
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const path = req.nextUrl.pathname;

        if (
          path.startsWith("/api/auth/") ||
          path.startsWith("/api/tracking/") ||
          path.startsWith("/api/v1/")
        ) {
          return true;
        }
        
        // Admin setup and dashboard are accessible without auth for initialization
        if (path === "/admin/setup" || path === "/admin/dashboard" || path === "/admin") {
          return true;
        }

        // All other protected routes require authentication
        return !!token;
      },
    },
  }
);

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/dashboard/:path*",
    "/admin/setup",
    "/api/auth/:path*",
    "/api/tracking/:path*",
    "/api/v1/:path*",
    "/api/payments/checkout",
  ],
};
