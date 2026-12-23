/**
 * The customer's name for the app, and the link the admin sends them. It opens a pipeline:
 * customer.casefile.localhost/?pipeline=pip_…, the same link for every customer. Once a customer
 * starts, their own case is in the address instead: see lib/caseAddress.ts.
 */

import { pipelineHref } from "@/lib/pipelineAddress";

const CUSTOMER_NAME = "customer.";

// The admin's name at the start of a hostname, as in "admin.casefile.localhost".
const ADMIN_NAME = /^admin\./;

/** Whether the app was opened at the customer's name, such as customer.casefile.localhost. */
export function isCustomerAddress(hostname: string): boolean {
  return hostname.startsWith(CUSTOMER_NAME);
}

/** The link the admin sends to customers of a pipeline, from the origin the admin is on. */
export function customerLink(pipelineId: string, adminOrigin: string): string {
  const link = new URL(pipelineHref(pipelineId), adminOrigin);
  link.hostname = link.hostname.replace(ADMIN_NAME, "");
  link.hostname = `${CUSTOMER_NAME}${link.hostname}`;

  return link.href;
}
