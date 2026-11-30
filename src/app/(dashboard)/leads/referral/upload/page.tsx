import { redirect } from "next/navigation";
import { assertManagementOrAdmin } from "@/lib/rbac";
import { ReferralBulkUploadClient } from "@/components/leads/ReferralBulkUploadClient";

export const dynamic = "force-dynamic";

export default async function ReferralBulkUploadPage() {
  try {
    await assertManagementOrAdmin();
  } catch {
    redirect("/leads/referral");
  }

  return <ReferralBulkUploadClient />;
}
