import { describe, expect, it } from "vitest";

import { caseStage, countConfirmed, problemsOf } from "@/lib/caseProgress";
import type { GuideDocument } from "@/lib/customerGuide";
import { CHECKING_IQAMA, SPECIMEN_CASE, UPLOADED_IQAMA } from "@/test/caseHandlers";
import { EXPIRED_IQAMA, NAMELESS_IQAMA } from "@/test/findings";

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

    expect(caseStage({ ...submitted, status: "checking" }, [IQAMA])).toBe("checking");
    expect(caseStage({ ...submitted, status: "in_review" }, [IQAMA])).toBe("done");
    expect(caseStage({ ...submitted, status: "approved" }, [IQAMA])).toBe("approved");
    expect(caseStage({ ...submitted, status: "rejected" }, [IQAMA])).toBe("rejected");
  });
});

describe("caseStage after a check", () => {
  const NEEDS_FIX = { ...SPECIMEN_CASE, status: "needs_fix" as const };

  it("is fixing until the document is replaced, and the new file is confirmed", () => {
    const expired = { ...NEEDS_FIX, documents: [UPLOADED_IQAMA], findings: [EXPIRED_IQAMA] };
    const replaced = { ...NEEDS_FIX, documents: [CHECKING_IQAMA] };

    expect(caseStage(expired, [IQAMA])).toBe("fixing");
    expect(caseStage(replaced, [IQAMA])).toBe("fixing");
  });

  it("is ready to submit again once nothing is left to fix", () => {
    const fixed = { ...NEEDS_FIX, documents: [UPLOADED_IQAMA] };

    expect(caseStage(fixed, [IQAMA])).toBe("ready");
  });
});

describe("problemsOf", () => {
  it("gives each problem on the document once, and none of another document's", () => {
    const findings = [EXPIRED_IQAMA, NAMELESS_IQAMA, { ...NAMELESS_IQAMA, ruleId: "again" }];
    const customerCase = { ...SPECIMEN_CASE, findings };

    expect(problemsOf(customerCase, "iqama")).toEqual([
      EXPIRED_IQAMA.message,
      NAMELESS_IQAMA.message,
    ]);
    expect(problemsOf(customerCase, "bank_statement")).toEqual([]);
  });
});

describe("countConfirmed", () => {
  it("doesn't count a confirmed file with something to fix", () => {
    const documents = [UPLOADED_IQAMA];

    expect(countConfirmed({ ...SPECIMEN_CASE, documents, findings: [EXPIRED_IQAMA] })).toBe(0);
  });

  it("counts only the confirmed files", () => {
    const wrong = { ...UPLOADED_IQAMA, status: "wrong_document" as const };
    const documents = [UPLOADED_IQAMA, wrong, CHECKING_IQAMA];

    expect(countConfirmed({ ...SPECIMEN_CASE, documents })).toBe(1);
  });
});
