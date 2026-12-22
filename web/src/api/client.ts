/**
 * The one place that talks to the engine over HTTP. Every failure becomes an ApiError, with a
 * stable code and the trace id the engine gave the request.
 *
 * The engine answers errors as `{"detail": ...}`: a reason string when it turned a request
 * down, or FastAPI's list of field problems. This file turns both into ApiError codes, so
 * nothing outside api/ reads a status number or a response body.
 */

const TRACE_ID_HEADER = "X-Trace-Id";

// The statuses whose meaning the app relies on; every other failure is an engine error.
const UNPROCESSABLE_CONTENT = 422;
const CODES_BY_STATUS: Record<number, ApiErrorCode> = {
  404: "not_found",
  409: "conflict",
  502: "upstream_failed",
};

/** Each way a call can fail. lib/errorMessages.ts has the words for each. */
export type ApiErrorCode =
  | "request_rejected" // 422 with a reason: the engine read the request and turned it down
  | "invalid_fields" // 422 with a list: some fields failed the engine's validation
  | "upstream_failed" // 502: the AI or the web search failed; the request itself was fine
  | "not_found" // 404: nothing has the id the call asked for
  | "conflict" // 409: the action doesn't fit where the record stands, such as research running
  | "engine_error" // any other failure inside the engine
  | "network_error"; // no answer at all: the engine couldn't be reached

/** A successful answer, with the engine's trace id for it. */
export type ApiResponse<Data> = {
  data: Data;
  traceId: string | null;
};

type ApiErrorDetails = {
  code: ApiErrorCode;
  message: string;
  traceId: string | null;
  reason?: string | null;
  invalidFields?: string[];
};

/** A call to the engine that failed. */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly traceId: string | null;
  /** For request_rejected: the engine's reason, written for the admin to read. */
  readonly reason: string | null;
  /** For invalid_fields: the request fields the engine turned down, such as "country". */
  readonly invalidFields: string[];

  constructor(details: ApiErrorDetails) {
    super(details.message);
    this.name = "ApiError";
    this.code = details.code;
    this.traceId = details.traceId;
    this.reason = details.reason ?? null;
    this.invalidFields = details.invalidFields ?? [];
  }
}

/** Call the engine and return its JSON answer. Throws an ApiError for anything but a 2xx. */
export async function requestJson<Data>(
  path: string,
  init: RequestInit = {},
): Promise<ApiResponse<Data>> {
  const response = await send(path, init);
  const traceId = response.headers.get(TRACE_ID_HEADER);

  if (!response.ok) {
    const detail = await readDetail(response);
    throw toApiError(response.status, detail, traceId);
  }

  const body = await readBody(response);

  if (body === null) {
    throw new ApiError({ code: "engine_error", message: "The answer wasn't JSON.", traceId });
  }

  return { data: body as Data, traceId };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch {
    throw new ApiError({
      code: "network_error",
      message: `The engine could not be reached at ${path}.`,
      traceId: null,
    });
  }
}

/** FastAPI puts what went wrong in `detail`. Any other body has no detail to read. */
async function readDetail(response: Response): Promise<unknown> {
  const body = await readBody(response);
  const hasDetail = typeof body === "object" && body !== null && "detail" in body;

  return hasDetail ? body.detail : null;
}

/** The parsed JSON body, or null when the body isn't JSON, such as a proxy's error page. */
async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();

  try {
    const body: unknown = JSON.parse(text);
    return body;
  } catch {
    return null;
  }
}

function toApiError(status: number, detail: unknown, traceId: string | null): ApiError {
  const isUnprocessable = status === UNPROCESSABLE_CONTENT;
  const message = `The engine answered ${status}.`;

  if (isUnprocessable && typeof detail === "string") {
    return new ApiError({ code: "request_rejected", message, traceId, reason: detail });
  }

  if (isUnprocessable && Array.isArray(detail)) {
    const invalidFields = readInvalidFields(detail);
    return new ApiError({ code: "invalid_fields", message, traceId, invalidFields });
  }

  const code = CODES_BY_STATUS[status] ?? "engine_error";
  return new ApiError({ code, message, traceId });
}

/** FastAPI names each bad field by where it sits: ["body", "country"] or ["body", "sources", 0]. */
function readInvalidFields(problems: unknown[]): string[] {
  const fields = new Set<string>();

  for (const problem of problems) {
    const hasLocation = typeof problem === "object" && problem !== null && "loc" in problem;
    const location: unknown = hasLocation ? problem.loc : null;
    const field: unknown = Array.isArray(location) ? location[1] : null;

    if (typeof field === "string") {
      fields.add(field);
    }
  }

  return [...fields];
}
