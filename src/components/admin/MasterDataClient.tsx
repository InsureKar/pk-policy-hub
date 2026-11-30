"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createMasterItemAction,
  deleteMasterItemAction,
} from "@/actions/master-data.actions";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

type MasterEntity =
  | "insurance_companies"
  | "insurance_types"
  | "deal_stages"
  | "lead_sources";

interface MasterItem {
  id: string;
  name: string;
}

interface MasterDataClientProps {
  companies: MasterItem[];
  types: MasterItem[];
  stages: MasterItem[];
  sources: MasterItem[];
}

export function MasterDataClient({
  companies,
  types,
  stages,
  sources,
}: MasterDataClientProps) {
  const router = useRouter();
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);

  const handleCreate = async (entity: MasterEntity) => {
    if (!newName.trim()) return;
    setBusy(true);
    const res = await createMasterItemAction({ entity, name: newName.trim() });
    setBusy(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setNewName("");
    toast.success("Master record created.");
    router.refresh();
  };

  const handleDelete = async (entity: MasterEntity, id: string) => {
    setBusy(true);
    const res = await deleteMasterItemAction({ entity, id });
    setBusy(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Master record deleted.");
    router.refresh();
  };

  const renderSection = (
    entity: MasterEntity,
    title: string,
    items: MasterItem[],
  ) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle className="text-base">{title}</CardTitle>
        <div className="flex items-center gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={`Add ${title.toLowerCase()}...`}
            className="h-9 w-64"
          />
          <Button
            size="sm"
            disabled={busy || !newName.trim()}
            onClick={() => handleCreate(entity)}
          >
            <Plus className="w-4 h-4 mr-1" /> Add
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-border">
            {items.map((item) => (
              <tr key={item.id} className="hover:bg-muted/30">
                <td className="px-4 py-2.5 font-medium">{item.name}</td>
                <td className="px-4 py-2.5 text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={busy}
                    onClick={() => handleDelete(entity, item.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );

  return (
    <div className="p-6 max-w-[1100px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Master Data</h1>
        <p className="text-sm text-muted-foreground">
          Super Admin only: manage insurance companies, product types, deal
          stages, and lead sources.
        </p>
      </div>

      <Tabs defaultValue="companies" onValueChange={() => setNewName("")}>
        <TabsList>
          <TabsTrigger value="companies">Insurance Companies</TabsTrigger>
          <TabsTrigger value="types">Insurance Types</TabsTrigger>
          <TabsTrigger value="stages">Deal Stages</TabsTrigger>
          <TabsTrigger value="sources">Lead Sources</TabsTrigger>
        </TabsList>
        <TabsContent value="companies" className="mt-4">
          {renderSection("insurance_companies", "Insurance Companies", companies)}
        </TabsContent>
        <TabsContent value="types" className="mt-4">
          {renderSection("insurance_types", "Insurance Types", types)}
        </TabsContent>
        <TabsContent value="stages" className="mt-4">
          {renderSection("deal_stages", "Deal Stages", stages)}
        </TabsContent>
        <TabsContent value="sources" className="mt-4">
          {renderSection("lead_sources", "Lead Sources", sources)}
        </TabsContent>
      </Tabs>
    </div>
  );
}
