/** Facts as the engine reads them on a document, for tests, built from synthetic data. */

import type { CaseFact } from "@/api/checker";

/** The date on the test customer's Iqama, found on its page. */
export const EXPIRY_DATE: CaseFact = {
  name: "expiry_date",
  kind: "date",
  status: "verified",
  value: "2027-11-30",
  page: 1,
  quote: "Expiry date 30 November 2027",
};

/** A fact the document doesn't show. */
export const MISSING_NAME: CaseFact = {
  name: "full_name",
  kind: "text",
  status: "not_found",
  value: null,
  page: null,
  quote: null,
};
