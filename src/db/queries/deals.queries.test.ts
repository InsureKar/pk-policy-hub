import { describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {} }));

import { buildDealScopeWhere } from "./deals.queries";

const dialect = new PgDialect();

describe("buildDealScopeWhere", () => {
  it("enforces deleted_at IS NULL for admin/management global scope", () => {
    const sqlWhere = buildDealScopeWhere({
      all: true,
      role: "admin",
      profileId: "u-admin",
      teamId: null,
      ledTeamIds: [],
    });
    const compiled = dialect.sqlToQuery(sqlWhere!);
    expect(compiled.sql).toContain('"deals"."deleted_at" is null');
  });

  it("enforces deleted_at IS NULL and team scope for team_lead", () => {
    const sqlWhere = buildDealScopeWhere({
      all: false,
      role: "team_lead",
      profileId: "u-tl",
      teamId: "t-1",
      ledTeamIds: ["t-1"],
    });
    const compiled = dialect.sqlToQuery(sqlWhere!);
    expect(compiled.sql).toContain('"deals"."deleted_at" is null');
    expect(compiled.sql).toContain('"deals"."team_id" in');
    expect(compiled.sql).toContain('"deals"."team_lead_id" =');
  });

  it("enforces deleted_at IS NULL and strict assigned_do_id for do", () => {
    const sqlWhere = buildDealScopeWhere({
      all: false,
      role: "do",
      profileId: "u-do",
      teamId: "t-1",
      ledTeamIds: [],
    });
    const compiled = dialect.sqlToQuery(sqlWhere!);
    expect(compiled.sql).toContain('"deals"."deleted_at" is null');
    expect(compiled.sql).toContain('"deals"."assigned_do_id" =');
    expect(compiled.sql).not.toContain('"deals"."team_lead_id"');
  });
});
