"use client";

import { useState } from "react";
import { BULLET_RUBRIC, ISSUE_LABELS, type BulletAssessment } from "@/lib/analysis/bullets";
import type { BulletRewrite } from "@/lib/ai/schema";
import { AlertIcon, CheckIcon, SparkIcon, XIcon } from "../icons";
import { Button, Card, CardHeader, CopyButton, cx } from "../ui";

const CHECK_LABELS: Record<keyof typeof BULLET_RUBRIC, string> = {
  actionVerb: "Action verb",
  quantified: "Metric",
  length: "Length",
  noWeakPhrase: "No filler",
  noFirstPerson: "No “I”",
};

function scoreTone(score: number): string {
  if (score >= 75) return "bg-good-soft text-good-ink";
  if (score >= 50) return "bg-warning-soft text-warning-ink";
  return "bg-critical-soft text-critical-ink";
}

function BulletRow({ bullet, rewrite }: { bullet: BulletAssessment; rewrite?: BulletRewrite }) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex gap-3">
        <span
          className={cx("mt-0.5 h-6 min-w-10 shrink-0 rounded-md px-1.5 text-center text-xs font-semibold leading-6 tabular-nums", scoreTone(bullet.score))}
          aria-label={`Bullet score ${bullet.score} out of 100`}
        >
          {bullet.score}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink">{bullet.text}</p>
          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label="Rubric checks">
            {(Object.keys(CHECK_LABELS) as Array<keyof typeof BULLET_RUBRIC>).map((key) => (
              <li key={key} className={cx("inline-flex items-center gap-1", bullet.checks[key] ? "text-muted" : "text-critical-ink")}>
                {bullet.checks[key] ? <CheckIcon /> : <XIcon />}
                {CHECK_LABELS[key]}
                <span className="sr-only">{bullet.checks[key] ? "passed" : "failed"}</span>
              </li>
            ))}
          </ul>
          {bullet.issues.length > 0 && !rewrite && (
            <p className="mt-1.5 text-xs text-muted">{bullet.issues.map((i) => ISSUE_LABELS[i]).join(" · ")}</p>
          )}
          {rewrite && (
            <div className="mt-3 rounded-lg bg-accent-soft/60 px-3 py-2.5 ring-1 ring-accent/20">
              <div className="flex items-start justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-ink">
                  <SparkIcon /> Suggested rewrite
                </p>
                <CopyButton text={rewrite.rewrite} />
              </div>
              <p className="mt-1 text-sm text-ink">{rewrite.rewrite}</p>
              <p className="mt-1.5 text-xs text-ink-2">{rewrite.rationale}</p>
              {rewrite.needsVerification && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-warning-ink">
                  <AlertIcon /> Contains a number not in your original. Verify it is accurate before using.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export function BulletsPanel({ bullets, rewrites }: { bullets: BulletAssessment[]; rewrites: BulletRewrite[] }) {
  const [showAll, setShowAll] = useState(false);
  const rewriteFor = new Map(rewrites.map((r) => [r.original, r]));
  // Weakest first: that's where the effort pays off.
  const sorted = [...bullets].sort((a, b) => a.score - b.score);
  const visible = showAll ? sorted : sorted.slice(0, 6);
  const average = bullets.length ? Math.round(bullets.reduce((s, b) => s + b.score, 0) / bullets.length) : 0;

  return (
    <Card id="bullets">
      <CardHeader
        title="Bullet impact"
        description={
          bullets.length
            ? `${bullets.length} bullets, average ${average}/100. Weakest first. Placeholders in [brackets] are for you to fill with real figures.`
            : undefined
        }
      />
      {bullets.length === 0 ? (
        <p className="text-sm text-muted">
          No bullet points were detected. Recruiters scan for one accomplishment per line, so convert paragraphs into bullets that start
          with a verb.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-line">
            {visible.map((b, i) => (
              <BulletRow key={`${i}-${b.text}`} bullet={b} rewrite={rewriteFor.get(b.text)} />
            ))}
          </ul>
          {sorted.length > 6 && (
            <Button variant="ghost" className="mt-3" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show fewer" : `Show all ${sorted.length} bullets`}
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
