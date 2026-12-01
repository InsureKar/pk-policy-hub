import "server-only";
import { count, desc, eq, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  clients,
  deals,
  dispatchRecords,
  expenses,
  payables,
  payrollRuns,
  profiles,
  refunds,
  reimbursements,
  underwritingRequests,
} from "@/db/schema";
import type { ServerVisibilityScope } from "@/lib/rbac";

export async function getOperationsOverviewCounts() {
  const [uwCount, refundCount, dispatchCount, expenseAgg, payrollAgg] =
    await Promise.all([
      db.select({ total: count() }).from(underwritingRequests),
      db.select({ total: count() }).from(refunds),
      db.select({ total: count() }).from(dispatchRecords),
      db
        .select({
          total: count(),
          amount: sql<string>`COALESCE(SUM(${expenses.amount}), 0)::text`,
        })
        .from(expenses),
      db
        .select({
          total: count(),
          net: sql<string>`COALESCE(SUM(${payrollRuns.netSalary}), 0)::text`,
        })
        .from(payrollRuns),
    ]);

  return {
    underwritingCount: Number(uwCount[0]?.total ?? 0),
    refundCount: Number(refundCount[0]?.total ?? 0),
    dispatchCount: Number(dispatchCount[0]?.total ?? 0),
    expenseCount: Number(expenseAgg[0]?.total ?? 0),
    expenseTotal: expenseAgg[0]?.amount ?? "0",
    payrollCount: Number(payrollAgg[0]?.total ?? 0),
    payrollTotal: payrollAgg[0]?.net ?? "0",
  };
}

export async function getUnderwritingList(scope: ServerVisibilityScope) {
  const where = scope.all
    ? undefined
    : scope.role === "team_lead" && scope.ledTeamIds.length > 0
      ? or(
          inArray(underwritingRequests.teamId, scope.ledTeamIds),
          eq(underwritingRequests.agentId, scope.profileId),
        )
      : eq(underwritingRequests.agentId, scope.profileId);

  return db
    .select({
      id: underwritingRequests.id,
      requestNo: underwritingRequests.requestNo,
      clientName: clients.companyName,
      insuranceClass: underwritingRequests.insuranceClass,
      product: underwritingRequests.product,
      estimatedPremium: underwritingRequests.estimatedPremium,
      requestDate: underwritingRequests.requestDate,
      status: underwritingRequests.status,
    })
    .from(underwritingRequests)
    .leftJoin(clients, eq(underwritingRequests.clientId, clients.id))
    .where(where)
    .orderBy(desc(underwritingRequests.createdAt))
    .limit(100);
}

export async function getPayrollList() {
  return db
    .select({
      id: payrollRuns.id,
      employeeName: profiles.fullName,
      periodYear: payrollRuns.periodYear,
      periodMonth: payrollRuns.periodMonth,
      grossSalary: payrollRuns.grossSalary,
      deductions: payrollRuns.deductions,
      netSalary: payrollRuns.netSalary,
      status: payrollRuns.status,
    })
    .from(payrollRuns)
    .leftJoin(profiles, eq(payrollRuns.profileId, profiles.id))
    .orderBy(desc(payrollRuns.periodYear), desc(payrollRuns.periodMonth))
    .limit(100);
}

export async function getExpensesList() {
  return db
    .select({
      id: expenses.id,
      expenseCode: expenses.expenseCode,
      vendor: expenses.vendor,
      expenseDate: expenses.expenseDate,
      amount: expenses.amount,
      taxAmount: expenses.taxAmount,
      approvalStatus: expenses.approvalStatus,
    })
    .from(expenses)
    .orderBy(desc(expenses.expenseDate))
    .limit(100);
}

export async function getReimbursementsList(scope: ServerVisibilityScope) {
  const where = scope.all
    ? undefined
    : eq(reimbursements.employeeId, scope.profileId);

  return db
    .select({
      id: reimbursements.id,
      requestCode: reimbursements.requestCode,
      employeeName: profiles.fullName,
      description: reimbursements.description,
      expenseDate: reimbursements.expenseDate,
      amount: reimbursements.amount,
      status: reimbursements.status,
    })
    .from(reimbursements)
    .leftJoin(profiles, eq(reimbursements.employeeId, profiles.id))
    .where(where)
    .orderBy(desc(reimbursements.createdAt))
    .limit(100);
}

export async function getDispatchList() {
  return db
    .select({
      id: dispatchRecords.id,
      recordKind: dispatchRecords.recordKind,
      clientName: dispatchRecords.clientName,
      documentType: dispatchRecords.documentType,
      trackingNumber: dispatchRecords.trackingNumber,
      dispatchDate: dispatchRecords.dispatchDate,
      documentStatus: dispatchRecords.documentStatus,
    })
    .from(dispatchRecords)
    .orderBy(desc(dispatchRecords.dispatchDate))
    .limit(100);
}

export async function getRefundsList(scope: ServerVisibilityScope) {
  const where = scope.all
    ? undefined
    : eq(refunds.doUserId, scope.profileId);

  return db
    .select({
      id: refunds.id,
      srNo: refunds.srNo,
      name: refunds.name,
      policyNo: refunds.policyNo,
      doName: refunds.doName,
      premium: refunds.premium,
      refunded: refunds.refunded,
      refundProcessDate: refunds.refundProcessDate,
      status: refunds.status,
    })
    .from(refunds)
    .where(where)
    .orderBy(desc(refunds.createdAt))
    .limit(100);
}

export async function getCommissionPayablesList() {
  return db
    .select({
      id: payables.id,
      payeeName: payables.payeeName,
      description: payables.description,
      originalAmount: payables.originalAmount,
      paidAmount: payables.paidAmount,
      dueDate: payables.dueDate,
      status: payables.status,
    })
    .from(payables)
    .where(eq(payables.category, "commission"))
    .orderBy(desc(payables.createdAt))
    .limit(100);
}

export async function getEmployeePerformanceList() {
  return db
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      email: profiles.email,
      dealCount: count(deals.id),
      grossSum: sql<string>`COALESCE(SUM(${deals.grossPremium}), 0)::text`,
      taggedSum: sql<string>`COALESCE(SUM(${deals.taggedPremium}), 0)::text`,
    })
    .from(profiles)
    .leftJoin(deals, eq(deals.assignedDoId, profiles.id))
    .groupBy(profiles.id, profiles.fullName, profiles.email)
    .orderBy(desc(sql`COALESCE(SUM(${deals.grossPremium}), 0)`))
    .limit(100);
}
