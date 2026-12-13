"use client";

import { useEffect, useRef, useState } from "react";
import type { AnalyzeResponse, StatusResponse } from "@/lib/api-types";
import { analyze, ApiError, fetchStatus } from "@/lib/client/api";
import { LIMITS } from "@/lib/limits";
import { SAMPLE_JOB, SAMPLE_RESUME } from "@/lib/samples";
import { AlertIcon, SparkIcon } from "./icons";
import { JobInput } from "./job-input";
import { ResumeInput } from "./resume-input";
import { BulletsPanel } from "./results/bullets-panel";
import { InsightsPanel } from "./results/insights-panel";
import { ScoreBreakdown } from "./results/score-breakdown";
import { ScoreSummary } from "./results/score-summary";
import { KeywordsPanel, SkillsPanel } from "./results/skills-panel";
import { Button, Card, cx } from "./ui";

type FieldErrors = Partial<Record<"resumeText" | "jobDescription", string>>;

function validate(resumeText: string, jobDescription: string): FieldErrors {
  const errors: FieldErrors = {};
  const r = resumeText.trim().length;
  const j = jobDescription.trim().length;
  if (r === 0) errors.resumeText = "Upload a PDF or paste your resume.";
  else if (r < LIMITS.resumeMinChars) errors.resumeText = `Resume looks too short (${r} characters, need ${LIMITS.resumeMinChars}+).`;
  if (j === 0) errors.jobDescription = "Paste the job description you are targeting.";
  else if (j < LIMITS.jobMinChars) errors.jobDescription = `Job description looks too short (${j} characters, need ${LIMITS.jobMinChars}+).`;
  return errors;
}

const STEPS = ["Parsing resume", "Matching skills and keywords", "Scoring bullets", "Writing suggestions"];

const NAV = [
  { href: "#breakdown", label: "Score" },
  { href: "#skills", label: "Skills" },
  { href: "#keywords", label: "Keywords" },
  { href: "#bullets", label: "Bullets" },
  { href: "#plan", label: "Plan" },
];

export function ReviewerApp() {
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    fetchStatus()
      .then((s) => active && setStatus(s))
      .catch(() => active && setStatus({ aiEnabled: false, model: null }));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 700);
    return () => clearInterval(id);
  }, [loading]);

  useEffect(() => {
    if (result) resultsRef.current?.focus();
  }, [result]);

  async function submit() {
    const fieldErrors = validate(resumeText, jobDescription);
    setErrors(fieldErrors);
    setRequestError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStep(0);
    setLoading(true);
    try {
      const response = await analyze({ resumeText, jobDescription }, controller.signal);
      setResult(response);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ApiError && err.fields) {
        setErrors({ resumeText: err.fields.resumeText, jobDescription: err.fields.jobDescription });
      }
      setRequestError(err instanceof ApiError ? err.message : "Analysis failed. Please try again.");
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }

  function loadSample() {
    setResumeText(SAMPLE_RESUME);
    setJobDescription(SAMPLE_JOB);
    setErrors({});
    setRequestError(null);
  }

  function reset() {
    setResult(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="space-y-8">
      <Card className={cx(result && "opacity-90")}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">Your inputs</h2>
            <p className="mt-0.5 text-sm text-muted">Analysis runs on the server and nothing is stored.</p>
          </div>
          <ModeBadge status={status} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <ResumeInput
            value={resumeText}
            onChange={(t) => {
              setResumeText(t);
              if (errors.resumeText) setErrors((e) => ({ ...e, resumeText: undefined }));
            }}
            error={errors.resumeText}
            disabled={loading}
          />
          <JobInput
            value={jobDescription}
            onChange={(t) => {
              setJobDescription(t);
              if (errors.jobDescription) setErrors((e) => ({ ...e, jobDescription: undefined }));
            }}
            error={errors.jobDescription}
            disabled={loading}
          />
        </div>

        {requestError && (
          <div role="alert" className="mt-5 flex items-start gap-2 rounded-lg bg-critical-soft px-3 py-2 text-sm text-critical-ink">
            <AlertIcon className="mt-0.5 shrink-0" />
            {requestError}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Button variant="ghost" onClick={loadSample} disabled={loading}>
            Load a sample resume and job
          </Button>
          <div className="flex items-center gap-3">
            {loading && (
              <span className="text-sm text-muted" aria-live="polite">
                {STEPS[step]}…
              </span>
            )}
            <Button variant="primary" onClick={submit} disabled={loading} className="px-5 py-2.5">
              {loading ? <Spinner /> : <SparkIcon />}
              {loading ? "Analyzing" : result ? "Re-analyze" : "Analyze fit"}
            </Button>
          </div>
        </div>
      </Card>

      {result && (
        <div className="space-y-6">
          <div className="sticky top-0 z-10 -mx-4 flex items-center gap-4 overflow-x-auto bg-canvas/90 px-4 py-2 backdrop-blur sm:mx-0 sm:rounded-xl sm:px-3">
            <h2 ref={resultsRef} tabIndex={-1} className="shrink-0 text-sm font-semibold text-ink outline-none focus:outline-none focus-visible:outline-none">
              Results
            </h2>
            <nav aria-label="Result sections" className="flex gap-1">
              {NAV.map((item) => (
                <a key={item.href} href={item.href} className="rounded-md px-2.5 py-1 text-sm text-muted hover:bg-surface hover:text-ink">
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
          <ScoreSummary result={result} onReset={reset} />
          <ScoreBreakdown components={result.report.components} overall={result.report.overall} />
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <SkillsPanel skills={result.report.skills} additional={result.report.additionalSkills} />
            </div>
            <div className="lg:col-span-2">
              <KeywordsPanel keywords={result.report.keywords} />
            </div>
          </div>
          <BulletsPanel bullets={result.report.bullets} rewrites={result.insights.bulletRewrites} />
          <InsightsPanel insights={result.insights} source={result.meta.source} />
        </div>
      )}
    </div>
  );
}

function ModeBadge({ status }: { status: StatusResponse | null }) {
  if (!status) return <span className="h-6 w-28 animate-pulse rounded-full bg-surface-2" aria-hidden="true" />;
  return status.aiEnabled ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-ink">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
      Live AI · {status.model}
    </span>
  ) : (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink-2 ring-1 ring-line"
      title="No OPENAI_API_KEY is configured. Scoring is identical; suggestions are rule-based."
    >
      <span className="h-1.5 w-1.5 rounded-full bg-muted" aria-hidden="true" />
      Demo mode · no API key
    </span>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}
