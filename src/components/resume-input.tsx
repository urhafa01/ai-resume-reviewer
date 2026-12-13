"use client";

import { useRef, useState, type DragEvent } from "react";
import { LIMITS } from "@/lib/limits";
import { ApiError, extractPdf } from "@/lib/client/api";
import { FileIcon, UploadIcon } from "./icons";
import { cx } from "./ui";

interface ResumeInputProps {
  value: string;
  onChange: (text: string) => void;
  error?: string;
  disabled?: boolean;
}

type Mode = "upload" | "paste";

interface UploadedFile {
  name: string;
  pages: number;
  pagesRead: number;
}

export function ResumeInput({ value, onChange, error, disabled }: ResumeInputProps) {
  const [mode, setMode] = useState<Mode>("upload");
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(selected: File | undefined) {
    if (!selected) return;
    setUploadError(null);
    // Fail fast in the browser; the server re-validates everything.
    const looksLikePdf = selected.type === "application/pdf" || selected.name.toLowerCase().endsWith(".pdf");
    if (!looksLikePdf) {
      setUploadError("Please choose a PDF file.");
      return;
    }
    if (selected.size > LIMITS.pdfMaxBytes) {
      setUploadError(`PDF must be ${LIMITS.pdfMaxLabel} or smaller.`);
      return;
    }
    setUploading(true);
    try {
      const result = await extractPdf(selected);
      onChange(result.text);
      setFile({ name: result.fileName, pages: result.pages, pagesRead: result.pagesRead });
    } catch (err) {
      setUploadError(err instanceof ApiError ? err.message : "Upload failed. Please try again.");
      setFile(null);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (!disabled && !uploading) void handleFile(event.dataTransfer.files[0]);
  }

  const showEditor = mode === "paste" || Boolean(file) || value.length > 0;
  const chars = value.trim().length;
  const message = uploadError ?? error;

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <label htmlFor="resume-text" className="text-sm font-semibold text-ink">
          Resume
        </label>
        <div role="tablist" aria-label="Resume input method" className="inline-flex rounded-lg bg-surface-2 p-0.5 ring-1 ring-line">
          {(["upload", "paste"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cx(
                "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                mode === m ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink",
              )}
            >
              {m === "upload" ? "Upload PDF" : "Paste text"}
            </button>
          ))}
        </div>
      </div>

      {mode === "upload" && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cx(
            "mb-3 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors",
            dragging ? "border-accent bg-accent-soft" : "border-line-strong bg-surface-2",
          )}
        >
          {file ? (
            <div className="flex items-center gap-3 text-left">
              <FileIcon className="shrink-0 text-2xl text-accent" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{file.name}</p>
                <p className="text-xs text-muted">
                  {file.pages} page{file.pages === 1 ? "" : "s"}
                  {file.pagesRead < file.pages ? ` (first ${file.pagesRead} read)` : ""} · text extracted, review it below
                </p>
              </div>
              <button
                type="button"
                className="ml-2 shrink-0 text-xs font-medium text-accent-ink hover:underline"
                onClick={() => inputRef.current?.click()}
                disabled={disabled || uploading}
              >
                Replace
              </button>
            </div>
          ) : (
            <>
              <UploadIcon className="mb-2 text-2xl text-muted" />
              <p className="text-sm text-ink-2">
                {uploading ? "Extracting text…" : "Drag a PDF here, or"}{" "}
                {!uploading && (
                  <button
                    type="button"
                    className="font-medium text-accent-ink hover:underline"
                    onClick={() => inputRef.current?.click()}
                    disabled={disabled}
                  >
                    browse
                  </button>
                )}
              </p>
              <p className="mt-1 text-xs text-muted">Text-based PDF, up to {LIMITS.pdfMaxLabel}. Processed in memory, never stored.</p>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            aria-label="Upload resume PDF"
            onChange={(e) => void handleFile(e.target.files?.[0])}
            disabled={disabled || uploading}
          />
        </div>
      )}

      {showEditor && (
        <textarea
          id="resume-text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          maxLength={LIMITS.resumeMaxChars}
          placeholder="Paste your resume as plain text…"
          aria-invalid={Boolean(message)}
          aria-describedby="resume-help"
          className={cx(
            "min-h-56 w-full flex-1 resize-y rounded-xl border bg-surface px-3.5 py-3 font-mono text-[13px] leading-relaxed text-ink placeholder:text-muted focus:outline-none focus-visible:outline-2",
            message ? "border-critical" : "border-line-strong",
            mode === "upload" ? "h-56" : "h-80",
          )}
        />
      )}

      <div id="resume-help" className="mt-2 flex items-center justify-between gap-3 text-xs">
        <span className={message ? "text-critical-ink" : "text-muted"} role={message ? "alert" : undefined}>
          {message ?? (showEditor ? "Edit the text if extraction missed anything." : "")}
        </span>
        {showEditor && (
          <span className={cx("tabular-nums", chars > 0 && chars < LIMITS.resumeMinChars ? "text-warning-ink" : "text-muted")}>
            {chars.toLocaleString("en-US")} / {LIMITS.resumeMaxChars.toLocaleString("en-US")}
          </span>
        )}
      </div>
    </div>
  );
}
