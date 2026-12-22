/**
 * Where a pipeline lives in the app's address: admin.casefile.localhost/?pipeline=pip_…
 * The address keeps a pipeline open through a refresh, and lets the admin share or bookmark it.
 */

const PIPELINE_PARAM = "pipeline";

/** The address of the list of pipelines: the page with no pipeline named. */
export const PIPELINES_HREF = "/";

/** The pipeline id an address's query string names, or null when it names none. */
export function readPipelineId(search: string): string | null {
  const params = new URLSearchParams(search);
  const pipelineId = params.get(PIPELINE_PARAM);
  const hasPipelineId = pipelineId !== null && pipelineId !== "";

  return hasPipelineId ? pipelineId : null;
}

/** The address of one pipeline's page. */
export function pipelineHref(pipelineId: string): string {
  const params = new URLSearchParams({ [PIPELINE_PARAM]: pipelineId });
  return `${PIPELINES_HREF}?${params.toString()}`;
}
