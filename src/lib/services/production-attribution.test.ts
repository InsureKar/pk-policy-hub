import { describe, expect, it } from "vitest";
import {
  matchesProductionScope,
  type AttributableDeal,
} from "./production-attribution.service";

const TL_ID = "tl-001";
const DO_1_ID = "do-001";
const DO_2_ID = "do-002";
const TEAM_ID = "team-alpha";

const sampleDeals: Array<AttributableDeal & { id: string }> = [
  // Deal 1: Written by DO-1 under TL-1
  { id: "d1", assignedDoId: DO_1_ID, teamLeadId: TL_ID, teamId: TEAM_ID },
  // Deal 2: Written by DO-2 under TL-1
  { id: "d2", assignedDoId: DO_2_ID, teamLeadId: TL_ID, teamId: TEAM_ID },
  // Deal 3: Written personally by TL-1 as producer
  { id: "d3", assignedDoId: TL_ID, teamLeadId: TL_ID, teamId: TEAM_ID },
];

describe("Bug #1 Fix: DO vs Team Lead Production Attribution", () => {
  it("excludes DO business when filtering for Team Lead personal production", () => {
    const tlPersonal = sampleDeals.filter((d) =>
      matchesProductionScope(d, {
        type: "team_lead_personal",
        teamLeadId: TL_ID,
      }),
    );
    expect(tlPersonal.map((d) => d.id)).toEqual(["d3"]);
  });

  it("returns only subordinate DO deals in team_subordinate_rollup (excludes TL personal)", () => {
    const doRollup = sampleDeals.filter((d) =>
      matchesProductionScope(d, {
        type: "team_subordinate_rollup",
        teamLeadId: TL_ID,
        teamId: TEAM_ID,
      }),
    );
    expect(doRollup.map((d) => d.id)).toEqual(["d1", "d2"]);
  });

  it("scopes strictly to the selected DO when filtering by DO", () => {
    const do1Deals = sampleDeals.filter((d) =>
      matchesProductionScope(d, { type: "do_personal", doId: DO_1_ID }),
    );
    expect(do1Deals.map((d) => d.id)).toEqual(["d1"]);
  });

  it("includes both TL personal and DO business in team_aggregate_total", () => {
    const teamAll = sampleDeals.filter((d) =>
      matchesProductionScope(d, {
        type: "team_aggregate_total",
        teamId: TEAM_ID,
      }),
    );
    expect(teamAll.map((d) => d.id)).toEqual(["d1", "d2", "d3"]);
  });
});
