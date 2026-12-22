import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useSourceReview } from "@/hooks/useSourceReview";
import { confirmAnswers, PIPELINE_ID, reviewAnswers, reviewRecords } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

const REVIEW = {
  summary: "Saudi investors.",
  areas: [{ area: "source_of_funds", sourceUrls: ["https://www.sama.gov.sa/en/funds"] }],
};

describe("useSourceReview", () => {
  it("sends the review, and closes the editor once it is saved", async () => {
    const bodies: unknown[] = [];
    server.use(
      reviewRecords((body) => {
        bodies.push(body);
      }),
    );
    const { result } = renderHookWithProviders(() => useSourceReview(PIPELINE_ID));

    act(() => {
      result.current.startEditing();
    });
    act(() => {
      result.current.save(REVIEW);
    });

    await waitFor(() => {
      expect(result.current.isEditing).toBe(false);
    });
    expect(bodies).toEqual([REVIEW]);
  });

  it("keeps the editor open, with why, when the engine turns the review down", async () => {
    server.use(reviewAnswers(422, { detail: "research found no area called income" }));
    const { result } = renderHookWithProviders(() => useSourceReview(PIPELINE_ID));

    act(() => {
      result.current.startEditing();
    });
    act(() => {
      result.current.save(REVIEW);
    });

    await waitFor(() => {
      expect(result.current.saveFailure?.code).toBe("request_rejected");
    });
    expect(result.current.saveFailure?.reason).toBe("research found no area called income");
    expect(result.current.isEditing).toBe(true);
  });

  it("says why confirming failed, and clears it when the admin starts editing", async () => {
    server.use(confirmAnswers(409, { detail: "not waiting for review" }));
    const { result } = renderHookWithProviders(() => useSourceReview(PIPELINE_ID));

    act(() => {
      result.current.confirm();
    });
    await waitFor(() => {
      expect(result.current.confirmFailure?.code).toBe("conflict");
    });
    act(() => {
      result.current.startEditing();
    });

    await waitFor(() => {
      expect(result.current.confirmFailure).toBeNull();
    });
  });
});
