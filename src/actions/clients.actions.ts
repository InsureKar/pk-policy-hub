"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { clients } from "@/db/schema";
import { getServerVisibilityScope, requireSession } from "@/lib/rbac";
import { safeActionHandler } from "@/lib/safe-action";

const CreateClientSchema = z.object({
  clientType: z.enum(["corporate", "individual"]).default("corporate"),
  companyName: z.string().trim().min(1, "Validation: Company/Client name is required"),
  fullName: z.string().trim().optional().nullable(),
  cnic: z.string().trim().optional().nullable(),
  ntn: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal("")),
  address: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
  industry: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

const UpdateClientDeltaSchema = z.object({
  id: z.string().uuid("Validation: Invalid client ID"),
  changes: CreateClientSchema.partial(),
});

export async function createClientAction(
  input: z.infer<typeof CreateClientSchema>,
) {
  return safeActionHandler(async () => {
    const session = await requireSession();
    const parsed = CreateClientSchema.parse(input);

    const [created] = await db
      .insert(clients)
      .values({
        clientType: parsed.clientType,
        companyName: parsed.companyName,
        fullName: parsed.fullName || null,
        cnic: parsed.cnic || null,
        ntn: parsed.ntn || null,
        phone: parsed.phone || null,
        email: parsed.email || null,
        address: parsed.address || null,
        city: parsed.city || null,
        industry: parsed.industry || null,
        notes: parsed.notes || null,
        doId: session.role === "do" ? session.profileId : null,
        teamId: session.teamId,
        createdBy: session.profileId,
      })
      .returning();

    revalidatePath("/clients");
    return created;
  });
}

/**
 * Edits submit only changed fields while preserving ownership, permissions,
 * and linked deal data (per AGENTS.md).
 */
export async function updateClientDeltaAction(
  input: z.infer<typeof UpdateClientDeltaSchema>,
) {
  return safeActionHandler(async () => {
    const scope = await getServerVisibilityScope();
    const parsed = UpdateClientDeltaSchema.parse(input);

    if (Object.keys(parsed.changes).length === 0) {
      return { updated: false, id: parsed.id };
    }

    const whereClause =
      scope.all
        ? eq(clients.id, parsed.id)
        : scope.role === "team_lead" && scope.teamId
          ? and(eq(clients.id, parsed.id), eq(clients.teamId, scope.teamId))
          : and(eq(clients.id, parsed.id), eq(clients.doId, scope.profileId));

    const [updated] = await db
      .update(clients)
      .set({
        ...parsed.changes,
        updatedAt: new Date(),
      })
      .where(whereClause)
      .returning();

    if (!updated) {
      throw new Error("Forbidden: Client not found or access denied.");
    }

    revalidatePath("/clients");
    return { updated: true, client: updated };
  });
}
