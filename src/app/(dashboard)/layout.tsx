import { redirect } from "next/navigation";
import { requireSession } from "@/lib/rbac";
import { NextAppShell } from "@/components/layout/NextAppShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let session;
  try {
    session = await requireSession();
  } catch {
    redirect("/sign-in");
  }

  return (
    <NextAppShell
      session={{
        fullName: session.fullName,
        email: session.email,
        role: session.role,
      }}
    >
      {children}
    </NextAppShell>
  );
}
