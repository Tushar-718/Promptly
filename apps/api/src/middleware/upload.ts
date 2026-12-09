import multer from "multer";
import { LIMITS } from "@promptly/shared";

// Files are kept in memory only and never written to disk.
// The size limit is enforced while the file streams in, so a huge upload is cut off early.
export const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  // Browsers send file names as UTF-8. Multer reads them as latin1 unless told otherwise, which garbles "résumé" or Hindi names.
  defParamCharset: "utf8",
  limits: { fileSize: LIMITS.MAX_RESUME_FILE_BYTES, files: 1, fields: 5 },
}).single("file");
