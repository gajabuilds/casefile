/** Default engine answers for tests, built from synthetic data, and swaps for the cases tests need. */

import { delay, http, HttpResponse, type JsonBodyType } from "msw";

import type {
  FetchPipelineResponse,
  PipelineItem,
  Requirement,
  Research,
  ReviewNote,
  Rule,
  RuleSet,
  Source,
} from "@/api/builder";

export const TRACE_ID = "4bf92f3577b34da6a3ce929d0e0e4736";
export const PIPELINE_ID = "pip_01JFSYNTHETICSPECIMEN0000";

const HEALTH_PATH = "/api/v1/health";
const PIPELINES_PATH = "/api/v1/pipelines";
const PIPELINE_PATH = "/api/v1/pipelines/:pipelineId";
const RESEARCH_PATH = "/api/v1/pipelines/:pipelineId/research";
const SOURCES_PATH = "/api/v1/pipelines/:pipelineId/sources";
const RULES_PATH = "/api/v1/pipelines/:pipelineId/rules";
const APPROVAL_PATH = "/api/v1/pipelines/:pipelineId/approval";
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
          status: "pending",
          problem: null,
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
  ruleSet: null,
  approvedAt: null,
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
    approvedAt: null,
  },
  {
    pipelineId: PIPELINE_ID,
    country: "Saudi Arabia",
    customer: "Individual",
    product: "Investment account",
    createdAt: "2026-12-20T09:30:00Z",
    status: "sources_ready",
    errorCode: null,
    approvedAt: null,
  },
  {
    pipelineId: "pip_01JFSYNTHETICFAILED000000",
    country: "United Arab Emirates",
    customer: "Individual",
    product: "Remittance",
    createdAt: "2026-12-19T08:15:00Z",
    status: "failed",
    errorCode: "ai_unavailable",
    approvedAt: null,
  },
];

const ACCEPTED = { pipelineId: PIPELINE_ID, status: "researching" };
const RESEARCHING = { ...SPECIMEN_PIPELINE, status: "researching", research: null };
const SAVING = { ...SPECIMEN_PIPELINE, status: "saving_pages" };
const DRAFTING = { ...SPECIMEN_PIPELINE, status: "drafting" };

/** What step 5 lists for the specimen page: one source of funds requirement, quoting it. */
export const SPECIMEN_REQUIREMENT: Requirement = {
  description: "Establish where each investor's money comes from before opening the account.",
  quote: "Banks shall establish the source of funds of each investor.",
  url: "https://rulebook.sama.gov.sa/en/specimen-source-of-funds",
};

/** A requirement that disagrees with SPECIMEN_REQUIREMENT about the amount, from another page. */
export const SPECIMEN_OTHER_REQUIREMENT: Requirement = {
  description: "Establish where the money comes from for deposits over 50,000.",
  quote: "Banks shall establish the source of funds for deposits of more than 50,000.",
  url: "https://rulebook.sama.gov.sa/en/specimen-deposits",
};

/** What step 5 notes when two requirements disagree. */
export const SPECIMEN_CONFLICT_NOTE: ReviewNote = {
  kind: "conflict",
  note: "Two amounts for source of funds evidence.",
  detail: "One page asks every investor, the other only for deposits over 50,000.",
  isFixed: false,
  requirements: [SPECIMEN_REQUIREMENT, SPECIMEN_OTHER_REQUIREMENT],
};

/** What step 5 records when it removes a requirement listed twice. */
export const SPECIMEN_FIXED_NOTE: ReviewNote = {
  kind: "duplicate",
  note: "Source of funds was listed twice.",
  detail: "Both requirements ask where the investor's money comes from.",
  isFixed: true,
  requirements: [SPECIMEN_REQUIREMENT, SPECIMEN_OTHER_REQUIREMENT],
};

/** The test pipeline once step 4 saved its page and step 5 listed what it requires. */
export const EXTRACTED_PIPELINE: FetchPipelineResponse = {
  ...SPECIMEN_PIPELINE,
  status: "requirements_ready",
  research: withRequirement(researchWithPage("saved", null)),
};

/** The rule step 6 drafts from SPECIMEN_REQUIREMENT: the bank statement must be recent. */
export const SPECIMEN_RULE: Rule = {
  ruleId: "bank_statement_recent",
  description: "The bank statement is at most three months old.",
  operator: "max_age",
  document: "bank_statement",
  fact: "statement_date",
  compareDocument: null,
  compareFact: null,
  maxAgeDays: 90,
  tolerancePercent: null,
  severity: "fix",
  source: {
    area: "source_of_funds",
    requirement: SPECIMEN_REQUIREMENT.description,
    quote: SPECIMEN_REQUIREMENT.quote,
    url: SPECIMEN_REQUIREMENT.url,
  },
};

/** What step 6 drafts for the specimen: one rule, and sanctions screening left to a person. */
export const SPECIMEN_RULE_SET: RuleSet = {
  documents: [
    {
      name: "bank_statement",
      description: "Your latest bank statement.",
      onlyFor: null,
      facts: [{ name: "statement_date", kind: "date" }],
    },
  ],
  rules: [SPECIMEN_RULE],
  unchecked: [
    {
      area: "source_of_funds",
      requirement: SPECIMEN_OTHER_REQUIREMENT,
      reason: "No document check can test a deposit's amount.",
    },
  ],
};

