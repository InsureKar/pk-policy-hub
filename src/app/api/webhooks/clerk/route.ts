import { Webhook } from "svix";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, userRoles } from "@/db/schema";

interface ClerkWebhookEvent {
  type: string;
  data: {
    id: string;
    email_addresses?: Array<{ email_address: string }>;
    first_name?: string | null;
    last_name?: string | null;
    public_metadata?: {
      role?: "admin" | "management" | "team_lead" | "do";
      team_id?: string;
    };
  };
}

export async function POST(req: Request) {
  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return new Response("Missing CLERK_WEBHOOK_SECRET", { status: 500 });
  }

  const headerPayload = await headers();
  const svixId = headerPayload.get("svix-id");
  const svixTimestamp = headerPayload.get("svix-timestamp");
  const svixSignature = headerPayload.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) {
    return new Response("Missing Svix verification headers", { status: 400 });
  }

  const body = await req.text();
  const wh = new Webhook(webhookSecret);
  let evt: ClerkWebhookEvent;

  try {
    evt = wh.verify(body, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as unknown as ClerkWebhookEvent;
  } catch (err) {
    console.error("[Clerk Webhook] Signature verification failed:", err);
    return new Response("Invalid webhook signature", { status: 400 });
  }

  const { type, data } = evt;
  const email = data.email_addresses?.[0]?.email_address;
  const fullName = [data.first_name, data.last_name].filter(Boolean).join(" ");

  if (type === "user.created" || type === "user.updated") {
    if (!email) {
      return new Response("OK (no email)", { status: 200 });
    }

    const existing = await db.query.profiles.findFirst({
      where: eq(profiles.clerkUserId, data.id),
    });

    const existingByEmail = existing
      ? existing
      : await db.query.profiles.findFirst({
          where: eq(profiles.email, email),
        });

    if (existingByEmail) {
      await db
        .update(profiles)
        .set({
          clerkUserId: data.id,
          email,
          fullName: fullName || existingByEmail.fullName,
          teamId: data.public_metadata?.team_id ?? existingByEmail.teamId,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, existingByEmail.id));
    } else {
      const profileId = crypto.randomUUID();
      await db.insert(profiles).values({
        id: profileId,
        clerkUserId: data.id,
        email,
        fullName: fullName || email,
        teamId: data.public_metadata?.team_id ?? null,
      });

      await db.insert(userRoles).values({
        userId: profileId,
        role: data.public_metadata?.role ?? "do",
      });
    }
  } else if (type === "user.deleted") {
    await db
      .update(profiles)
      .set({ isLocked: true, updatedAt: new Date() })
      .where(eq(profiles.clerkUserId, data.id));
  }

  return new Response("Webhook processed", { status: 200 });
}
