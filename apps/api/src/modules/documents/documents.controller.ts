import type { Request, Response } from "express";
import type { AskDocumentInput } from "@promptly/shared";

import { AppError } from "../../lib/errors.js";
import { askDocument } from "./answer.service.js";
import { createDocument, deleteDocument, getDocument, listDocuments } from "./documents.service.js";

// authenticate runs before every route here, so req.user is always set.
function currentUserId(req: Request) {
  if (!req.user) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  }

  return req.user.id;
}

export async function uploadDocumentController(req: Request, res: Response) {
  if (!req.file) {
    throw new AppError(400, "VALIDATION_ERROR", "Attach a PDF or text file in the 'file' field");
  }

  const document = await createDocument(currentUserId(req), req.file);

  // Numbers only: never the file name or the text.
  req.log.info(
    { documentId: document.id, fileBytes: req.file.size, pageCount: document.pageCount },
    "Document uploaded",
  );

  // 202 Accepted: the file is saved, but chunking and embedding continue in the background.
  return res.status(202).json({ document });
}

export async function listDocumentsController(req: Request, res: Response) {
  return res.status(200).json({ documents: await listDocuments(currentUserId(req)) });
}

export async function getDocumentController(req: Request, res: Response) {
  return res.status(200).json({ document: await getDocument(currentUserId(req), String(req.params.id)) });
}

export async function deleteDocumentController(req: Request, res: Response) {
  await deleteDocument(currentUserId(req), String(req.params.id));

  return res.status(204).end();
}

export async function askDocumentController(req: Request, res: Response) {
  const { question } = req.body as AskDocumentInput;

  return res.status(200).json(await askDocument(currentUserId(req), String(req.params.id), question));
}
