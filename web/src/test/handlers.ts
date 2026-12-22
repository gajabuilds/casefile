/** Default engine answers for tests, built from synthetic data, and swaps for the cases tests need. */

import { delay, http, HttpResponse, type JsonBodyType } from "msw";

import type { FetchPipelineResponse, PipelineItem, Research } from "@/api/builder";

export const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";
export const PIPELINE_ID = "pip_01JFSYNTHETICSPECIMEN0000";

const HEALTH_PATH = "/api/v1/health";
const PIPELINES_PATH = "/api/v1/pipelines";
const PIPELINE_PATH = "/api/v1/pipelines/:pipelineId";
const RESEARCH_PATH = "/api/v1/pipelines/:pipelineId/research";
const SOURCES_PATH = "/api/v1/pipelines/:pipelineId/sources";
const TRACE_HEADERS = { "X-Trace-Id": TRACE_ID };

/** What research finds for every test pipeline: one area, with one official page. */
export const SPECIMEN_RESEARCH: Research = {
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
          origin: "ai",
        },
      ],
    },
  ],
};

/** The test pipeline as the engine gives it once its research has finished. */
export const SPECIMEN_PIPELINE: FetchPipelineResponse = {
  pipelineId: PIPELINE_ID,
  country: "Saudi Arabia",
  customer: "Individual",
  product: "Investment account",
  instruction:
    "Onboard Saudi resident investors. We need identity, address and source of funds checks.",
  createdAt: "2026-12-20T09:30:00Z",
  status: "sources_ready",
  errorCode: null,
  research: SPECIMEN_RESEARCH,
};

/** Three pipelines in the list, newest first: one researching, one ready, one failed. */
export const SPECIMEN_PIPELINE_ITEMS: PipelineItem[] = [
  {
    pipelineId: "pip_01JFSYNTHETICRESEARCHING00",
    country: "Singapore",
    customer: "Individual",
    product: "Digital wallet",
    createdAt: "2026-12-21T10:00:00Z",
    status: "researching",
    errorCode: null,
  },
  {
    pipelineId: PIPELINE_ID,
    country: "Saudi Arabia",
    customer: "Individual",
    product: "Investment account",
    createdAt: "2026-12-20T09:30:00Z",
    status: "sources_ready",
    errorCode: null,
  },
  {
    pipelineId: "pip_01JFSYNTHETICFAILED000000",
    country: "United Arab Emirates",
    customer: "Individual",
    product: "Remittance",
    createdAt: "2026-12-19T08:15:00Z",
    status: "failed",
    errorCode: "ai_unavailable",
  },
];

const ACCEPTED = { pipelineId: PIPELINE_ID, status: "researching" };
const RESEARCHING = { ...SPECIMEN_PIPELINE, status: "researching", research: null };
const CONFIRMED = { ...SPECIMEN_PIPELINE, status: "sources_confirmed" };

/**
 * The engine is up, there are no pipelines yet, every setup is accepted, and its research has
 * finished by the first look.
 */
