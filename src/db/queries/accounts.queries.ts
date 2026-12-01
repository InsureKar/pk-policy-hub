import "server-only";
import { and, count, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  clients,
  dealInstallments,
  deals,
  invoices,
  payables,
  payments,
  receivables,
  taxRecords,
} from "@/db/schema";
import type { ServerVisibilityScope } from "@/lib/rbac";
import { buildDealScopeWhere } from "./deals.queries";

function buildReceivableScope(scope: ServerVisibilityScope) {
  if (scope.all) return undefined;
  if (scope.role === "team_lead") {
    return scope.ledTeamIds.length > 0
      ? or(
          inArray(receivables.teamId, scope.ledTeamIds),
          eq(receivables.teamLeadId, scope.profileId),
          eq(receivables.assignedDoId, scope.profileId),
        )
      : or(
          eq(receivables.teamLeadId, scope.profileId),
          eq(receivables.assignedDoId, scope.profileId),
        );
  }
  return eq(receivables.assignedDoId, scope.profileId);
}

export async function getReceivablesList(scope: ServerVisibilityScope) {
  const where = buildReceivableScope(scope);
  return db
    .select({
      id: receivables.id,
      receivableNumber: receivables.receivableNumber,
      clientName: clients.companyName,
      totalAmount: receivables.totalAmount,
      paidAmount: receivables.paidAmount,
      outstandingAmount: receivables.outstandingAmount,
      firstDueDate: receivables.firstDueDate,
      status: receivables.status,
    })
    .from(receivables)
    .leftJoin(clients, eq(receivables.clientId, clients.id))
    .where(where)
    .orderBy(desc(receivables.createdAt))
    .limit(100);
}

export async function getInvoicesList(scope: ServerVisibilityScope) {
  const where = buildReceivableScope(scope);
  return db
    .select({
      id: invoices.id,
      invoiceNumber: invoices.invoiceNumber,
      clientName: clients.companyName,
      issueDate: invoices.issueDate,
      dueDate: invoices.dueDate,
      totalAmount: invoices.totalAmount,
      status: receivables.status,
    })
    .from(invoices)
    .innerJoin(receivables, eq(invoices.receivableId, receivables.id))
    .leftJoin(clients, eq(invoices.clientId, clients.id))
    .where(where)
    .orderBy(desc(invoices.createdAt))
    .limit(100);
}

export async function getPaymentsList(scope: ServerVisibilityScope) {
  const where = buildReceivableScope(scope);
  return db
    .select({
      id: payments.id,
      receivableNumber: receivables.receivableNumber,
      amount: payments.amount,
      paymentDate: payments.paymentDate,
      paymentMethod: payments.paymentMethod,
      transactionReference: payments.transactionReference,
      receivingBank: payments.receivingBank,
    })
    .from(payments)
    .innerJoin(receivables, eq(payments.receivableId, receivables.id))
    .where(where)
    .orderBy(desc(payments.createdAt))
    .limit(100);
}

export async function getPayablesList(categoryFilter?: "b2b_commission") {
  return db
    .select({
      id: payables.id,
      category: payables.category,
      payeeName: payables.payeeName,
      description: payables.description,
      originalAmount: payables.originalAmount,
      paidAmount: payables.paidAmount,
      outstandingAmount: payables.outstandingAmount,
      dueDate: payables.dueDate,
      status: payables.status,
    })
    .from(payables)
    .where(categoryFilter ? eq(payables.category, categoryFilter) : undefined)
    .orderBy(desc(payables.createdAt))
    .limit(100);
}

export async function getTaxRecordsList() {
  return db
    .select({
      id: taxRecords.id,
      taxType: taxRecords.taxType,
      sourceType: taxRecords.sourceType,
      baseAmount: taxRecords.baseAmount,
      rate: taxRecords.rate,
      amount: taxRecords.amount,
      paidAmount: taxRecords.paidAmount,
      status: taxRecords.status,
      periodDate: taxRecords.periodDate,
    })
    .from(taxRecords)
    .orderBy(desc(taxRecords.periodDate))
    .limit(100);
}

export async function getSalesLedgerList(scope: ServerVisibilityScope) {
  const scopeWhere = buildDealScopeWhere(scope);
  return db
    .select({
      id: deals.id,
      dealNumber: deals.dealNumber,
      clientName: clients.companyName,
      grossPremium: deals.grossPremium,
      netPremium: deals.netPremium,
      commissionAfterTax: deals.commissionAfterTax,
      createdAt: deals.createdAt,
    })
    .from(deals)
    .leftJoin(clients, eq(deals.clientId, clients.id))
    .where(scopeWhere)
    .orderBy(desc(deals.createdAt))
    .limit(100);
}

export async function getInstallmentsList() {
  return db
    .select({
      id: dealInstallments.id,
      installmentNumber: dealInstallments.installmentNumber,
      label: dealInstallments.label,
      dueDate: dealInstallments.dueDate,
      grossPremium: dealInstallments.grossPremium,
      amount: dealInstallments.amount,
      paidAmount: dealInstallments.paidAmount,
      paymentStatus: dealInstallments.paymentStatus,
    })
    .from(dealInstallments)
    .orderBy(desc(dealInstallments.createdAt))
    .limit(100);
}

export async function getAccountsSummaryReport() {
  const [recvAgg, payAgg, taxAgg] = await Promise.all([
    db
      .select({
        count: count(),
        total: sql<string>`COALESCE(SUM(${receivables.totalAmount}), 0)::text`,
        paid: sql<string>`COALESCE(SUM(${receivables.paidAmount}), 0)::text`,
        outstanding: sql<string>`COALESCE(SUM(${receivables.outstandingAmount}), 0)::text`,
      })
      .from(receivables),
    db
      .select({
        count: count(),
        total: sql<string>`COALESCE(SUM(${payables.originalAmount}), 0)::text`,
        paid: sql<string>`COALESCE(SUM(${payables.paidAmount}), 0)::text`,
      })
      .from(payables),
    db
      .select({
        count: count(),
        total: sql<string>`COALESCE(SUM(${taxRecords.amount}), 0)::text`,
        paid: sql<string>`COALESCE(SUM(${taxRecords.paidAmount}), 0)::text`,
      })
      .from(taxRecords),
  ]);

  return {
    receivables: recvAgg[0],
    payables: payAgg[0],
    taxes: taxAgg[0],
  };
}
