import {
  pgTable,
  uuid,
  text,
  boolean,
  date,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { profiles } from "./auth";
import { clients } from "./clients";
import { deals } from "./deals";

export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  description: text("description"),
  dueDate: date("due_date"),
  priority: text("priority").notNull().default("medium"),
  status: text("status").notNull().default("open"),
  dealId: uuid("deal_id").references(() => deals.id),
  clientId: uuid("client_id").references(() => clients.id),
  assignedTo: uuid("assigned_to").references(() => profiles.id),
  createdBy: uuid("created_by").notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketNumber: text("ticket_number").notNull(),
  subject: text("subject").notNull(),
  description: text("description"),
  department: text("department").notNull().default("operations"),
  priority: text("priority").notNull().default("medium"),
  status: text("status").notNull().default("new"),
  assignedTo: uuid("assigned_to").references(() => profiles.id),
  assignedTeamId: uuid("assigned_team_id"),
  dueDate: date("due_date"),
  slaDueAt: timestamp("sla_due_at", { withTimezone: true }),
  slaBreached: boolean("sla_breached").notNull().default(false),
  clientId: uuid("client_id").references(() => clients.id),
  dealId: uuid("deal_id").references(() => deals.id),
  createdBy: uuid("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const userPermissions = pgTable("user_permissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  permKey: text("perm_key").notNull(),
  level: text("level").notNull().default("none"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const permissionAuditLog = pgTable("permission_audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  targetUserId: uuid("target_user_id").notNull(),
  changedBy: uuid("changed_by"),
  changeType: text("change_type").notNull(),
  details: jsonb("details"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
