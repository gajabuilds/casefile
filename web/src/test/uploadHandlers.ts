/** Swaps for the upload route's answers in tests, and for Submit documents, which follows it. */

import { delay, http, HttpResponse, type JsonBodyType } from "msw";

import { CHECKING_IQAMA, CHECKS_PATH, DOCUMENTS_PATH, TRACE_HEADERS } from "@/test/caseHandlers";

/** Uploading hands its form to onRequest, a file as its name, then works as usual. */
export function uploadRecords(onRequest: (form: Record<string, string>) => void) {
  return http.post(DOCUMENTS_PATH, async ({ request }) => {
    const fields = new URLSearchParams(await request.text());
    onRequest(Object.fromEntries(fields));
    return HttpResponse.json(CHECKING_IQAMA, { status: 202, headers: TRACE_HEADERS });
  });
}

/** Uploading answers with this status and body. */
export function uploadAnswers(status: number, body: JsonBodyType) {
  return http.post(DOCUMENTS_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** Uploading never answers, so the row stays on "Uploading…". */
export function uploadNeverAnswers() {
  return http.post(DOCUMENTS_PATH, async () => {
    await delay("infinite");
    return HttpResponse.json(CHECKING_IQAMA);
  });
}

/** Submitting the documents answers with this status and body. */
export function checksAnswer(status: number, body: JsonBodyType) {
  return http.post(CHECKS_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** Submitting the documents never answers, so the button stays on "Submitting…". */
export function checksNeverAnswer() {
  return http.post(CHECKS_PATH, async () => {
    await delay("infinite");
    return HttpResponse.json(CHECKING_IQAMA);
  });
}
