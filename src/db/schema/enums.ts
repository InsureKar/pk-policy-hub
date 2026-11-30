import { pgEnum } from "drizzle-orm/pg-core";

/** Mirrors existing PostgreSQL enum `app_role` */
export const appRoleEnum = pgEnum("app_role", [
  "admin",
  "management",
  "team_lead",
  "do",
]);

/** Mirrors existing PostgreSQL enum `app_module` */
export const appModuleEnum = pgEnum("app_module", [
  "dashboard",
  "leads",
  "clients",
  "deals",
  "renewals",
  "accounts",
  "operations",
  "reports",
  "admin",
  "settings",
]);

/** Mirrors existing PostgreSQL enum `deal_type` */
export const dealTypeEnum = pgEnum("deal_type", ["fresh", "renewal"]);

/** Mirrors existing PostgreSQL enum `installment_status` */
export const installmentStatusEnum = pgEnum("installment_status", [
  "pending",
  "partial",
  "paid",
  "overdue",
]);

/** Mirrors existing PostgreSQL enum `invoice_status` */
export const invoiceStatusEnum = pgEnum("invoice_status", [
  "draft",
  "pending_approval",
  "approved",
  "rejected",
  "sent",
]);

/** Mirrors existing PostgreSQL enum `line_of_business` */
export const lineOfBusinessEnum = pgEnum("line_of_business", [
  "group_health",
  "motor",
  "marine",
  "travel",
  "fire",
  "misc",
]);

/** Mirrors existing PostgreSQL enum `payable_category` */
export const payableCategoryEnum = pgEnum("payable_category", [
  "commission",
  "b2b_commission",
]);

/** Mirrors existing PostgreSQL enum `policy_type_kind` */
export const policyTypeKindEnum = pgEnum("policy_type_kind", [
  "single",
  "multiple",
]);

/** Status lifecycle for the new Referral Leads module */
export const referralLeadStatusEnum = pgEnum("referral_lead_status", [
  "unassigned",
  "assigned_to_team",
  "assigned_to_do",
  "converted",
  "discarded",
]);
