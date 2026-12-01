import { getTasksList } from "@/db/queries/support.queries";
import { getServerVisibilityScope } from "@/lib/rbac";
import { TasksClient } from "@/components/support/TasksClient";

export const dynamic = "force-dynamic";

export default async function TasksPage() {
  const scope = await getServerVisibilityScope();
  const rows = await getTasksList(scope);

  return (
    <TasksClient
      tasks={rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
