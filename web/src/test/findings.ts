/** What the engine finds to fix on a customer's documents, for tests, built from synthetic data. */

import type { CaseFinding } from "@/api/checker";
import { UPLOADED_IQAMA } from "@/test/caseHandlers";

/** The test customer's Iqama has expired. */
export const EXPIRED_IQAMA: CaseFinding = {
  ruleId: "iqama_not_expired",
  message: "The iqama expired on 30 Nov 2025.",
  evidence: [
    {
      document: "iqama",
      documentId: UPLOADED_IQAMA.documentId,
      page: 1,
      quote: "Expiry date 30 November 2025",
    },
  ],
};

/** The test customer's Iqama doesn't show their name. */
export const NAMELESS_IQAMA: CaseFinding = {
  ruleId: "iqama_shows_name",
  message: "We couldn't find the full name on the iqama.",
  evidence: [{ document: "iqama", documentId: UPLOADED_IQAMA.documentId, page: null, quote: null }],
};
