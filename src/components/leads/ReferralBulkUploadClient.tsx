"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import * as XLSX from "xlsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadReferralLeadsBatchAction } from "@/actions/leads.actions";
import { toast } from "sonner";
import { ArrowLeft, Download, Upload } from "lucide-react";

export function ReferralBulkUploadClient() {
  const router = useRouter();
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [busy, setBusy] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheet = workbook.SheetNames[0];
    const parsed = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[firstSheet],
      { defval: "" },
    );
    setRows(parsed);
  };

  const downloadTemplate = () => {
    const sample = [
      {
        "Referral Partner": "Bank Alfalah",
        "Client Name": "Ahmed Raza",
        Phone: "0300-1234567",
        Email: "ahmed@example.com",
        CNIC: "42101-1234567-1",
        "Estimated Premium": "125000",
        Notes: "Motor comprehensive quote",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ReferralLeads");
    XLSX.writeFile(wb, "referral-leads-template.xlsx");
  };

  const handleUpload = async () => {
    if (rows.length === 0) return;
    setBusy(true);
    const res = await uploadReferralLeadsBatchAction({
      fileName: fileName || "upload.xlsx",
      rows,
    });
    setBusy(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }

    toast.success(
      `Batch ${res.data?.batchNumber}: ${res.data?.insertedCount} leads imported (${res.data?.skippedCount} skipped).`,
    );
    router.push("/leads/referral");
  };

  return (
    <div className="p-6 max-w-[1100px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <Link
            href="/leads/referral"
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Referral Leads
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            Bulk Upload Referral Leads
          </h1>
          <p className="text-sm text-muted-foreground">
            Upload CSV or Excel (.xlsx) files with partner attribution. Leads
            will be validated, deduplicated, and queued for Team Lead
            assignment.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={downloadTemplate}>
          <Download className="w-4 h-4 mr-1.5" /> Sample Template
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Select Spreadsheet File</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileChange}
          />
          {rows.length > 0 && (
            <div className="flex items-center justify-between bg-muted/40 p-4 rounded-md border">
              <div className="text-sm">
                <span className="font-medium">{fileName}</span> —{" "}
                <span className="text-muted-foreground">
                  {rows.length} rows detected
                </span>
              </div>
              <Button onClick={handleUpload} disabled={busy}>
                <Upload className="w-4 h-4 mr-1.5" />
                {busy ? "Importing..." : `Import ${rows.length} Leads`}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
