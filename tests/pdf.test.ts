import { describe, expect, it } from "vitest";
import { cleanPdfText, extractPdfText, isPdf } from "@/lib/server/pdf";
import { AppError } from "@/lib/server/errors";
import { LIMITS } from "@/lib/limits";
import { SAMPLE_RESUME } from "@/lib/samples";
import { makeBlankPdf, makePdf } from "./support/fixtures";

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(AppError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe("PDF extraction", () => {
  it("extracts text from a real PDF", async () => {
    const result = await extractPdfText(await makePdf(SAMPLE_RESUME));
    expect(result.pages).toBe(1);
    expect(result.text).toContain("Jordan Avery");
    expect(result.text).toContain("Reduced p95 API latency");
  });

  it("checks the file signature, not the name", async () => {
    expect(isPdf(new TextEncoder().encode("%PDF-1.7 ..."))).toBe(true);
    expect(isPdf(new TextEncoder().encode("PK\u0003\u0004 zip"))).toBe(false);
    await expectCode(extractPdfText(new TextEncoder().encode("hello, not a pdf")), "unsupported_media_type");
  });

  it("rejects empty and oversized files", async () => {
    await expectCode(extractPdfText(new Uint8Array()), "invalid_request");
    await expectCode(extractPdfText(new Uint8Array(LIMITS.pdfMaxBytes + 1)), "payload_too_large");
  });

  it("explains when a PDF has no text layer", async () => {
    await expectCode(extractPdfText(await makeBlankPdf()), "pdf_no_text");
  });

  it("reports corrupt PDFs as unreadable", async () => {
    await expectCode(extractPdfText(new TextEncoder().encode("%PDF-1.7\nthis is not really a pdf body")), "pdf_unreadable");
  });

  it("repairs hyphenation and strips page-number lines", () => {
    expect(cleanPdfText("devel-\nopment\nPage 2 of 3\n2024")).toBe("development\n2024");
  });
});
