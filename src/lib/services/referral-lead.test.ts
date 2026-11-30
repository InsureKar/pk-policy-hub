import { describe, expect, it } from "vitest";
import {
  normalizePkPhone,
  validateAndDeduplicateLeadRows,
} from "./referral-lead.service";

describe("Referral Leads Ingestion & Deduplication", () => {
  it("normalizes Pakistani mobile numbers consistently", () => {
    expect(normalizePkPhone("0300-1234567")).toBe("+923001234567");
    expect(normalizePkPhone("923219876543")).toBe("+923219876543");
  });

  it("validates partner rows and catches duplicates within a bulk upload batch", () => {
    const rawRows = [
      {
        "Referral Partner": "Bank Alfalah",
        "Client Name": "Ali Khan",
        Phone: "0300-1112223",
        "Estimated Premium": "150000",
      },
      {
        "Referral Partner": "Bank Alfalah",
        "Client Name": "Ali Khan Duplicate",
        Phone: "03001112223", // same normalized phone
      },
      {
        "Referral Partner": "",
        "Client Name": "Missing Partner",
        Phone: "0321-9998887",
      },
    ];

    const result = validateAndDeduplicateLeadRows(rawRows);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0].phone).toBe("+923001112223");
    expect(result.invalidRows).toHaveLength(2);
    expect(result.invalidRows[0].reason).toContain("Duplicate phone");
  });
});
