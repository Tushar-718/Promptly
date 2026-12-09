export type DocumentStatus = "processing" | "ready" | "failed";

export type DocumentDto = {
  id: string;
  filename: string;
  status: DocumentStatus;
  // Safe to show the user. Set when status is "failed".
  error: string | null;
  pageCount: number;
  chunkCount: number;
  sizeBytes: number;
  createdAt: string;
};

export type DocumentSource = {
  n: number;
  pageStart: number;
  pageEnd: number;
  text: string;
};

export type AskDocumentResponse = {
  found: boolean;
  answer: string;
  sources: DocumentSource[];
};
