import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { caseKeys, uploadDocument, type UploadDocumentResponse } from "@/api/checker";
import type { ApiError, ApiResponse } from "@/api/client";
import { uploadErrorMessage } from "@/lib/caseErrorMessages";
import { NOT_UPLOADING, type UploadState } from "@/lib/uploads";

type UploadVariables = {
  type: string;
  file: File;
};

/**
 * Upload a case's documents. Each document has its own state, by its type, so two can be sent at
 * once and a refused file is explained on its own row.
 */
export function useUploadDocuments(caseId: string) {
  const queryClient = useQueryClient();
  const [states, setStates] = useState<Record<string, UploadState>>({});

  function setState(type: string, state: UploadState) {
    setStates((current) => ({ ...current, [type]: state }));
  }

  const { mutate } = useMutation<ApiResponse<UploadDocumentResponse>, ApiError, UploadVariables>({
    mutationFn: ({ type, file }) => uploadDocument(caseId, type, file),
    onMutate: ({ type }) => {
      setState(type, { isUploading: true, failure: null });
    },
    // The case is read again first, so the row goes from "Uploading…" straight to the new file.
    onSuccess: async (_response, { type }) => {
      await queryClient.invalidateQueries({ queryKey: caseKeys.detail(caseId) });
      setState(type, NOT_UPLOADING);
    },
    onError: (error, { type }) => {
      setState(type, {
        isUploading: false,
        failure: uploadErrorMessage(error.code, error.reason),
      });
    },
  });

  function upload(type: string, file: File) {
    mutate({ type, file });
  }

  return { states, upload };
}
