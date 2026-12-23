import { describe, expect, it } from "vitest";

import { casePollInterval } from "@/hooks/useCase";
import { CHECKING_IQAMA, SPECIMEN_CASE, UPLOADED_IQAMA } from "@/test/caseHandlers";

describe("casePollInterval", () => {
  it("keeps asking every two seconds while any upload is being checked", () => {
    const documents = [UPLOADED_IQAMA, { ...CHECKING_IQAMA, type: "bank_statement" }];

    expect(casePollInterval({ ...SPECIMEN_CASE, documents })).toBe(2000);
  });

  it("keeps asking while the submitted documents are being read", () => {
    const submitted = { ...SPECIMEN_CASE, status: "checking" as const };

    expect(casePollInterval({ ...submitted, documents: [UPLOADED_IQAMA] })).toBe(2000);
    expect(casePollInterval({ ...submitted, status: "in_review" })).toBe(false);
  });

  it("stops once every upload has its result, whatever it is", () => {
    const failed = { ...UPLOADED_IQAMA, type: "bank_statement", status: "check_failed" as const };

    expect(casePollInterval({ ...SPECIMEN_CASE, documents: [UPLOADED_IQAMA, failed] })).toBe(false);
  });

  it("doesn't ask again with nothing uploaded, or before the case has loaded", () => {
    expect(casePollInterval(SPECIMEN_CASE)).toBe(false);
    expect(casePollInterval(undefined)).toBe(false);
  });
});
