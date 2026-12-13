import "server-only";
import { extractText } from "unpdf";
import { normalizeText } from "@/lib/analysis/text";
import { LIMITS } from "@/lib/config";
import { AppError } from "./errors";

export interface ExtractedPdf {
  text: string;
  pages: number;
  pagesRead: number;
  characters: number;
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Checks the file signature instead of trusting the client's MIME type or file name. */
export function isPdf(bytes: Uint8Array): boolean {
  // The spec allows leading junk before the header, within the first 1 KB.
  const window = Math.min(bytes.length - PDF_MAGIC.length, 1024);
  for (let offset = 0; offset <= window; offset++) {
    if (PDF_MAGIC.every((byte, i) => bytes[offset + i] === byte)) return true;
  }
  return false;
}

/**
 * Re-joins words split by end-of-line hyphenation ("develop-\nment") and
 * drops page-number footers, two common artefacts of PDF text extraction.
 */
export function cleanPdfText(raw: string): string {
  return normalizeText(raw)
    .replace(/([a-z])-\n([a-z])/g, "$1$2")
    .replace(/^[ \t]*(page\s+)?\d{1,3}[ \t]*(of\s+\d{1,3})?[ \t]*(\n|$)/gim, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractPdfText(bytes: Uint8Array): Promise<ExtractedPdf> {
  if (bytes.byteLength === 0) {
    throw new AppError("invalid_request", "The uploaded file is empty.", 400);
  }
  if (bytes.byteLength > LIMITS.pdfMaxBytes) {
    throw new AppError("payload_too_large", `PDF must be ${LIMITS.pdfMaxLabel} or smaller.`, 413);
  }
  if (!isPdf(bytes)) {
    throw new AppError("unsupported_media_type", "That file is not a valid PDF.", 415);
  }

  const pageNumbers = Array.from({ length: LIMITS.pdfMaxPages }, (_, i) => i + 1);
  let result: { totalPages: number; text: string[] };
  try {
    // pdf.js may transfer (detach) the buffer it is given, so pass a copy.
    result = await extractText(new Uint8Array(bytes), { pages: pageNumbers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/password/i.test(message)) {
      throw new AppError("pdf_unreadable", "This PDF is password-protected. Remove the password and try again.", 422);
    }
    throw new AppError("pdf_unreadable", "We couldn't read this PDF. Try re-exporting it, or paste the text instead.", 422);
  }

  const text = cleanPdfText(result.text.join("\n"));
  if (text.replace(/\s/g, "").length < 50) {
    throw new AppError(
      "pdf_no_text",
      "No selectable text found. This looks like a scanned image; export a text-based PDF or paste the text instead.",
      422,
    );
  }

  return {
    text: text.slice(0, LIMITS.resumeMaxChars),
    pages: result.totalPages,
    pagesRead: Math.min(result.totalPages, LIMITS.pdfMaxPages),
    characters: Math.min(text.length, LIMITS.resumeMaxChars),
  };
}
