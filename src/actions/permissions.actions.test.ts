import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertManagementOrAdmin: vi.fn(),
  revalidatePath: vi.fn(),
  existingRow: [] as Array<{ id: string }>,
  insertedValues: [] as Array<{ table: unknown; values: unknown }>,
  updatedValues: [] as Array<{ values: unknown }>,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/rbac", () => ({
  assertManagementOrAdmin: mocks.assertManagementOrAdmin,
}));
vi.mock("@/db", () => ({
  db: {
    transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        select: () => ({
          from: () => ({
            where: () => ({
              limit: async () => mocks.existingRow,
            }),
          }),
        }),
        insert: (table: unknown) => ({
          values: async (values: unknown) => {
            mocks.insertedValues.push({ table, values });
            return [];
          },
        }),
        update: () => ({
          set: (values: unknown) => ({
            where: async () => {
              mocks.updatedValues.push({ values });
              return [];
            },
          }),
        }),
      };
      return fn(tx);
    },
  },
}));

import { upsertUserPermissionAction } from "./permissions.actions";

describe("upsertUserPermissionAction", () => {
  beforeEach(() => {
    mocks.assertManagementOrAdmin.mockReset();
    mocks.revalidatePath.mockReset();
    mocks.existingRow = [];
    mocks.insertedValues = [];
    mocks.updatedValues = [];
  });

  it("blocks non-management/non-admin callers cleanly", async () => {
    mocks.assertManagementOrAdmin.mockRejectedValue(
      new Error("Forbidden: Management or Admin access required"),
    );

    const res = await upsertUserPermissionAction({
      userId: "11111111-1111-4111-8111-111111111111",
      permKey: "deals",
      level: "view",
    });

    expect(res.error).toContain("Forbidden:");
    expect(mocks.insertedValues).toHaveLength(0);
  });

  it("inserts new permission and writes audit log when none exists", async () => {
    mocks.assertManagementOrAdmin.mockResolvedValue({
      profileId: "22222222-2222-4222-8222-222222222222",
      role: "admin",
    });

    const res = await upsertUserPermissionAction({
      userId: "11111111-1111-4111-8111-111111111111",
      permKey: "deals",
      level: "edit",
    });

    expect(res).toEqual({ data: { updated: true } });
    expect(mocks.insertedValues).toHaveLength(2);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/permissions");
  });

  it("updates existing permission and writes audit log", async () => {
    mocks.assertManagementOrAdmin.mockResolvedValue({
      profileId: "22222222-2222-4222-8222-222222222222",
      role: "management",
    });
    mocks.existingRow = [{ id: "33333333-3333-4333-8333-333333333333" }];

    const res = await upsertUserPermissionAction({
      userId: "11111111-1111-4111-8111-111111111111",
      permKey: "deals",
      level: "full",
    });

    expect(res).toEqual({ data: { updated: true } });
    expect(mocks.updatedValues).toHaveLength(1);
    expect(mocks.insertedValues).toHaveLength(1);
  });
});
