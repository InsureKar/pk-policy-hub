import { relations } from "drizzle-orm";
import { profiles, teams, userRoles, userTargets } from "./auth";
import { clients } from "./clients";
import { deals, dealInstallments } from "./deals";
import { leadBatches, referralLeads } from "./leads";
import {
  dealStages,
  insuranceCompanies,
  insuranceTypes,
  leadSources,
} from "./master";

export const teamsRelations = relations(teams, ({ one, many }) => ({
  lead: one(profiles, {
    fields: [teams.leadId],
    references: [profiles.id],
    relationName: "teamLead",
  }),
  members: many(profiles),
  deals: many(deals),
  referralLeads: many(referralLeads),
}));

export const profilesRelations = relations(profiles, ({ one, many }) => ({
  team: one(teams, {
    fields: [profiles.teamId],
    references: [teams.id],
  }),
  roles: many(userRoles),
  targets: many(userTargets),
  assignedDeals: many(deals, { relationName: "assignedDo" }),
  supervisedDeals: many(deals, { relationName: "dealTeamLead" }),
  assignedReferralLeads: many(referralLeads, { relationName: "leadAssignedDo" }),
  teamLeadReferralLeads: many(referralLeads, { relationName: "leadTeamLead" }),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  profile: one(profiles, {
    fields: [userRoles.userId],
    references: [profiles.id],
  }),
}));

export const clientsRelations = relations(clients, ({ one, many }) => ({
  assignedDo: one(profiles, {
    fields: [clients.doId],
    references: [profiles.id],
  }),
  team: one(teams, {
    fields: [clients.teamId],
    references: [teams.id],
  }),
  deals: many(deals),
}));

export const dealsRelations = relations(deals, ({ one, many }) => ({
  client: one(clients, {
    fields: [deals.clientId],
    references: [clients.id],
  }),
  stage: one(dealStages, {
    fields: [deals.stageId],
    references: [dealStages.id],
  }),
  source: one(leadSources, {
    fields: [deals.sourceId],
    references: [leadSources.id],
  }),
  insuranceCompany: one(insuranceCompanies, {
    fields: [deals.insuranceCompanyId],
    references: [insuranceCompanies.id],
  }),
  insuranceType: one(insuranceTypes, {
    fields: [deals.insuranceTypeId],
    references: [insuranceTypes.id],
  }),
  assignedDo: one(profiles, {
    fields: [deals.assignedDoId],
    references: [profiles.id],
    relationName: "assignedDo",
  }),
  teamLead: one(profiles, {
    fields: [deals.teamLeadId],
    references: [profiles.id],
    relationName: "dealTeamLead",
  }),
  team: one(teams, {
    fields: [deals.teamId],
    references: [teams.id],
  }),
  installments: many(dealInstallments),
}));

export const dealInstallmentsRelations = relations(
  dealInstallments,
  ({ one }) => ({
    deal: one(deals, {
      fields: [dealInstallments.dealId],
      references: [deals.id],
    }),
  }),
);

export const leadBatchesRelations = relations(leadBatches, ({ many }) => ({
  leads: many(referralLeads),
}));

export const referralLeadsRelations = relations(referralLeads, ({ one }) => ({
  batch: one(leadBatches, {
    fields: [referralLeads.batchId],
    references: [leadBatches.id],
  }),
  insuranceType: one(insuranceTypes, {
    fields: [referralLeads.insuranceTypeId],
    references: [insuranceTypes.id],
  }),
  assignedTeam: one(teams, {
    fields: [referralLeads.assignedTeamId],
    references: [teams.id],
  }),
  assignedTeamLead: one(profiles, {
    fields: [referralLeads.assignedTeamLeadId],
    references: [profiles.id],
    relationName: "leadTeamLead",
  }),
  assignedDo: one(profiles, {
    fields: [referralLeads.assignedDoId],
    references: [profiles.id],
    relationName: "leadAssignedDo",
  }),
  convertedClient: one(clients, {
    fields: [referralLeads.convertedClientId],
    references: [clients.id],
  }),
  convertedDeal: one(deals, {
    fields: [referralLeads.convertedDealId],
    references: [deals.id],
  }),
}));
