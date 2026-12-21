import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useEngineStatus } from "@/hooks/useEngineStatus";
import { healthAnswers, healthUnreachable } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

describe("useEngineStatus", () => {
  it("is checking until the health check answers", () => {
    const { result } = renderHookWithProviders(useEngineStatus);

    expect(result.current).toBe("checking");
  });

  it("is online when the engine and its database are up", async () => {
    const { result } = renderHookWithProviders(useEngineStatus);

    await waitFor(() => {
      expect(result.current).toBe("online");
    });
  });

  it("is degraded when the engine answers but its database is down", async () => {
    server.use(healthAnswers(200, { status: "degraded", database: "unreachable" }));

    const { result } = renderHookWithProviders(useEngineStatus);

    await waitFor(() => {
      expect(result.current).toBe("degraded");
    });
  });

  it("is offline when the engine can't be reached", async () => {
    server.use(healthUnreachable());

    const { result } = renderHookWithProviders(useEngineStatus);

    await waitFor(() => {
      expect(result.current).toBe("offline");
    });
  });
});
