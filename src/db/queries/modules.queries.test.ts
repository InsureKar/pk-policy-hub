import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";

const mocks = vi.hoisted(() => ({
  capturedWheres: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => {
  const makeChain = () => {
    const chain: Record<string, unknown> = {};
    chain.from = () => chain;
    chain.leftJoin = () => chain;
    chain.innerJoin = () => chain;
    chain.where = (w: unknown) => {
      mocks.capturedWheres.push(w);
      return chain;
    };
    chain.groupBy = () => chain;
    chain.orderBy = () => chain;
    chain.limit = async () => [];
    return chain;
  };
  return {
    db: {
      select: () => makeChain(),
    },
  };
});

import { getSalesLedgerList } from "./accounts.queries";
import { getRefundsList, getUnderwritingList } from "./operations.queries";

const dialect = new PgDialect();

describe("accounts & operations query scoping", () => {
  it("getSalesLedgerList applies deleted_at IS NULL and team_lead scope", async () => {
    mocks.capturedWheres = [];
    await getSalesLedgerList({
      all: false,
      role: "team_lead",
      profileId: "u-tl",
      teamId: "t-1",
      ledTeamIds: ["t-1"],
    });

    const compiled = dialect.sqlToQuery(mocks.capturedWheres[0] as never);
    expect(compiled.sql).toContain('"deals"."deleted_at" is null');
    expect(compiled.sql).toContain('"deals"."team_lead_id" =');
  });

  it("getUnderwritingList scopes DO to own agent_id", async () => {
    mocks.capturedWheres = [];
    await getUnderwritingList({
      all: false,
      role: "do",
      profileId: "u-do",
      teamId: "t-1",
      ledTeamIds: [],
    });

    const compiled = dialect.sqlToQuery(mocks.capturedWheres[0] as never);
    expect(compiled.sql).toContain('"underwriting_requests"."agent_id" =');
  });

  it("getRefundsList scopes non-admin to do_user_id", async () => {
    mocks.capturedWheres = [];
    await getRefundsList({
      all: false,
      role: "do",
      profileId: "u-do",
      teamId: "t-1",
      ledTeamIds: [],
    });

    const compiled = dialect.sqlToQuery(mocks.capturedWheres[0] as never);
    expect(compiled.sql).toContain('"refunds"."do_user_id" =');
  });
});
