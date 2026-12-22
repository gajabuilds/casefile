import { describe, expect, it } from "vitest";

import { pipelineHref, readPipelineId } from "@/lib/pipelineAddress";

describe("readPipelineId", () => {
  it("reads the pipeline the address names", () => {
    expect(readPipelineId("?pipeline=pip_01JFSPECIMEN")).toBe("pip_01JFSPECIMEN");
  });

  it("names no pipeline when the address has none", () => {
    expect(readPipelineId("")).toBeNull();
    expect(readPipelineId("?other=1")).toBeNull();
  });

  it("names no pipeline when the id is left empty", () => {
    expect(readPipelineId("?pipeline=")).toBeNull();
  });
});

describe("pipelineHref", () => {
  it("puts the pipeline's id in the address", () => {
    expect(pipelineHref("pip_01JFSPECIMEN")).toBe("/?pipeline=pip_01JFSPECIMEN");
  });

  it("gives back the same id when the address is read", () => {
    const href = pipelineHref("pip_01JFSPECIMEN");
    const search = href.slice(href.indexOf("?"));

    expect(readPipelineId(search)).toBe("pip_01JFSPECIMEN");
  });
});
