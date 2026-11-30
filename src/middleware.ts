import { clerkMiddleware } from "@clerk/nextjs/server";

const PUBLIC_PREFIXES = ["/sign-in", "/sign-up", "/api/webhooks"];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export default clerkMiddleware(async (auth, req) => {
  const { pathname } = req.nextUrl;

  if (!isPublicPath(pathname)) {
    await auth.protect();
  }

  const { sessionClaims } = await auth();
  const metadata = sessionClaims?.metadata as { role?: string } | undefined;
  const role = metadata?.role;

  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    role !== "admin"
  ) {
    return new Response("Forbidden: Super Admin access required", {
      status: 403,
    });
  }

  if (
    (pathname.startsWith("/operations/reports") ||
      pathname.startsWith("/operations/performance")) &&
    role !== "admin" &&
    role !== "management"
  ) {
    return new Response("Forbidden: Management or Admin access required", {
      status: 403,
    });
  }
});

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
