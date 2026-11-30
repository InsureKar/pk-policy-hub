import { redirect } from "next/navigation";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import {
  dealStages,
  insuranceCompanies,
  insuranceTypes,
  leadSources,
} from "@/db/schema";
import { assertAdmin } from "@/lib/rbac";
import { MasterDataClient } from "@/components/admin/MasterDataClient";

export const dynamic = "force-dynamic";

export default async function MasterDataPage() {
  try {
    await assertAdmin();
  } catch {
    redirect("/dashboard");
  }

  const [companies, types, stages, sources] = await Promise.all([
    db.select().from(insuranceCompanies).orderBy(asc(insuranceCompanies.name)),
    db.select().from(insuranceTypes).orderBy(asc(insuranceTypes.name)),
    db.select().from(dealStages).orderBy(asc(dealStages.sortOrder)),
    db.select().from(leadSources).orderBy(asc(leadSources.name)),
  ]);

  return (
    <MasterDataClient
      companies={companies}
      types={types}
      stages={stages}
      sources={sources}
    />
  );
}
