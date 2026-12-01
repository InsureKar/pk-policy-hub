import { isNull } from "drizzle-orm";
import { db } from "@/db";
import { clients, dealStages, insuranceCompanies, profiles } from "@/db/schema";
import { getPaginatedDeals } from "@/db/queries/deals.queries";
import { getServerVisibilityScope } from "@/lib/rbac";
import { DealsClient } from "@/components/deals/DealsClient";

export const dynamic = "force-dynamic";

export default async function DealsPage() {
  const scope = await getServerVisibilityScope();

  const [dealsPage, clientRows, companyRows, stageRows, profileRows] =
    await Promise.all([
      getPaginatedDeals(scope, { limit: 100 }),
      db
        .select({
          id: clients.id,
          companyName: clients.companyName,
          fullName: clients.fullName,
          phone: clients.phone,
        })
        .from(clients)
        .where(isNull(clients.deletedAt)),
      db
        .select({ id: insuranceCompanies.id, name: insuranceCompanies.name })
        .from(insuranceCompanies),
      db
        .select({ id: dealStages.id, name: dealStages.name })
        .from(dealStages),
      db
        .select({
          id: profiles.id,
          fullName: profiles.fullName,
          email: profiles.email,
        })
        .from(profiles),
    ]);

  return (
    <DealsClient
      deals={dealsPage.items}
      clientOptions={clientRows.map((c) => ({
        value: c.id,
        label: c.companyName || c.fullName || "Unnamed",
        sublabel: c.phone ?? undefined,
      }))}
      companyOptions={companyRows.map((c) => ({ value: c.id, label: c.name }))}
      stageOptions={stageRows.map((s) => ({ value: s.id, label: s.name }))}
      doOptions={profileRows.map((p) => ({
        value: p.id,
        label: p.fullName || p.email,
        sublabel: p.email,
      }))}
    />
  );
}
