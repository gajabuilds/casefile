/**
 * Where a case lives in the address: ?case=case_…, on the customer's name and on the admin's. The
 * admin also has a list of every case. A refresh or a bookmark keeps each one open.
 */

const CASE_PARAM = "case";
const PAGE_PARAM = "page";
const CASES_PAGE = "cases";

/** The address of the admin's list of cases. */
export const CASES_HREF = `/?${PAGE_PARAM}=${CASES_PAGE}`;

/** Whether an address's query string names the list of cases. */
export function isCasesList(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.get(PAGE_PARAM) === CASES_PAGE;
}

/** The case id an address's query string names, or null when it names none. */
export function readCaseId(search: string): string | null {
  const params = new URLSearchParams(search);
  const caseId = params.get(CASE_PARAM);
  const hasCaseId = caseId !== null && caseId !== "";

  return hasCaseId ? caseId : null;
}

/** The address of one case. */
export function caseHref(caseId: string): string {
  const params = new URLSearchParams({ [CASE_PARAM]: caseId });
  return `/?${params.toString()}`;
}
