import { useEffect, useState } from "react";

import { type AdminPlace, readAdminPlace } from "@/lib/adminAddress";
import { caseHref, CASES_HREF } from "@/lib/caseAddress";
import { pipelineHref, PIPELINES_HREF } from "@/lib/pipelineAddress";

/**
 * The page the admin's address names, and ways to open another. A pipeline or a case lives in the
 * address, so a refresh or a failure doesn't lose it.
 */
export function useAdminAddress() {
  const [place, setPlace] = useState(readCurrentPlace);

  // The address is outside React: the browser's Back and Forward buttons change it on their own.
  useEffect(() => {
    function handlePopState() {
      setPlace(readCurrentPlace());
    }

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  function open(href: string) {
    window.history.pushState(null, "", href);
    setPlace(readCurrentPlace());
  }

  return {
    ...place,
    openPipeline: (pipelineId: string) => {
      open(pipelineHref(pipelineId));
    },
    closePipeline: () => {
      open(PIPELINES_HREF);
    },
    openCase: (caseId: string) => {
      open(caseHref(caseId));
    },
    closeCase: () => {
      open(CASES_HREF);
    },
  };
}

function readCurrentPlace(): AdminPlace {
  return readAdminPlace(window.location.search);
}