export const handlers = [
  http.get(HEALTH_PATH, () => {
    return HttpResponse.json({ status: "ok", database: "ok" }, { headers: TRACE_HEADERS });
  }),
  http.get(PIPELINES_PATH, () => {
    return HttpResponse.json({ items: [] }, { headers: TRACE_HEADERS });
  }),
  http.post(PIPELINES_PATH, () => {
    return HttpResponse.json(ACCEPTED, { status: 202, headers: TRACE_HEADERS });
  }),
  http.get(PIPELINE_PATH, () => {
    return HttpResponse.json(SPECIMEN_PIPELINE, { headers: TRACE_HEADERS });
  }),
  http.post(RESEARCH_PATH, () => {
    return HttpResponse.json(ACCEPTED, { status: 202, headers: TRACE_HEADERS });
  }),
  http.patch(SOURCES_PATH, () => {
    return HttpResponse.json(SPECIMEN_RESEARCH, { headers: TRACE_HEADERS });
  }),
  http.post(SOURCES_PATH, () => {
    return HttpResponse.json(CONFIRMED, { status: 201, headers: TRACE_HEADERS });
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

/** The list route answers with this status and body, as the engine would. */
export function listAnswers(status: number, body: JsonBodyType) {
  return http.get(PIPELINES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The list route lists the three specimen pipelines. */
export function listSpecimens() {
  return listAnswers(200, { items: SPECIMEN_PIPELINE_ITEMS });
}

/** The list route never answers, so the list stays loading. */
export function listNeverAnswers() {
  return http.get(PIPELINES_PATH, async () => {
    await delay("infinite");
    return HttpResponse.json({});
  });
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

/** The pipeline route never answers, so the pipeline stays loading. */
export function pipelineNeverAnswers() {
  return http.get(PIPELINE_PATH, async () => {
    await delay("infinite");
    return HttpResponse.json({});
  });
}

/** The pipeline is still researching every time the app asks. */
export function pipelineResearching() {
  return pipelineAnswers(200, RESEARCHING);
}

/** The pipeline is researching the first time the app asks; after that, the default answers. */
export function pipelineResearchingOnce() {
  return http.get(
    PIPELINE_PATH,
    () => {
      return HttpResponse.json(RESEARCHING, { headers: TRACE_HEADERS });
    },
    { once: true },
  );
}

/** The pipeline's research failed, with this engine error code. */
export function pipelineFailed(errorCode: string) {
  return pipelineAnswers(200, { ...RESEARCHING, status: "failed", errorCode });
}

/** No pipeline has the id the app asks for. */
export function pipelineMissing() {
  return pipelineAnswers(404, { detail: `pipeline ${PIPELINE_ID}: not found` });
}

/** The research-again route answers with this status and body, as the engine would. */
export function researchAnswers(status: number, body: JsonBodyType) {
  return http.post(RESEARCH_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The research-again route accepts, and hands each request's address and body to `onRequest`. */
export function researchRecords(onRequest: (path: string, body: unknown) => void) {
  return http.post(RESEARCH_PATH, async ({ request }) => {
    const body: unknown = await request.json();
    onRequest(new URL(request.url).pathname, body);
    return HttpResponse.json(ACCEPTED, { status: 202, headers: TRACE_HEADERS });
  });
}

/**
 * The pipeline's research failed with this code, until the app asks to research it again: from
 * then on it is researching. Each research request's body goes to `onRequest`.
 */
export function researchFailedUntilTriedAgain(
  errorCode: string,
  onRequest: (body: unknown) => void,
) {
  let isTriedAgain = false;

  return [
    http.get(PIPELINE_PATH, () => {
      const failed = { ...RESEARCHING, status: "failed", errorCode };
      return HttpResponse.json(isTriedAgain ? RESEARCHING : failed, { headers: TRACE_HEADERS });
    }),
    http.post(RESEARCH_PATH, async ({ request }) => {
      onRequest(await request.json());
      isTriedAgain = true;
      return HttpResponse.json(ACCEPTED, { status: 202, headers: TRACE_HEADERS });
    }),
  ];
}

/** The edit route saves, hands each body to `onRequest`, and answers with `research`. */
export function reviewRecords(
  onRequest: (body: unknown) => void,
  research: JsonBodyType = SPECIMEN_RESEARCH,
) {
  return http.patch(SOURCES_PATH, async ({ request }) => {
    const body: unknown = await request.json();
    onRequest(body);
    return HttpResponse.json(research, { headers: TRACE_HEADERS });
  });
}

/** The edit route answers with this status and body, as the engine would. */
export function reviewAnswers(status: number, body: JsonBodyType) {
  return http.patch(SOURCES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The confirm route answers with this status and body, as the engine would. */
export function confirmAnswers(status: number, body: JsonBodyType) {
  return http.post(SOURCES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}
