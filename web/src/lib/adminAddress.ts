/** Reads what the admin's address names: a part of the app, and the pipeline or case open in it. */

import { isCasesList, readCaseId } from "@/lib/caseAddress";
import { readPipelineId } from "@/lib/pipelineAddress";

/** The two parts of the admin's app, as the sidebar lists them. */
export type AdminSection = "pipelines" | "cases";

/** Where the admin is. With no pipeline and no case, it is the section's own list. */
export type AdminPlace = {
  section: AdminSection;
  pipelineId: string | null;
  caseId: string | null;
};

/** The place an address's query string names: the pipelines, unless it names the cases or one. */
export function readAdminPlace(search: string): AdminPlace {
  const caseId = readCaseId(search);
  const isCases = caseId !== null || isCasesList(search);

  if (isCases) {
    return { section: "cases", pipelineId: null, caseId };
  }

  return { section: "pipelines", pipelineId: readPipelineId(search), caseId: null };
}
