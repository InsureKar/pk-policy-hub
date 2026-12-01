import "server-only";
import { desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  permissionAuditLog,
  profiles,
  tasks,
  tickets,
  userPermissions,
  userRoles,
} from "@/db/schema";
import type { ServerVisibilityScope } from "@/lib/rbac";

export async function getTasksList(scope: ServerVisibilityScope) {
  const where = scope.all
    ? undefined
    : or(
        eq(tasks.createdBy, scope.profileId),
        eq(tasks.assignedTo, scope.profileId),
      );

  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      priority: tasks.priority,
      status: tasks.status,
      dueDate: tasks.dueDate,
      assigneeName: profiles.fullName,
      createdAt: tasks.createdAt,
    })
    .from(tasks)
    .leftJoin(profiles, eq(tasks.assignedTo, profiles.id))
    .where(where)
    .orderBy(desc(tasks.createdAt))
    .limit(100);
}

export async function getTicketsList(
  scope: ServerVisibilityScope,
  section?: string,
) {
  const scopeWhere = scope.all
    ? undefined
    : scope.role === "team_lead" && scope.ledTeamIds.length > 0
      ? or(
          inArray(tickets.assignedTeamId, scope.ledTeamIds),
          eq(tickets.assignedTo, scope.profileId),
          eq(tickets.createdBy, scope.profileId),
        )
      : or(
          eq(tickets.assignedTo, scope.profileId),
          eq(tickets.createdBy, scope.profileId),
        );

  const sectionWhere =
    section === "mine"
      ? eq(tickets.assignedTo, scope.profileId)
      : scopeWhere;

  return db
    .select({
      id: tickets.id,
      ticketNumber: tickets.ticketNumber,
      subject: tickets.subject,
      department: tickets.department,
      priority: tickets.priority,
      status: tickets.status,
      slaBreached: tickets.slaBreached,
      dueDate: tickets.dueDate,
      assigneeName: profiles.fullName,
      createdAt: tickets.createdAt,
    })
    .from(tickets)
    .leftJoin(profiles, eq(tickets.assignedTo, profiles.id))
    .where(sectionWhere)
    .orderBy(desc(tickets.createdAt))
    .limit(100);
}

export async function getPermissionsOverview() {
  const [rawUsers, perms, auditRows] = await Promise.all([
    db
      .select({
        id: profiles.id,
        fullName: profiles.fullName,
        email: profiles.email,
        role: userRoles.role,
      })
      .from(profiles)
      .leftJoin(userRoles, eq(profiles.id, userRoles.userId))
      .orderBy(profiles.fullName),
    db
      .select({
        id: userPermissions.id,
        userId: userPermissions.userId,
        permKey: userPermissions.permKey,
        level: userPermissions.level,
      })
      .from(userPermissions)
      .orderBy(userPermissions.permKey),
    db
      .select({
        id: permissionAuditLog.id,
        targetUserId: permissionAuditLog.targetUserId,
        changeType: permissionAuditLog.changeType,
        createdAt: permissionAuditLog.createdAt,
      })
      .from(permissionAuditLog)
      .orderBy(desc(permissionAuditLog.createdAt))
      .limit(30),
  ]);

  const users = rawUsers.map((u) => ({
    ...u,
    role: u.role ?? "do",
  }));

  return { users, perms, auditRows };
}
