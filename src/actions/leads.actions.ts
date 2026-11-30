"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { clients, leadBatches, profiles, referralLeads } from "@/db/schema";
import {
  assertManagementOrAdmin,
  assertTeamLeadOrAbove,
  requireSession,
} from "@/lib/rbac";
import { safeActionHandler } from "@/lib/safe-action";
import { validateAndDeduplicateLeadRows } from "@/lib/services/referral-lead.service";

const UploadBatchSchema = z.object({
  fileName: z.string().min(1),
  rows: z.array(z.record(z.unknown())).min(1, "Validation: At least one row is required"),
});

const AssignToTeamLeadSchema = z.object({
  leadIds: z.array(z.string().uuid()).min(1, "Validation: Select at least one lead"),
  teamLeadId: z.string().uuid("Validation: Select a valid Team Lead"),
});

const AssignToDoSchema = z.object({
  leadIds: z.array(z.string().uuid()).min(1, "Validation: Select at least one lead"),
  doId: z.string().uuid("Validation: Select a valid DO"),
});

/**
 * Step 1: Bulk upload referral leads (Admin & Management only).
 */
export async function uploadReferralLeadsBatchAction(
  input: z.infer<typeof UploadBatchSchema>,
) {
  return safeActionHandler(async () => {
    const session = await assertManagementOrAdmin();
    const parsed = UploadBatchSchema.parse(input);

    const { validRows, invalidRows } = validateAndDeduplicateLeadRows(parsed.rows);
    if (validRows.length === 0) {
      throw new Error(
        `Validation: All ${parsed.rows.length} rows failed validation (${invalidRows[0]?.reason ?? "invalid format"}).`,
      );
    }

    const batchNumber = `REF-${Date.now().toString().slice(-8)}`;

    const [batch] = await db
      .insert(leadBatches)
      .values({
        batchNumber,
        uploadedBy: session.clerkUserId,
        totalRecords: parsed.rows.length,
        validRecords: validRows.length,
        failedRecords: invalidRows.length,
        fileName: parsed.fileName,
      })
      .returning();

    await db.insert(referralLeads).values(
      validRows.map((row) => ({
        batchId: batch.id,
        referralPartnerName: row.referralPartnerName,
        clientName: row.clientName,
        phone: row.phone,
        email: row.email || null,
        nationalIdCnic: row.nationalIdCnic || null,
        estimatedPremium: row.estimatedPremium || null,
        notes: row.notes || null,
        status: "unassigned" as const,
      })),
    );

    revalidatePath("/leads/referral");
    return {
      batchNumber: batch.batchNumber,
      insertedCount: validRows.length,
      skippedCount: invalidRows.length,
      errors: invalidRows.slice(0, 10),
    };
  });
}

/**
 * Step 2 (Tier-1 Assignment): Admin / Management assigns referral leads to any Team Lead.
 */
export async function assignLeadsToTeamLeadAction(
  input: z.infer<typeof AssignToTeamLeadSchema>,
) {
  return safeActionHandler(async () => {
    const session = await assertManagementOrAdmin();
    const parsed = AssignToTeamLeadSchema.parse(input);

    const tlProfile = await db.query.profiles.findFirst({
      where: eq(profiles.id, parsed.teamLeadId),
    });
    if (!tlProfile) {
      throw new Error("Validation: Target Team Lead profile not found.");
    }

    await db
      .update(referralLeads)
      .set({
        assignedTeamLeadId: tlProfile.id,
        assignedTeamId: tlProfile.teamId,
        assignedByAdminId: session.clerkUserId,
        assignedAt: new Date(),
        status: "assigned_to_team",
        updatedAt: new Date(),
      })
      .where(inArray(referralLeads.id, parsed.leadIds));

    revalidatePath("/leads/referral");
    return { assignedCount: parsed.leadIds.length, teamLeadName: tlProfile.fullName };
  });
}

/**
 * Step 3 (Tier-2 Assignment): Team Lead assigns their team's referral leads to a subordinate DO.
 */
export async function assignLeadsToDoAction(
  input: z.infer<typeof AssignToDoSchema>,
) {
  return safeActionHandler(async () => {
    const session = await assertTeamLeadOrAbove();
    const parsed = AssignToDoSchema.parse(input);

    const doProfile = await db.query.profiles.findFirst({
      where: eq(profiles.id, parsed.doId),
    });
    if (!doProfile) {
      throw new Error("Validation: Target DO profile not found.");
    }

    // Team Leads may only assign to DOs inside their own team
    if (
      session.role === "team_lead" &&
      session.teamId &&
      doProfile.teamId !== session.teamId
    ) {
      throw new Error(
        "Forbidden: Team Leads can only assign leads to DOs in their own team.",
      );
    }

    const whereClause =
      session.role === "team_lead"
        ? and(
            inArray(referralLeads.id, parsed.leadIds),
            eq(referralLeads.assignedTeamLeadId, session.profileId),
          )
        : inArray(referralLeads.id, parsed.leadIds);

    await db
      .update(referralLeads)
      .set({
        assignedDoId: doProfile.id,
        assignedByTlId: session.clerkUserId,
        assignedAt: new Date(),
        status: "assigned_to_do",
        updatedAt: new Date(),
      })
      .where(whereClause);

    revalidatePath("/leads/referral");
    return { assignedCount: parsed.leadIds.length, doName: doProfile.fullName };
  });
}

/**
 * Step 4: Assigned DO converts a referral lead into a Client record.
 */
export async function convertReferralLeadToClientAction(leadId: string) {
  return safeActionHandler(async () => {
    const session = await requireSession();
    const validId = z.string().uuid().parse(leadId);

    const lead = await db.query.referralLeads.findFirst({
      where: eq(referralLeads.id, validId),
    });

    if (!lead) {
      throw new Error("Validation: Referral lead not found.");
    }

    if (
      session.role === "do" &&
      lead.assignedDoId !== session.profileId
    ) {
      throw new Error("Forbidden: You may only convert leads assigned to you.");
    }

    const [createdClient] = await db
      .insert(clients)
      .values({
        clientType: "individual",
        companyName: lead.clientName,
        fullName: lead.clientName,
        phone: lead.phone,
        email: lead.email,
        cnic: lead.nationalIdCnic,
        notes: `Referral Partner: ${lead.referralPartnerName}${lead.notes ? ` | ${lead.notes}` : ""}`,
        doId: lead.assignedDoId ?? session.profileId,
        teamLeadId: lead.assignedTeamLeadId,
        teamId: lead.assignedTeamId ?? session.teamId,
        createdBy: session.profileId,
      })
      .returning();

    await db
      .update(referralLeads)
      .set({
        status: "converted",
        convertedClientId: createdClient.id,
        updatedAt: new Date(),
      })
      .where(eq(referralLeads.id, lead.id));

    revalidatePath("/leads/referral");
    revalidatePath("/clients");
    return { clientId: createdClient.id };
  });
}
