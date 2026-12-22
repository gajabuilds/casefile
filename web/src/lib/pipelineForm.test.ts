import { describe, expect, it } from "vitest";

import {
  EMPTY_PIPELINE_FORM,
  messagesForFields,
  PIPELINE_EXAMPLES,
  type PipelineFormValues,
  splitSources,
  toPipelineFormValues,
  toPipelineRequest,
  validatePipelineForm,
} from "@/lib/pipelineForm";

function buildValues(overrides: Partial<PipelineFormValues> = {}): PipelineFormValues {
  return {
    country: "Saudi Arabia",
    customer: "Individual",
    product: "Investment account",
    instruction: "Check identity and address.",
    sources: "",
    ...overrides,
  };
}

describe("validatePipelineForm", () => {
  it("accepts a complete request with no sources", () => {
    expect(validatePipelineForm(buildValues())).toEqual({});
  });

  it("asks for every required field that is empty", () => {
    const errors = validatePipelineForm(EMPTY_PIPELINE_FORM);

    expect(Object.keys(errors)).toEqual(["country", "customer", "product", "instruction"]);
  });

  it("counts a field of only spaces as empty, as the engine does", () => {
    const errors = validatePipelineForm(buildValues({ country: "   " }));

    expect(errors.country).toBe("Enter the country you onboard customers in.");
  });

  it("accepts https links, one per line, with blank lines between them", () => {
    const sources = "https://www.sama.gov.sa/en-US/Laws\n\n  https://www.cma.org.sa/en  ";

    expect(validatePipelineForm(buildValues({ sources }))).toEqual({});
  });

  it("turns down a source that isn't https", () => {
    const errors = validatePipelineForm(buildValues({ sources: "http://www.sama.gov.sa" }));

    expect(errors.sources).toMatch(/https:\/\//);
  });

  it("turns down a source that isn't a link at all", () => {
    const errors = validatePipelineForm(buildValues({ sources: "the central bank website" }));

    expect(errors.sources).toBeDefined();
  });

  it("passes both worked examples", () => {
    for (const example of PIPELINE_EXAMPLES) {
      expect(validatePipelineForm(example.values)).toEqual({});
    }
  });
});

describe("messagesForFields", () => {
  it("gives the form's own message for each field the engine turned down", () => {
    const errors = messagesForFields(["country", "sources"]);

    expect(errors.country).toBe("Enter the country you onboard customers in.");
    expect(errors.sources).toMatch(/https:\/\//);
  });

  it("ignores fields the form doesn't have", () => {
    expect(messagesForFields(["pipelineName"])).toEqual({});
  });
});

describe("splitSources", () => {
  it("returns one link per non-blank line, trimmed", () => {
    expect(splitSources(" https://a.example \r\n\nhttps://b.example")).toEqual([
      "https://a.example",
      "https://b.example",
    ]);
  });
});

describe("toPipelineRequest", () => {
  it("trims every field and splits the sources", () => {
    const values = buildValues({ country: "  Saudi Arabia ", sources: "https://a.example\n" });

    expect(toPipelineRequest(values)).toEqual({
      country: "Saudi Arabia",
      customer: "Individual",
      product: "Investment account",
      instruction: "Check identity and address.",
      sources: ["https://a.example"],
    });
  });
});

describe("toPipelineFormValues", () => {
  it("puts a saved request back in the form, with the sources box empty", () => {
    const saved = {
      country: "Saudi Arabia",
      customer: "Individual",
      product: "Investment account",
      instruction: "Check identity and address.",
    };

    expect(toPipelineFormValues(saved)).toEqual({ ...saved, sources: "" });
  });
});
