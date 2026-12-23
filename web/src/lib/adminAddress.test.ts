import { describe, expect, it } from "vitest";

import { readAdminPlace } from "@/lib/adminAddress";

describe("readAdminPlace", () => {
  it("is the list of pipelines when the address names nothing", () => {
    expect(readAdminPlace("")).toEqual({ section: "pipelines", pipelineId: null, caseId: null });
  });

  it("is the pipeline or the case the address names", () => {
    expect(readAdminPlace("?pipeline=pip_1")).toEqual({
      section: "pipelines",
      pipelineId: "pip_1",
      caseId: null,
    });
    expect(readAdminPlace("?case=case_1")).toEqual({
      section: "cases",
      pipelineId: null,
      caseId: "case_1",
    });
  });

  it("is the list of cases at its own address", () => {
    expect(readAdminPlace("?page=cases")).toEqual({
      section: "cases",
      pipelineId: null,
      caseId: null,
    });
  });
});
