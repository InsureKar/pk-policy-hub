import { pgTable, uuid, text, date, timestamp, index } from "drizzle-orm/pg-core";
import { profiles, teams } from "./auth";

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clientCode: text("client_code"),
    clientType: text("client_type").notNull().default("corporate"),
    companyName: text("company_name").notNull(),
    fullName: text("full_name"),
    cnic: text("cnic"),
    ntn: text("ntn"),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    city: text("city"),
    industry: text("industry"),
    dateOfBirth: date("date_of_birth"),
    existingInsuranceCompany: text("existing_insurance_company"),
    pocName: text("poc_name"),
    pocNumber: text("poc_number"),
    pocEmail: text("poc_email"),
    pocDesignation: text("poc_designation"),
    pocDepartment: text("poc_department"),
    pocAddress: text("poc_address"),
    notes: text("notes"),
    doId: uuid("do_id").references(() => profiles.id, { onDelete: "set null" }),
    teamLeadId: uuid("team_lead_id").references(() => profiles.id, {
      onDelete: "set null",
    }),
    teamId: uuid("team_id").references(() => teams.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("idx_clients_do_id").on(table.doId),
    index("idx_clients_team_id").on(table.teamId),
    index("idx_clients_phone").on(table.phone),
    index("idx_clients_cnic").on(table.cnic),
  ],
);
