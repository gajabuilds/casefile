import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { ApiError, requestJson } from "@/api/client";
import { TRACE_ID } from "@/test/handlers";
import { server } from "@/test/server";

const PATH = "/api/v1/specimen";
const TRACE_HEADERS = { "X-Trace-Id": TRACE_ID };

async function failureOf(call: Promise<unknown>): Promise<ApiError> {
  try {
    await call;
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error("Expected the call to fail.");
}

describe("requestJson", () => {
  it("returns the answer with the engine's trace id", async () => {
    server.use(
      http.get(PATH, () => HttpResponse.json({ name: "specimen" }, { headers: TRACE_HEADERS })),
    );

    const response = await requestJson<{ name: string }>(PATH);

    expect(response).toEqual({ data: { name: "specimen" }, traceId: TRACE_ID });
  });

  it("reads a 422 with a reason as a rejected request, keeping the reason", async () => {
    const reason = "This asks for a travel itinerary, not a KYC process.";
    server.use(
      http.get(PATH, () =>
        HttpResponse.json({ detail: reason }, { status: 422, headers: TRACE_HEADERS }),
      ),
    );

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("request_rejected");
    expect(error.reason).toBe(reason);
    expect(error.traceId).toBe(TRACE_ID);
  });

  it("reads a 422 with a list as invalid fields, naming each field once", async () => {
    const detail = [
      { type: "string_too_short", loc: ["body", "country"], msg: "Too short" },
      { type: "url_scheme", loc: ["body", "sources", 0], msg: "Bad scheme" },
      { type: "url_scheme", loc: ["body", "sources", 1], msg: "Bad scheme" },
    ];
    server.use(http.get(PATH, () => HttpResponse.json({ detail }, { status: 422 })));

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("invalid_fields");
    expect(error.invalidFields).toEqual(["country", "sources"]);
  });

  it("reads a 502 as a failure upstream of the engine", async () => {
    server.use(
      http.get(PATH, () => HttpResponse.json({ detail: "Search failed" }, { status: 502 })),
    );

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("upstream_failed");
  });

  it("reads a 404 as nothing found with that id", async () => {
    server.use(
      http.get(PATH, () =>
        HttpResponse.json({ detail: "not found" }, { status: 404, headers: TRACE_HEADERS }),
      ),
    );

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("not_found");
    expect(error.traceId).toBe(TRACE_ID);
  });

  it("reads a 409 as an action that doesn't fit, such as research that still runs", async () => {
    server.use(
      http.get(PATH, () =>
        HttpResponse.json({ detail: "still running" }, { status: 409, headers: TRACE_HEADERS }),
      ),
    );

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("conflict");
  });

  it("reads any other failure as an engine error, even when the body isn't JSON", async () => {
    server.use(http.get(PATH, () => new HttpResponse("Internal Server Error", { status: 500 })));

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("engine_error");
    expect(error.traceId).toBeNull();
  });

  it("reads a success that isn't JSON as an engine error", async () => {
    server.use(http.get(PATH, () => new HttpResponse("<html></html>", { status: 200 })));

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("engine_error");
  });

  it("reads a call that gets no answer as a network error", async () => {
    server.use(http.get(PATH, () => HttpResponse.error()));

    const error = await failureOf(requestJson(PATH));

    expect(error.code).toBe("network_error");
    expect(error.traceId).toBeNull();
  });
});
