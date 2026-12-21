/** Default engine answers for tests, built from synthetic data, and swaps for the cases tests need. */

import { delay, http, HttpResponse, type JsonBodyType } from "msw";

export const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";
export const PIPELINE_ID = "pip_01JFSYNTHETICSPECIMEN0000";

const HEALTH_PATH = "/api/v1/health";
const PIPELINES_PATH = "/api/v1/pipelines";
const TRACE_HEADERS = { "X-Trace-Id": TRACE_ID };

/** The engine is up, and every setup succeeds. */
export const handlers = [
  http.get(HEALTH_PATH, () => {
    return HttpResponse.json({ status: "ok", database: "ok" }, { headers: TRACE_HEADERS });
  }),
  http.post(PIPELINES_PATH, () => {
    return HttpResponse.json({ pipelineId: PIPELINE_ID }, { status: 201, headers: TRACE_HEADERS });
  }),
];

/** The health route answers with this status and body. */
export function healthAnswers(status: number, body: JsonBodyType) {
  return http.get(HEALTH_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The health route can't be reached at all. */
export function healthUnreachable() {
  return http.get(HEALTH_PATH, () => HttpResponse.error());
}

/** The setup route answers with this status and body, as the engine would. */
export function setupAnswers(status: number, body: JsonBodyType) {
  return http.post(PIPELINES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The setup route keeps working and never answers, like a long research. */
export function setupNeverAnswers() {
  return http.post(PIPELINES_PATH, async () => {
    await delay("infinite");
    return HttpResponse.json({});
  });
}

/** The setup route can't be reached at all. */
export function setupUnreachable() {
  return http.post(PIPELINES_PATH, () => HttpResponse.error());
}

/** The setup route succeeds, and hands each request body it gets to `onRequest`. */
export function setupRecords(onRequest: (body: unknown) => void) {
  return http.post(PIPELINES_PATH, async ({ request }) => {
    const body: unknown = await request.json();
    onRequest(body);
    return HttpResponse.json({ pipelineId: PIPELINE_ID }, { status: 201, headers: TRACE_HEADERS });
  });
}
