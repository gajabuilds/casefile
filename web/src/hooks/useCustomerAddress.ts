import { useEffect, useState } from "react";

import { caseHref, readCaseId } from "@/lib/customerAddress";
import { readPipelineId } from "@/lib/pipelineAddress";

/** What the customer's address names: the pipeline of the link they were sent, or their case. */
type CustomerAddress = {
  pipelineId: string | null;
  caseId: string | null;
};

/**
 * The pipeline or case the customer's address names, and a way to open a case. A case lives in
 * the address, so a refresh keeps it open.
 */
export function useCustomerAddress() {
  const [address, setAddress] = useState(readCurrentAddress);

  // The address is outside React: the browser's Back and Forward buttons change it on their own.
  useEffect(() => {
    function handlePopState() {
      setAddress(readCurrentAddress());
    }

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  function openCase(caseId: string) {
    window.history.pushState(null, "", caseHref(caseId));
    setAddress(readCurrentAddress());
  }

  return { ...address, openCase };
}

function readCurrentAddress(): CustomerAddress {
  const { search } = window.location;
  return { pipelineId: readPipelineId(search), caseId: readCaseId(search) };
}
