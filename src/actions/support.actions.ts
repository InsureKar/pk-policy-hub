"use server";

import { revalidatePath } from "next/cache";
import { and, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tasks, tickets } from "@/db/schema";
import { requireSession } from "@/lib/rbac";
import { safeActionHandler } from "@/lib/safe-action";

const CreateTaskSchema = z.object({
  title: z.string().min(2, "Task title is required").max(200),
  description: z.string().max(1000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  dueDate: z.string().optional(),
  assignedTo: z.string().uuid().optional(),
});

const UpdateTaskStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "in_progress", "done", "cancelled"]),
});

const CreateTicketSchema = z.object({
  subject: z.string().min(3, "Subject is required").max(200),
  description: z.string().max(2000).optional(),
  department: z
    .enum(["operations", "accounts", "sales", "underwriting", "it"])
    .default("operations"),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
});

export async function createTaskAction(
  input: z.infer<typeof CreateTaskSchema>,
) {
  return safeActionHandler(async () => {
    const session = await requireSession();
    const parsed = CreateTaskSchema.parse(input);

    const [created] = await db
      .insert(tasks)
      .values({
        title: parsed.title,
        description: parsed.description ?? null,
        priority: parsed.priority,
        dueDate: parsed.dueDate || null,
        assignedTo: parsed.assignedTo || session.profileId,
        createdBy: session.profileId,
      })
      .returning({ id: tasks.id });

    revalidatePath("/tasks");
    return created;
  });
}

export async function updateTaskStatusAction(
  input: z.infer<typeof UpdateTaskStatusSchema>,
) {
  return safeActionHandler(async () => {
    const session = await requireSession();
    const parsed = UpdateTaskStatusSchema.parse(input);

    const isPrivileged =
      session.role === "admin" || session.role === "management";

    const where = isPrivileged
      ? eq(tasks.id, parsed.id)
      : and(
          eq(tasks.id, parsed.id),
          or(
            eq(tasks.createdBy, session.profileId),
            eq(tasks.assignedTo, session.profileId),
          ),
        );

    await db
      .update(tasks)
      .set({
        status: parsed.status,
        completedAt: parsed.status === "done" ? new Date() : null,
      })
      .where(where);

    revalidatePath("/tasks");
    return { updated: true };
  });
}

export async function createTicketAction(
  input: z.infer<typeof CreateTicketSchema>,
) {
  return safeActionHandler(async () => {
    const session = await requireSession();
    const parsed = CreateTicketSchema.parse(input);
    const ticketNumber = `TKT-${Date.now().toString().slice(-6)}`;

    const [created] = await db
      .insert(tickets)
      .values({
        ticketNumber,
        subject: parsed.subject,
        description: parsed.description ?? null,
        department: parsed.department,
        priority: parsed.priority,
        status: "new",
        createdBy: session.profileId,
      })
      .returning({ id: tickets.id, ticketNumber: tickets.ticketNumber });

    revalidatePath("/tickets");
    revalidatePath("/tickets/all");
    return created;
  });
}
