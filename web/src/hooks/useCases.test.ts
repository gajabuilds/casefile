import { describe, expect, it } from "vitest";

import { casesPollInterval } from "@/hooks/useCases";
import { SPECIMEN_CASE_ITEMS } from "@/test/resultsHandlers";

describe("casesPollInterval", () => {
  it("keeps asking every two seconds while a case is checked", () => {
    const items = SPECIMEN_CASE_ITEMS.map((item) => ({ ...item, status: "checking" as const }));

    expect(casesPollInterval({ items })).toBe(2000);
  });

  it("stops when every case waits for a person, and before the first answer", () => {
    expect(casesPollInterval({ items: SPECIMEN_CASE_ITEMS })).toBe(false);
    expect(casesPollInterval(undefined)).toBe(false);
  });
});
