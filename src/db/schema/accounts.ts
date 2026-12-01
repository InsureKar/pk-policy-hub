import {
  pgTable,
  uuid,
  text,
  numeric,
  integer,
  date,
  timestamp,
} from "drizzle-orm/pg-core";
import { payableCategoryEnum } from "./enums";
import { profiles, teams } from "./auth";
import { clients } from "./clients";
import { deals } from "./deals";

export const receivables = pgTable("receivables", {
  id: uuid("id").primaryKey().defaultRandom(),
  receivableNumber: text("receivable_number").notNull(),
  dealId: uuid("deal_id")
    .notNull()
    .references(() => deals.id),
  clientId: uuid("client_id").references(() => clients.id),
  teamId: uuid("team_id").references(() => teams.id),
  assignedDoId: uuid("assigned_do_id"),
  teamLeadId: uuid("team_lead_id").references(() => profiles.id),
  grossPremium: numeric("gross_premium", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  netPremium: numeric("net_premium", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  paidAmount: numeric("paid_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  outstandingAmount: numeric("outstanding_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  installmentCount: integer("installment_count").notNull().default(1),
  firstDueDate: date("first_due_date"),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const invoices = pgTable("invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  invoiceNumber: text("invoice_number").notNull(),
  receivableId: uuid("receivable_id").notNull(),
  dealId: uuid("deal_id").notNull(),
  clientId: uuid("client_id").references(() => clients.id),
  issueDate: date("issue_date").notNull(),
  dueDate: date("due_date"),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  receivableId: uuid("receivable_id").notNull(),
  installmentId: uuid("installment_id"),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  paymentDate: date("payment_date").notNull(),
  paymentMethod: text("payment_method").notNull().default("bank_transfer"),
  transactionReference: text("transaction_reference"),
  receivingBank: text("receiving_bank"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const taxRecords = pgTable("tax_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  taxType: text("tax_type").notNull(),
  dealId: uuid("deal_id").references(() => deals.id),
  clientId: uuid("client_id").references(() => clients.id),
  teamId: uuid("team_id").references(() => teams.id),
  sourceType: text("source_type").notNull().default("deal"),
  baseAmount: numeric("base_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  rate: numeric("rate", { precision: 6, scale: 3 }).notNull().default("0"),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull().default("0"),
  paidAmount: numeric("paid_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  status: text("status").notNull().default("unpaid"),
  periodDate: date("period_date").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const payables = pgTable("payables", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: payableCategoryEnum("category").notNull(),
  payeeProfileId: uuid("payee_profile_id").references(() => profiles.id),
  payeeName: text("payee_name"),
  dealId: uuid("deal_id").references(() => deals.id),
  description: text("description"),
  originalAmount: numeric("original_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  paidAmount: numeric("paid_amount", { precision: 14, scale: 2 })
    .notNull()
    .default("0"),
  outstandingAmount: numeric("outstanding_amount", { precision: 14, scale: 2 }),
  dueDate: date("due_date"),
  paymentDate: date("payment_date"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
