/** Default engine answers for tests, built from synthetic data, and swaps for the cases tests need. */

import { delay, http, HttpResponse, type JsonBodyType } from "msw";

export const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";
export const PIPELINE_ID = "pip_01JFSYNTHETICSPECIMEN0000";

const HEALTH_PATH = "/api/v1/health";
const PIPELINES_PATH = "/api/v1/pipelines";
const PIPELINE_PATH = "/api/v1/pipelines/:pipelineId";
const TRACE_HEADERS = { "X-Trace-Id": TRACE_ID };

/** What research finds for every test pipeline: one area, with one official page. */
export const SPECIMEN_RESEARCH = {
  intent: {
    country: "Saudi Arabia",
    customer: "Individual",
    product: "Investment account",
    documents: [],
    summary: "Onboard Saudi resident investors with identity and address checks.",
  },
  areas: [
    {
      area: "source_of_funds",
      reason: "Saudi rules require checking where an investor's money comes from.",
      sources: [
        {
          url: "https://rulebook.sama.gov.sa/en/specimen-source-of-funds",
          title: "Source of funds | SAMA Rulebook (specimen)",
          reason: "SAMA's official rule on source of funds checks.",
          quote: "Banks shall establish the source of funds of each investor.",
        },
      ],
    },
  ],
};

const ACCEPTED = { pipelineId: PIPELINE_ID, status: "researching" };
const SOURCES_READY = {
  pipelineId: PIPELINE_ID,
  status: "sources_ready",
  errorCode: null,
  research: SPECIMEN_RESEARCH,
};

/** The engine is up, every setup is accepted, and its research has finished by the first look. */
export const handlers = [
  http.get(HEALTH_PATH, () => {
    return HttpResponse.json({ status: "ok", database: "ok" }, { headers: TRACE_HEADERS });
  }),
  http.post(PIPELINES_PATH, () => {
    return HttpResponse.json(ACCEPTED, { status: 202, headers: TRACE_HEADERS });
  }),
  http.get(PIPELINE_PATH, () => {
    return HttpResponse.json(SOURCES_READY, { headers: TRACE_HEADERS });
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
    return HttpResponse.json(ACCEPTED, { status: 202, headers: TRACE_HEADERS });
  });
}

/** The pipeline route answers with this status and body, as the engine would. */
export function pipelineAnswers(status: number, body: JsonBodyType) {
  return http.get(PIPELINE_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The pipeline is still researching every time the app asks. */
export function pipelineResearching() {
  return pipelineAnswers(200, {
    pipelineId: PIPELINE_ID,
    status: "researching",
    errorCode: null,
    research: null,
  });
}

/** The pipeline's research failed, with this engine error code. */
export function pipelineFailed(errorCode: string) {
  return pipelineAnswers(200, {
    pipelineId: PIPELINE_ID,
    status: "failed",
    errorCode,
    research: null,
  });
}
