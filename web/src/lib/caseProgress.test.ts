import { describe, expect, it } from "vitest";

import { caseStage, countConfirmed } from "@/lib/caseProgress";
import type { GuideDocument } from "@/lib/customerGuide";
import { CHECKING_IQAMA, SPECIMEN_CASE, UPLOADED_IQAMA } from "@/test/caseHandlers";

const IQAMA: GuideDocument = {
  type: "iqama",
  name: "Iqama",
  description: "Your residence permit.",
  asks: [],
};
const STATEMENT: GuideDocument = { ...IQAMA, type: "bank_statement", name: "Bank statement" };

describe("caseStage", () => {
  it("is ready only once every document is confirmed", () => {
    const oneConfirmed = { ...SPECIMEN_CASE, documents: [UPLOADED_IQAMA] };

    expect(caseStage(oneConfirmed, [IQAMA])).toBe("ready");
    expect(caseStage(oneConfirmed, [IQAMA, STATEMENT])).toBe("uploading");
  });

  it("isn't ready while a file is still being checked", () => {
    const checking = { ...SPECIMEN_CASE, documents: [CHECKING_IQAMA] };

    expect(caseStage(checking, [IQAMA])).toBe("uploading");
  });

  it("follows the engine once the customer submitted", () => {
    const submitted = { ...SPECIMEN_CASE, documents: [UPLOADED_IQAMA] };

    expect(caseStage({ ...submitted, status: "checking" }, [IQAMA])).toBe("reading");
    expect(caseStage({ ...submitted, status: "in_review" }, [IQAMA])).toBe("done");
  });
});

describe("countConfirmed", () => {
  it("counts only the confirmed files", () => {
    const wrong = { ...UPLOADED_IQAMA, status: "wrong_document" as const };
    const documents = [UPLOADED_IQAMA, wrong, CHECKING_IQAMA];

    expect(countConfirmed({ ...SPECIMEN_CASE, documents })).toBe(1);
  });
});
