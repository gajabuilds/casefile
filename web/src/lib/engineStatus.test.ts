import { describe, expect, it } from "vitest";

import { engineStatusLabel } from "@/lib/engineStatus";

describe("engineStatusLabel", () => {
  it("says the engine is online when it is", () => {
    expect(engineStatusLabel("online")).toBe("Engine online");
  });

  it("names the database when only the database is down", () => {
    expect(engineStatusLabel("degraded")).toBe("Database unreachable");
  });

  it("says the engine is offline when it can't be reached", () => {
    expect(engineStatusLabel("offline")).toBe("Engine offline");
  });
});
