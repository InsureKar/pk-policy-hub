"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { permissionAuditLog, userPermissions } from "@/db/schema";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { safeActionHandler } from "@/lib/safe-action";

const UpsertPermissionSchema = z.object({
  userId: z.string().uuid("Valid user ID required"),
  permKey: z.string().min(2).max(100),
  level: z.enum(["none", "view", "add", "edit", "full"]),
});

export async function upsertUserPermissionAction(
  input: z.infer<typeof UpsertPermissionSchema>,
) {
  return safeActionHandler(async () => {
    const session = await assertManagementOrAdmin();
    const parsed = UpsertPermissionSchema.parse(input);

    await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: userPermissions.id })
        .from(userPermissions)
        .where(
          and(
            eq(userPermissions.userId, parsed.userId),
            eq(userPermissions.permKey, parsed.permKey),
          ),
        )
        .limit(1);

      if (existing[0]) {
        await tx
          .update(userPermissions)
          .set({ level: parsed.level })
          .where(eq(userPermissions.id, existing[0].id));
      } else {
        await tx.insert(userPermissions).values({
          userId: parsed.userId,
          permKey: parsed.permKey,
          level: parsed.level,
        });
      }

      await tx.insert(permissionAuditLog).values({
        targetUserId: parsed.userId,
        changedBy: session.profileId,
        changeType: "permission_updated",
        details: { permKey: parsed.permKey, level: parsed.level },
      });
    });

    revalidatePath("/permissions");
    return { updated: true };
  });
}
