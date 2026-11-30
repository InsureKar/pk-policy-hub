import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, teams, userRoles } from "@/db/schema";

export type UserRole = "admin" | "management" | "team_lead" | "do";

export interface AuthenticatedSession {
  clerkUserId: string;
  profileId: string;
  role: UserRole;
  teamId: string | null;
  email: string;
  fullName: string;
}

export interface ServerVisibilityScope {
  all: boolean;
  role: UserRole;
  profileId: string;
  teamId: string | null;
  /** Team IDs led by this user when role === 'team_lead' */
  ledTeamIds: string[];
}

/**
 * Resolves the authenticated Clerk session against PostgreSQL directly
 * (never trusting stale JWT claims alone for high-risk actions) with a
 * Just-In-Time (JIT) profile lookup/upsert to eliminate Svix webhook races.
 */
export async function requireSession(): Promise<AuthenticatedSession> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error("Unauthorized: Authentication required");
  }

  let profile = await db.query.profiles.findFirst({
    where: eq(profiles.clerkUserId, userId),
    with: { roles: true },
  });

  // JIT fallback if Svix webhook hasn't created/linked the profile yet
  if (!profile) {
    const clerkUser = await currentUser();
    const email = clerkUser?.emailAddresses?.[0]?.emailAddress;
    if (!email) {
      throw new Error("Unauthorized: User email not found in session");
    }

    const existingByEmail = await db.query.profiles.findFirst({
      where: eq(profiles.email, email),
      with: { roles: true },
    });

    if (existingByEmail) {
      await db
        .update(profiles)
        .set({ clerkUserId: userId, updatedAt: new Date() })
        .where(eq(profiles.id, existingByEmail.id));
      profile = { ...existingByEmail, clerkUserId: userId };
    } else {
      const newProfileId = crypto.randomUUID();
      const fullName =
        [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") ||
        email;
      await db.insert(profiles).values({
        id: newProfileId,
        clerkUserId: userId,
        email,
        fullName,
      });
      await db.insert(userRoles).values({
        userId: newProfileId,
        role: "do",
      });
      profile = await db.query.profiles.findFirst({
        where: eq(profiles.id, newProfileId),
        with: { roles: true },
      });
    }
  }

  if (!profile) {
    throw new Error("Unauthorized: Profile record could not be resolved");
  }

  if (profile.isLocked) {
    throw new Error(
      "Forbidden: Your account has been locked by an administrator.",
    );
  }

  const primaryRole = (profile.roles?.[0]?.role as UserRole) ?? "do";

  return {
    clerkUserId: userId,
    profileId: profile.id,
    role: primaryRole,
    teamId: profile.teamId ?? null,
    email: profile.email,
    fullName: profile.fullName,
  };
}

/** 1. Admin only (user CRUD, team CRUD, permissions, master data deletion) */
export async function assertAdmin(): Promise<AuthenticatedSession> {
  const session = await requireSession();
  if (session.role !== "admin") {
    throw new Error("Forbidden: Super Admin access required");
  }
  return session;
}

/**
 * Enforces the client's strict Master Data rule:
 * Management CANNOT delete master data (insurance companies, types, deal stages, lead sources).
 */
export async function assertCanDeleteMasterData(): Promise<AuthenticatedSession> {
  const session = await requireSession();
  if (session.role !== "admin") {
    throw new Error(
      "Forbidden: Management and subordinate roles cannot delete master data.",
    );
  }
  return session;
}

/** 2. Admin or Management (reports, income analytics, global dashboards, referral bulk upload & partner assign) */
export async function assertManagementOrAdmin(): Promise<AuthenticatedSession> {
  const session = await requireSession();
  if (session.role !== "admin" && session.role !== "management") {
    throw new Error("Forbidden: Management or Admin access required");
  }
  return session;
}

/** 3. Team Lead or above (scoped strictly to own team when role === 'team_lead') */
export async function assertTeamLeadOrAbove(
  targetTeamId?: string,
): Promise<AuthenticatedSession> {
  const session = await requireSession();
  if (session.role === "admin" || session.role === "management") {
    return session;
  }
  if (session.role === "team_lead") {
    if (targetTeamId && session.teamId !== targetTeamId) {
      const ledTeam = await db.query.teams.findFirst({
        where: eq(teams.leadId, session.profileId),
      });
      if (!ledTeam || ledTeam.id !== targetTeamId) {
        throw new Error(
          "Forbidden: Team Leads may only access or assign within their own team.",
        );
      }
    }
    return session;
  }
  throw new Error("Forbidden: Supervisory access required");
}

/**
 * Resolves the authoritative server-side visibility scope for Drizzle DAL queries.
 */
export async function getServerVisibilityScope(): Promise<ServerVisibilityScope> {
  const session = await requireSession();

  if (session.role === "admin" || session.role === "management") {
    return {
      all: true,
      role: session.role,
      profileId: session.profileId,
      teamId: session.teamId,
      ledTeamIds: [],
    };
  }

  if (session.role === "team_lead") {
    const ledTeams = await db.query.teams.findMany({
      where: eq(teams.leadId, session.profileId),
      columns: { id: true },
    });
    const ledTeamIds = Array.from(
      new Set([
        ...ledTeams.map((t) => t.id),
        ...(session.teamId ? [session.teamId] : []),
      ]),
    );

    return {
      all: false,
      role: "team_lead",
      profileId: session.profileId,
      teamId: session.teamId,
      ledTeamIds,
    };
  }

  return {
    all: false,
    role: "do",
    profileId: session.profileId,
    teamId: session.teamId,
    ledTeamIds: [],
  };
}
