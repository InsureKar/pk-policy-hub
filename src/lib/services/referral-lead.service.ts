import { z } from "zod";

/** Normalizes Pakistani mobile numbers (03xx-xxxxxxx -> +923xxxxxxxxx) */
export function normalizePkPhone(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, "");
  if (digits.startsWith("03") && digits.length === 11) {
    return `+92${digits.slice(1)}`;
  }
  if (digits.startsWith("923") && digits.length === 12) {
    return `+${digits}`;
  }
  return digits;
}

export const ReferralLeadRowSchema = z.object({
  referralPartnerName: z
    .string()
    .trim()
    .min(1, "Referral partner name is required")
    .max(255),
  clientName: z.string().trim().min(1, "Client name is required").max(255),
  phone: z
    .string()
    .trim()
    .min(7, "Valid phone number is required")
    .transform(normalizePkPhone),
  email: z
    .string()
    .trim()
    .email("Invalid email")
    .optional()
    .nullable()
    .or(z.literal("")),
  nationalIdCnic: z.string().trim().max(50).optional().nullable(),
  estimatedPremium: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Invalid premium amount")
    .optional()
    .nullable()
    .or(z.literal("")),
  notes: z.string().trim().optional().nullable(),
});

export type ValidatedReferralLeadRow = z.infer<typeof ReferralLeadRowSchema>;

export interface ParsedBatchResult {
  validRows: ValidatedReferralLeadRow[];
  invalidRows: Array<{ rowNumber: number; reason: string }>;
}

/**
 * Validates and deduplicates (by normalized phone) a batch of raw spreadsheet rows.
 */
export function validateAndDeduplicateLeadRows(
  rawRows: Array<Record<string, unknown>>,
): ParsedBatchResult {
  const validRows: ValidatedReferralLeadRow[] = [];
  const invalidRows: Array<{ rowNumber: number; reason: string }> = [];
  const seenPhones = new Set<string>();

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // 1-based header + row offset
    const normalizedInput = {
      referralPartnerName: String(
        raw.referralPartnerName ??
          raw.referral_partner_name ??
          raw["Referral Partner"] ??
          raw["Partner Name"] ??
          "",
      ),
      clientName: String(
        raw.clientName ??
          raw.client_name ??
          raw["Client Name"] ??
          raw.Name ??
          "",
      ),
      phone: String(
        raw.phone ?? raw.Phone ?? raw["Phone Number"] ?? raw.Mobile ?? "",
      ),
      email: raw.email ?? raw.Email ? String(raw.email ?? raw.Email) : null,
      nationalIdCnic:
        raw.nationalIdCnic ?? raw.cnic ?? raw.CNIC
          ? String(raw.nationalIdCnic ?? raw.cnic ?? raw.CNIC)
          : null,
      estimatedPremium:
        raw.estimatedPremium ?? raw.estimated_premium ?? raw["Estimated Premium"]
          ? String(
              raw.estimatedPremium ??
                raw.estimated_premium ??
                raw["Estimated Premium"],
            )
          : null,
      notes: raw.notes ?? raw.Notes ? String(raw.notes ?? raw.Notes) : null,
    };

    const parsed = ReferralLeadRowSchema.safeParse(normalizedInput);
    if (!parsed.success) {
      invalidRows.push({
        rowNumber,
        reason: parsed.error.issues[0]?.message ?? "Invalid row",
      });
      return;
    }

    if (seenPhones.has(parsed.data.phone)) {
      invalidRows.push({
        rowNumber,
        reason: `Duplicate phone in batch (${parsed.data.phone})`,
      });
      return;
    }

    seenPhones.add(parsed.data.phone);
    validRows.push(parsed.data);
  });

  return { validRows, invalidRows };
}
