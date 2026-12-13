"use client";

import type { AnalyzeResponse } from "@/lib/api-types";
import type { ScoreBand } from "@/lib/analysis/types";
import { reportToMarkdown } from "@/lib/report-markdown";
import { AlertIcon, CheckIcon, DownloadIcon, HalfIcon, ResetIcon, ShieldIcon, SparkIcon, XIcon } from "../icons";
import { Button, Card, CopyButton, cx, Pill } from "../ui";

const BAND_META: Record<ScoreBand, { label: string; icon: typeof CheckIcon; className: string }> = {
  excellent: { label: "Excellent match", icon: CheckIcon, className: "bg-good-soft text-good-ink" },
  strong: { label: "Strong match", icon: CheckIcon, className: "bg-good-soft text-good-ink" },
  moderate: { label: "Moderate match", icon: HalfIcon, className: "bg-warning-soft text-warning-ink" },
  weak: { label: "Weak match", icon: XIcon, className: "bg-critical-soft text-critical-ink" },
};

function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ScoreSummary({ result, onReset }: { result: AnalyzeResponse; onReset: () => void }) {
  const { report, insights, meta } = result;
  const band = BAND_META[report.band];
  const BandIcon = band.icon;
  const markdown = () => reportToMarkdown(result);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-6 md:flex-row md:items-center">
        <div className="flex shrink-0 items-end gap-2">
          <span className="text-7xl font-semibold leading-none tracking-tight text-ink" aria-label={`Fit score ${report.overall} out of 100`}>
            {report.overall}
          </span>
          <span className="pb-1.5 text-lg text-muted">/100</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium", band.className)}>
              <BandIcon />
              {band.label}
            </span>
            {report.job.title ? <span className="truncate text-sm text-muted">for {report.job.title}</span> : null}
          </div>
          <p className="text-lg leading-snug text-ink-2">{insights.headline}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {meta.source === "openai" ? (
              <Pill tone="accent">
                <SparkIcon /> AI insights · {meta.model}
              </Pill>
            ) : (
              <Pill tone="neutral">
                <SparkIcon /> Demo mode · rule-based insights
              </Pill>
            )}
            {meta.redactions > 0 ? (
              <Pill tone="good">
                <ShieldIcon /> {meta.redactions} contact detail{meta.redactions === 1 ? "" : "s"} redacted before AI
              </Pill>
            ) : null}
            <Pill>Scoring model {report.modelVersion}</Pill>
            <Pill>{meta.durationMs < 1000 ? `${meta.durationMs} ms` : `${(meta.durationMs / 1000).toFixed(1)} s`}</Pill>
          </div>
        </div>
      </div>

      {meta.warnings.length > 0 && (
        <div role="status" className="mt-5 flex items-start gap-2 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-ink">
          <AlertIcon className="mt-0.5 shrink-0" />
          <div>{meta.warnings.join(" ")}</div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Button onClick={() => download(`resume-fit-report-${report.overall}.md`, markdown())}>
          <DownloadIcon /> Download report
        </Button>
        <CopyButton text={reportToMarkdown(result)} label="Copy as Markdown" />
        <Button variant="ghost" className="ml-auto" onClick={onReset}>
          <ResetIcon /> New analysis
        </Button>
      </div>
    </Card>
  );
}
