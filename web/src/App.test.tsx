import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "@/App";
import { healthUnreachable } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

describe("App", () => {
  it("lays out the sidebar, the breadcrumb and the Pipelines page", () => {
    renderWithProviders(<App />);

    expect(screen.getByRole("link", { name: "Pipelines" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent(
      "SetupPipelines",
    );
    expect(screen.getByRole("heading", { name: "KYC pipelines" })).toBeInTheDocument();
  });

  it("shows the engine online once the health check passes", async () => {
    renderWithProviders(<App />);

    expect(await screen.findByText("Engine online")).toBeInTheDocument();
  });

  it("shows the engine offline when it can't be reached", async () => {
    server.use(healthUnreachable());

    renderWithProviders(<App />);

    expect(await screen.findByText("Engine offline")).toBeInTheDocument();
  });

  it("switches to the dark theme and remembers the choice", async () => {
    const { user } = renderWithProviders(<App />);

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(document.documentElement).toHaveClass("dark");
    expect(window.localStorage.getItem("casefile-theme")).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeInTheDocument();
  });

  it("starts from the theme the user chose last time", () => {
    window.localStorage.setItem("casefile-theme", "dark");

    renderWithProviders(<App />);

    expect(document.documentElement).toHaveClass("dark");
  });
});
