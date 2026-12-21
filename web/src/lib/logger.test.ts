import { describe, expect, it, vi } from "vitest";

import { logger } from "@/lib/logger";

describe("logger", () => {
  it("writes the event name and its fields to the console", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    logger.error("api_call_failed", { code: "engine_error", traceId: "4bf92f35" });

    expect(consoleError).toHaveBeenCalledWith("[casefile] api_call_failed", {
      code: "engine_error",
      traceId: "4bf92f35",
    });
  });
});
