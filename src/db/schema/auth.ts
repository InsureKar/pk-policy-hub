import {
  pgTable,
  uuid,
  text,
  boolean,
  numeric,
  date,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { appRoleEnum } from "./enums";

export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  location: text("location").notNull().default(""),
  leadId: uuid("lead_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    /** Maps Clerk Headless Auth User ID (`user_2...`) to internal profile UUID */
    clerkUserId: text("clerk_user_id"),
    email: text("email").notNull(),
    fullName: text("full_name").notNull().default(""),
    phone: text("phone"),
    department: text("department"),
    designation: text("designation"),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "set null" }),
    commissionSharePercentage: numeric("commission_share_percentage", {
      precision: 7,
      scale: 4,
    })
      .notNull()
      .default("0"),
    monthlySalary: numeric("monthly_salary", { precision: 14, scale: 2 }),
    defaultAllowances: numeric("default_allowances", { precision: 14, scale: 2 }),
    defaultDeductions: numeric("default_deductions", { precision: 14, scale: 2 }),
    salaryTaxPercentage: numeric("salary_tax_percentage", {
      precision: 7,
      scale: 4,
    }),
    employmentStatus: text("employment_status"),
    joiningDate: date("joining_date"),
    isLocked: boolean("is_locked").notNull().default(false),
    mustResetPassword: boolean("must_reset_password").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("idx_profiles_clerk_user_id").on(table.clerkUserId),
    index("idx_profiles_team_id").on(table.teamId),
  ],
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: appRoleEnum("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_user_roles_user_id").on(table.userId)],
);

export const userTargets = pgTable(
  "user_targets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    periodMonth: date("period_month").notNull(),
    targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).notNull(),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_user_targets_user_period").on(table.userId, table.periodMonth),
  ],
);
