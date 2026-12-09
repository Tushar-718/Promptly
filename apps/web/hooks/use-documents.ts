"use client";

import type { AskDocumentResponse, DocumentDto } from "@promptly/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEndSessionOn401 } from "@/hooks/use-end-session-on-401";
import { apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

const POLL_MS = 2000;

export function useDocuments() {
  const endSessionOn401 = useEndSessionOn401();

  return useQuery({
    queryKey: queryKeys.documents,
    queryFn: async () => {
      try {
        return (await apiFetch<{ documents: DocumentDto[] }>("/documents")).documents;
      } catch (error) {
        endSessionOn401(error as Error);
        throw error;
      }
    },
    // Ask again every 2 seconds, but only while some document is still being processed.
    refetchInterval: (query) => (query.state.data?.some((document) => document.status === "processing") ? POLL_MS : false),
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  const endSessionOn401 = useEndSessionOn401();

  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);

      return apiFetch<{ document: DocumentDto }>("/documents", { method: "POST", body: form });
    },
    // Reloading the list also starts the polling, because the new document is "processing".
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.documents }),
    onError: endSessionOn401,
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  const endSessionOn401 = useEndSessionOn401();

  return useMutation({
    mutationFn: (documentId: string) => apiFetch<void>(`/documents/${documentId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.documents }),
    onError: endSessionOn401,
  });
}

export function useAskDocument(documentId: string) {
  const endSessionOn401 = useEndSessionOn401();

  return useMutation({
    mutationFn: (question: string) =>
      apiFetch<AskDocumentResponse>(`/documents/${documentId}/questions`, { method: "POST", body: { question } }),
    onError: endSessionOn401,
  });
}
