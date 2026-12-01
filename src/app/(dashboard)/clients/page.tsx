import { getPaginatedClients } from "@/db/queries/clients.queries";
import { getServerVisibilityScope } from "@/lib/rbac";
import { ClientsClient } from "@/components/clients/ClientsClient";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const scope = await getServerVisibilityScope();
  const clientsPage = await getPaginatedClients(scope, { limit: 100 });

  return <ClientsClient clients={clientsPage.items} />;
}
