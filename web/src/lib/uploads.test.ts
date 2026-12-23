import { describe, expect, it } from "vitest";

import { uploadDetail } from "@/lib/uploads";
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