/** The test pipeline once step 6 drafted its rules. */
export const DRAFTED_PIPELINE: FetchPipelineResponse = {
  ...EXTRACTED_PIPELINE,
  status: "draft",
  ruleSet: SPECIMEN_RULE_SET,
};

/** The test pipeline once the admin approved its rules. */
export const APPROVED_PIPELINE: FetchPipelineResponse = {
  ...DRAFTED_PIPELINE,
  status: "approved",
  approvedAt: "2026-12-21T12:00:00Z",
};

/** The test pipeline whose drafting stopped: its requirements wait for the rules. */
export const DRAFT_FAILED_PIPELINE: FetchPipelineResponse = {
  ...EXTRACTED_PIPELINE,
  errorCode: "ai_unavailable",
};

/** The test pipeline handed back for review: its page is saved, but listing stopped. */
export const EXTRACT_FAILED_PIPELINE: FetchPipelineResponse = {
  ...SPECIMEN_PIPELINE,
  errorCode: "ai_unavailable",
  research: researchWithPage("saved", null),
};

/** The test pipeline handed back for review: step 4 couldn't open its page. */
export const BLOCKED_PIPELINE: FetchPipelineResponse = {
  ...SPECIMEN_PIPELINE,
  research: researchWithPage("blocked", "unreachable"),
};

/** The specimen research, with its page as step 4 left it. */
function researchWithPage(
  status: Source["status"],
  problem: Exclude<Source["problem"], undefined>,
): Research {
  const areas = SPECIMEN_RESEARCH.areas.map((area) => ({
    ...area,
    sources: area.sources.map((source) => ({ ...source, status, problem })),
  }));

  return { ...SPECIMEN_RESEARCH, areas };
}

/** The research, with SPECIMEN_REQUIREMENT for its area. */
function withRequirement(research: Research): Research {
  const areas = research.areas.map((area) => ({ ...area, requirements: [SPECIMEN_REQUIREMENT] }));

  return { ...research, areas };
}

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
    return HttpResponse.json(SAVING, { status: 202, headers: TRACE_HEADERS });
  }),
  http.post(RULES_PATH, () => {
    return HttpResponse.json(DRAFTING, { status: 202, headers: TRACE_HEADERS });
  }),
  http.patch(RULES_PATH, () => {
    return HttpResponse.json(SPECIMEN_RULE_SET, { headers: TRACE_HEADERS });
  }),
  http.post(APPROVAL_PATH, () => {
    return HttpResponse.json(APPROVED_PIPELINE, { status: 201, headers: TRACE_HEADERS });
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

/**
 * The pipeline's sources wait for review until the app confirms them. The confirm route answers
 * saving_pages, and from then on the pipeline is `read`: its rules drafted, or handed back.
 */
export function pagesReadOnceConfirmed(read: FetchPipelineResponse = DRAFTED_PIPELINE) {
  let isConfirmed = false;

  return [
    http.get(PIPELINE_PATH, () => {
      return HttpResponse.json(isConfirmed ? read : SPECIMEN_PIPELINE, { headers: TRACE_HEADERS });
    }),
    http.post(SOURCES_PATH, () => {
      isConfirmed = true;
      return HttpResponse.json(SAVING, { status: 202, headers: TRACE_HEADERS });
    }),
  ];
}

/** The rules route answers with this status and body, as the engine would. */
export function rulesAnswers(status: number, body: JsonBodyType) {
  return http.post(RULES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/**
 * The pipeline's drafting stopped, until the app asks for the rules again. The rules route answers
 * drafting, and from then on the pipeline is `drafted`: its rules drafted, or handed back. Each
 * request's address goes to `onRequest`.
 */
export function rulesDraftedOnceStarted(
  drafted: FetchPipelineResponse = DRAFTED_PIPELINE,
  onRequest: (path: string) => void = () => undefined,
) {
  let isStarted = false;

  return [
    http.get(PIPELINE_PATH, () => {
      const pipeline = isStarted ? drafted : DRAFT_FAILED_PIPELINE;
      return HttpResponse.json(pipeline, { headers: TRACE_HEADERS });
    }),
    http.post(RULES_PATH, ({ request }) => {
      isStarted = true;
      onRequest(new URL(request.url).pathname);
      return HttpResponse.json(DRAFTING, { status: 202, headers: TRACE_HEADERS });
    }),
  ];
}

/** The rule edit route saves, hands each body to `onRequest`, and answers with `ruleSet`. */
export function ruleEditsRecord(
  onRequest: (body: unknown) => void,
  ruleSet: JsonBodyType = SPECIMEN_RULE_SET,
) {
  return http.patch(RULES_PATH, async ({ request }) => {
    const body: unknown = await request.json();
    onRequest(body);
    return HttpResponse.json(ruleSet, { headers: TRACE_HEADERS });
  });
}

/** The rule edit route answers with this status and body, as the engine would. */
export function ruleEditsAnswer(status: number, body: JsonBodyType) {
  return http.patch(RULES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The approval route answers with this status and body, as the engine would. */
export function approvalAnswers(status: number, body: JsonBodyType) {
  return http.post(APPROVAL_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}
