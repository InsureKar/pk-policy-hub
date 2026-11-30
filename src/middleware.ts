import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks(.*)",
]);

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);
const isManagementRoute = createRouteMatcher([
  "/operations/reports(.*)",
  "/operations/performance(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    await auth.protect();
  }

  const { sessionClaims } = await auth();
  const metadata = sessionClaims?.metadata as
    | { role?: string }
    | undefined;
  const role = metadata?.role;

  if (isAdminRoute(req) && role !== "admin") {
    return new Response("Forbidden: Super Admin access required", {
      status: 403,
    });
  }

  if (
    isManagementRoute(req) &&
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
