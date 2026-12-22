import { useEffect, useState } from "react";

import { pipelineHref, PIPELINES_HREF, readPipelineId } from "@/lib/pipelineAddress";

/**
 * The pipeline the address names, and ways to open and close one. A pipeline lives in the
 * address, so a refresh or a failure doesn't lose it.
 */
export function usePipelineAddress() {
  const [pipelineId, setPipelineId] = useState(readCurrentPipelineId);

  // The address is outside React: the browser's Back and Forward buttons change it on their own.
  useEffect(() => {
    function handlePopState() {
      setPipelineId(readCurrentPipelineId());
    }

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  function openPipeline(nextPipelineId: string) {
    window.history.pushState(null, "", pipelineHref(nextPipelineId));
    setPipelineId(nextPipelineId);
  }

  function closePipeline() {
    window.history.pushState(null, "", PIPELINES_HREF);
    setPipelineId(null);
  }

  return { pipelineId, openPipeline, closePipeline };
}

function readCurrentPipelineId(): string | null {
  return readPipelineId(window.location.search);
}
