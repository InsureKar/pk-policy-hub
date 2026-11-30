"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import Decimal from "decimal.js";
import { z } from "zod";
import { db } from "@/db";
import { appSettings, deals, profiles } from "@/db/schema";
import { getServerVisibilityScope, requireSession } from "@/lib/rbac";
import { safeActionHandler } from "@/lib/safe-action";

const MoneyStringSchema = z
  .string()
  .regex(/^\d+(\.\d{1,4})?$/, "Validation: Invalid currency format");

const CreateDealSchema = z.object({
  submissionKey: z.string().min(8, "Validation: Stable submission key required"),
  dealType: z.enum(["fresh", "renewal"]).default("fresh"),
  clientId: z.string().uuid("Validation: Invalid client ID"),
  stageId: z.string().uuid("Validation: Invalid stage ID"),
  insuranceCompanyId: z.string().uuid().optional().nullable(),
  insuranceTypeId: z.string().uuid().optional().nullable(),
  sourceId: z.string().uuid().optional().nullable(),
  assignedDoId: z.string().uuid().optional().nullable(),
  grossPremium: MoneyStringSchema,
  netPremium: MoneyStringSchema,
  commissionPercentage: MoneyStringSchema.default("0"),
  marketingBudgetPercentage: MoneyStringSchema.default("0"),
  policyNumber: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

const UpdateDealStageSchema = z.object({
  dealId: z.string().uuid("Validation: Invalid deal ID"),
  stageId: z.string().uuid("Validation: Invalid stage ID"),
});

/**
 * Idempotent deal creation with immutable base_percentage snapshotting
 * (preserving Bug #2 parity & submission_key deduplication).
 */
export async function createDealAction(
  input: z.infer<typeof CreateDealSchema>,
) {
  return safeActionHandler(async () => {
    const session = await requireSession();
    const parsed = CreateDealSchema.parse(input);

    // 1. Check idempotency key first
    const existing = await db.query.deals.findFirst({
      where: eq(deals.submissionKey, parsed.submissionKey),
    });
    if (existing) {
      return existing;
    }

    // 2. Determine originating DO and supervisory Team Lead
    const assignedDoId =
      session.role === "do"
        ? session.profileId
        : (parsed.assignedDoId ?? session.profileId);

    const doProfile = await db.query.profiles.findFirst({
      where: eq(profiles.id, assignedDoId),
      with: { team: true },
    });

    // 3. Snapshot base_percentage immutably at deal creation
    const baseSetting = await db.query.appSettings.findFirst({
      where: eq(appSettings.key, "tagged_premium_base_percentage"),
    });
    const basePct = new Decimal(baseSetting?.value ?? "13");
    const netDec = new Decimal(parsed.netPremium);
    const taggedDec = netDec.times(basePct.div(100));

    const dealNumber = `IB-${Date.now().toString().slice(-6)}`;

    const [created] = await db
      .insert(deals)
      .values({
        dealNumber,
        submissionKey: parsed.submissionKey,
        dealType: parsed.dealType,
        clientId: parsed.clientId,
        stageId: parsed.stageId,
        insuranceCompanyId: parsed.insuranceCompanyId ?? null,
        insuranceTypeId: parsed.insuranceTypeId ?? null,
        sourceId: parsed.sourceId ?? null,
        assignedDoId,
        teamId: doProfile?.teamId ?? session.teamId,
        teamLeadId: doProfile?.team?.leadId ?? null,
        grossPremium: new Decimal(parsed.grossPremium).toFixed(2),
        netPremium: netDec.toFixed(2),
        basePercentage: basePct.toFixed(4),
        taggedPremium: taggedDec.toFixed(2),
        commissionPercentage: new Decimal(parsed.commissionPercentage).toFixed(4),
        marketingBudgetPercentage: new Decimal(
          parsed.marketingBudgetPercentage,
        ).toFixed(4),
        policyNumber: parsed.policyNumber ?? null,
        notes: parsed.notes ?? null,
        createdBy: session.profileId,
      })
      .returning();

    revalidatePath("/deals");
    revalidatePath("/dashboard");
    return created;
  });
}

export async function updateDealStageAction(
  input: z.infer<typeof UpdateDealStageSchema>,
) {
  return safeActionHandler(async () => {
    const scope = await getServerVisibilityScope();
    const parsed = UpdateDealStageSchema.parse(input);

    const whereClause =
      scope.all
        ? eq(deals.id, parsed.dealId)
        : scope.role === "team_lead" && scope.teamId
          ? and(eq(deals.id, parsed.dealId), eq(deals.teamId, scope.teamId))
          : and(
              eq(deals.id, parsed.dealId),
              eq(deals.assignedDoId, scope.profileId),
            );

    const [updated] = await db
      .update(deals)
      .set({ stageId: parsed.stageId, updatedAt: new Date() })
      .where(whereClause)
      .returning();

    if (!updated) {
      throw new Error("Forbidden: Deal not found or access denied.");
    }

    revalidatePath("/deals");
    revalidatePath("/dashboard");
    return updated;
  });
}
