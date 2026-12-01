import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireSession: vi.fn(),
  revalidatePath: vi.fn(),
  insertedPayloads: [] as unknown[],
  updatedPayloads: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/rbac", () => ({
  requireSession: mocks.requireSession,
}));
vi.mock("@/db", () => ({
  db: {
    insert: () => ({
      values: (vals: unknown) => {
        mocks.insertedPayloads.push(vals);
        return {
          returning: async () => [{ id: "t-1", ticketNumber: "TKT-123456" }],
        };
      },
    }),
    update: () => ({
      set: (vals: unknown) => {
        mocks.updatedPayloads.push(vals);
        return {
          where: async () => [],
        };
      },
    }),
  },
}));

import { createTaskAction, createTicketAction, updateTaskStatusAction } from "./support.actions";

describe("support.actions", () => {
  beforeEach(() => {
    mocks.requireSession.mockReset();
    mocks.revalidatePath.mockReset();
    mocks.insertedPayloads = [];
    mocks.updatedPayloads = [];
  });

  it("creates a task for authenticated user and revalidates /tasks", async () => {
    mocks.requireSession.mockResolvedValue({
      profileId: "11111111-1111-4111-8111-111111111111",
      role: "do",
    });

    const res = await createTaskAction({
      title: "Follow up on renewal",
      priority: "high",
    });

    expect(res.data?.id).toBe("t-1");
    expect(mocks.insertedPayloads).toHaveLength(1);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/tasks");
  });

  it("sets completedAt when marking task done", async () => {
    mocks.requireSession.mockResolvedValue({
      profileId: "11111111-1111-4111-8111-111111111111",
      role: "do",
    });

    const res = await updateTaskStatusAction({
      id: "22222222-2222-4222-8222-222222222222",
      status: "done",
    });

    expect(res).toEqual({ data: { updated: true } });
    expect((mocks.updatedPayloads[0] as { completedAt: Date | null }).completedAt).toBeInstanceOf(
      Date,
    );
  });

  it("creates a ticket with generated TKT- number and revalidates ticket paths", async () => {
    mocks.requireSession.mockResolvedValue({
      profileId: "11111111-1111-4111-8111-111111111111",
      role: "do",
    });

    const res = await createTicketAction({
      subject: "Policy endorsement delay",
      department: "operations",
      priority: "medium",
    });

    expect(res.data?.ticketNumber).toBe("TKT-123456");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/tickets");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/tickets/all");
  });
});
