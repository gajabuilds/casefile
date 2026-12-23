/**
 * The customer's addresses. The link the admin sends opens a pipeline:
 * customer.casefile.localhost/?pipeline=pip_…, the same link for every customer. Once a customer
 * starts, their own case is in the address: ?case=case_…, so a refresh or a bookmark keeps it.
 */

import { pipelineHref } from "@/lib/pipelineAddress";

const CUSTOMER_NAME = "customer.";
const CASE_PARAM = "case";

// The admin's name at the start of a hostname, as in "admin.casefile.localhost".
const ADMIN_NAME = /^admin\./;

/** Whether the app was opened at the customer's name, such as customer.casefile.localhost. */
export function isCustomerAddress(hostname: string): boolean {
  return hostname.startsWith(CUSTOMER_NAME);
}

/** The case id an address's query string names, or null when it names none. */
export function readCaseId(search: string): string | null {
  const params = new URLSearchParams(search);
  const caseId = params.get(CASE_PARAM);
  const hasCaseId = caseId !== null && caseId !== "";

  return hasCaseId ? caseId : null;
}

/** The address of one customer's case. */
export function caseHref(caseId: string): string {
  const params = new URLSearchParams({ [CASE_PARAM]: caseId });
  return `/?${params.toString()}`;
}

/** The link the admin sends to customers of a pipeline, from the origin the admin is on. */
export function customerLink(pipelineId: string, adminOrigin: string): string {
  const link = new URL(pipelineHref(pipelineId), adminOrigin);
  link.hostname = link.hostname.replace(ADMIN_NAME, "");
  link.hostname = `${CUSTOMER_NAME}${link.hostname}`;

  return link.href;
}
