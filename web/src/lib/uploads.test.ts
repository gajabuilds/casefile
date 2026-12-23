import { describe, expect, it } from "vitest";

import type { CaseDocument } from "@/api/checker";
import { uploadDetail, uploadProblem } from "@/lib/uploads";
import { UPLOADED_IQAMA } from "@/test/caseHandlers";

describe("uploadDetail", () => {
  it("says how many pages a PDF has, and when it was uploaded", () => {
    expect(uploadDetail(UPLOADED_IQAMA, "en-GB", "UTC")).toBe("PDF · 2 pages · 23 Dec 2026");
  });

  it("calls an image a photo, without counting its pages", () => {
    const photo = { ...UPLOADED_IQAMA, contentType: "image/jpeg" as const, pageCount: 1 };

    expect(uploadDetail(photo, "en-GB", "UTC")).toBe("Photo · 23 Dec 2026");
  });
});

describe("uploadProblem", () => {
  function problemWith(changes: Partial<CaseDocument>) {
    return uploadProblem({ ...UPLOADED_IQAMA, ...changes });
  }

  it("has nothing to fix while a file is checked, or once it is confirmed", () => {
    expect(problemWith({ status: "checking" })).toBeNull();
    expect(problemWith({ status: "confirmed" })).toBeNull();
  });

  it("names the document a wrong file looks like, and the one to upload", () => {
    const problem = problemWith({ status: "wrong_document", looksLike: "national_id" });

    expect(problem).toBe("This looks like your national ID, not your iqama. Upload your iqama.");
  });

  it("names only the one to upload when a wrong file is none of their documents", () => {
    const problem = problemWith({ status: "wrong_document", looksLike: null });

    expect(problem).toBe("This doesn't look like your iqama. Upload your iqama.");
  });

  it.each([
    ["unreadable", "We can't read this file"],
    ["incomplete", "Part of this document is missing"],
    ["check_failed", "We couldn't check this file"],
  ] as const)("says what to do about a file that is %s", (status, start) => {
    expect(problemWith({ status })).toContain(start);
    expect(problemWith({ status })).toContain("Upload");
  });
});
