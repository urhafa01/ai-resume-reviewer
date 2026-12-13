"use client";

import { LIMITS } from "@/lib/limits";
import { cx } from "./ui";

interface JobInputProps {
  value: string;
  onChange: (text: string) => void;
  error?: string;
  disabled?: boolean;
}

export function JobInput({ value, onChange, error, disabled }: JobInputProps) {
  const chars = value.trim().length;
  return (
    <div className="flex flex-col">
      <div className="mb-3 flex min-h-[30px] items-center">
        <label htmlFor="job-text" className="text-sm font-semibold text-ink">
          Job description
        </label>
      </div>
      <textarea
        id="job-text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        maxLength={LIMITS.jobMaxChars}
        placeholder="Paste the full posting, including requirements and nice-to-haves…"
        aria-invalid={Boolean(error)}
        aria-describedby="job-help"
        className={cx(
          "h-80 min-h-56 w-full flex-1 resize-y rounded-xl border bg-surface px-3.5 py-3 text-sm leading-relaxed text-ink placeholder:text-muted focus:outline-none focus-visible:outline-2",
          error ? "border-critical" : "border-line-strong",
        )}
      />
      <div id="job-help" className="mt-2 flex items-center justify-between gap-3 text-xs">
        <span className={error ? "text-critical-ink" : "text-muted"} role={error ? "alert" : undefined}>
          {error ?? "Section headings like “Requirements” and “Nice to have” improve accuracy."}
        </span>
        <span className={cx("tabular-nums", chars > 0 && chars < LIMITS.jobMinChars ? "text-warning-ink" : "text-muted")}>
          {chars.toLocaleString("en-US")} / {LIMITS.jobMaxChars.toLocaleString("en-US")}
        </span>
      </div>
    </div>
  );
}
