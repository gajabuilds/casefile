import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EngineIndicator } from "@/components/EngineIndicator";
import { renderWithProviders } from "@/test/render";

describe("EngineIndicator", () => {
  it("says in words that the engine is online, not only with a green dot", () => {
    renderWithProviders(<EngineIndicator status="online" />);

    expect(screen.getByRole("status")).toHaveTextContent("Engine online");
  });

  it("says when the engine is offline", () => {
    renderWithProviders(<EngineIndicator status="offline" />);

    expect(screen.getByRole("status")).toHaveTextContent("Engine offline");
  });
});
