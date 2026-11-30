import {
  pgTable,
  uuid,
  text,
  varchar,
  integer,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { referralLeadStatusEnum } from "./enums";
import { profiles, teams } from "./auth";
import { insuranceTypes } from "./master";
import { clients } from "./clients";
import { deals } from "./deals";

/** Tracks bulk CSV/XLSX referral lead uploads */
export const leadBatches = pgTable("lead_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  batchNumber: varchar("batch_number", { length: 64 }).notNull().unique(),
  uploadedBy: text("uploaded_by").notNull(), // Clerk user ID or profile UUID string
  totalRecords: integer("total_records").notNull().default(0),
  validRecords: integer("valid_records").notNull().default(0),
  failedRecords: integer("failed_records").notNull().default(0),
  fileName: text("file_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Referral Leads Pipeline:
 * 1. Uploaded in bulk by Admin / Management
 * 2. Filtered by `referralPartnerName` and assigned to Team Lead
 * 3. Assigned by Team Lead to subordinate DOs
 * 4. Converted by DO into Client + Deal
 */
export const referralLeads = pgTable(
  "referral_leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id").references(() => leadBatches.id, {
      onDelete: "set null",
    }),
    referralPartnerName: varchar("referral_partner_name", {
      length: 255,
    }).notNull(),

    // Lead Contact & Identity
    clientName: varchar("client_name", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 50 }).notNull(),
    email: varchar("email", { length: 255 }),
    nationalIdCnic: varchar("national_id_cnic", { length: 50 }),

    // Insurance Interest
    insuranceTypeId: uuid("insurance_type_id").references(
      () => insuranceTypes.id,
      { onDelete: "set null" },
    ),
    estimatedPremium: numeric("estimated_premium", { precision: 14, scale: 2 }),
    notes: text("notes"),

    // Lifecycle Status
    status: referralLeadStatusEnum("status").notNull().default("unassigned"),

    // Two-Tier Hierarchical Assignment
    assignedTeamId: uuid("assigned_team_id").references(() => teams.id, {
      onDelete: "set null",
    }),
    assignedTeamLeadId: uuid("assigned_team_lead_id").references(
      () => profiles.id,
      { onDelete: "set null" },
    ),
    assignedDoId: uuid("assigned_do_id").references(() => profiles.id, {
      onDelete: "set null",
    }),

    // Audit & Conversion Links
    assignedByAdminId: text("assigned_by_admin_id"),
    assignedByTlId: text("assigned_by_tl_id"),
    assignedAt: timestamp("assigned_at", { withTimezone: true }),
    convertedClientId: uuid("converted_client_id").references(() => clients.id, {
      onDelete: "set null",
    }),
    convertedDealId: uuid("converted_deal_id").references(() => deals.id, {
      onDelete: "set null",
    }),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_referral_leads_partner_status").on(
      table.referralPartnerName,
      table.status,
    ),
    index("idx_referral_leads_team_lead").on(
      table.assignedTeamLeadId,
      table.status,
    ),
    index("idx_referral_leads_assigned_do").on(table.assignedDoId, table.status),
    index("idx_referral_leads_phone").on(table.phone),
    index("idx_referral_leads_cnic").on(table.nationalIdCnic),
    index("idx_referral_leads_batch").on(table.batchId),
  ],
);
