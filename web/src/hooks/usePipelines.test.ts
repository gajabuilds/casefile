import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PipelineItem } from "@/api/builder";
import { listPollIntervalFor, usePipelines } from "@/hooks/usePipelines";
import { listAnswers, listSpecimens, SPECIMEN_PIPELINE_ITEMS } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

function itemsWith(...statuses: PipelineItem["status"][]): PipelineItem[] {
  const [template] = SPECIMEN_PIPELINE_ITEMS;

  if (template === undefined) {
    throw new Error("The specimen list is empty.");
  }

  return statuses.map((status) => ({ ...template, status }));
}

describe("listPollIntervalFor", () => {
  it("keeps asking every two seconds while a pipeline researches", () => {
    const items = itemsWith("sources_ready", "researching");

    expect(listPollIntervalFor({ items })).toBe(2000);
  });

  it("stops asking once every pipeline's research has ended", () => {
    const items = itemsWith("sources_ready", "failed");

    expect(listPollIntervalFor({ items })).toBe(false);
  });

  it("asks nothing more of an empty list, or before the first answer", () => {
    expect(listPollIntervalFor({ items: [] })).toBe(false);
    expect(listPollIntervalFor(undefined)).toBe(false);
  });
});

describe("usePipelines", () => {
  it("fetches every pipeline, in the engine's order", async () => {
    server.use(listSpecimens());

    const { result } = renderHookWithProviders(usePipelines);

    await waitFor(() => {
      expect(result.current.data?.items).toEqual(SPECIMEN_PIPELINE_ITEMS);
    });
  });

  it("fails with the engine's code when the list can't be read", async () => {
    server.use(listAnswers(500, { detail: "Internal Server Error" }));

    const { result } = renderHookWithProviders(usePipelines);

    await waitFor(() => {
      expect(result.current.error?.code).toBe("engine_error");
    });
  });
});
