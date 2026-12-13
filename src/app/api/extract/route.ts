import type { ExtractResponse } from "@/lib/api-types";
import { LIMITS } from "@/lib/config";
import { AppError, errorResponse } from "@/lib/server/errors";
import { assertContentLength, assertSameOrigin } from "@/lib/server/guards";
import { extractLimiter } from "@/lib/server/limiters";
import { extractPdfText } from "@/lib/server/pdf";
import { clientKey } from "@/lib/server/rate-limit";

// Multipart framing adds a little overhead on top of the file itself.
const MAX_BODY_BYTES = LIMITS.pdfMaxBytes + 64 * 1024;

export async function POST(request: Request): Promise<Response> {
  try {
    assertSameOrigin(request);
    assertContentLength(request, MAX_BODY_BYTES);
    extractLimiter.check(clientKey(request));

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new AppError("invalid_request", "Expected a multipart form upload with a `file` field.", 400);
    }
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new AppError("invalid_request", "Attach a PDF in the `file` field.", 400);
    }
    if (file.size > LIMITS.pdfMaxBytes) {
      throw new AppError("payload_too_large", `PDF must be ${LIMITS.pdfMaxLabel} or smaller.`, 413);
    }

    // The file is processed in memory and never written to disk or logged.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extracted = await extractPdfText(bytes);
    const body: ExtractResponse = { ...extracted, fileName: file.name.slice(0, 200) };
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error, { "Cache-Control": "no-store" });
  }
}
