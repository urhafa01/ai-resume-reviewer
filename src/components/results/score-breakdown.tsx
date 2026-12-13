"use client";

import { SCORING_MODEL, STATUS_CREDIT } from "@/lib/analysis/score";
import type { ScoreComponent } from "@/lib/analysis/types";
import { Card, CardHeader, STATUS_META } from "../ui";

function Meter({ component }: { component: ScoreComponent }) {
  const applicable = component.score !== null;
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 py-3 first:pt-0 last:pb-0 sm:grid-cols-[12rem_1fr_6.5rem] sm:items-center">
      <div className="col-start-1 row-start-1 min-w-0 sm:col-start-auto sm:row-start-auto">
        <p className="text-sm font-medium text-ink">{component.label}</p>
        <p className="text-xs text-muted">
          {applicable ? `${component.weight}% of score` : "Not applicable"}
          {applicable && component.weight !== component.baseWeight ? ` (base ${component.baseWeight}%)` : ""}
        </p>
      </div>
      <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-track"
          role="meter"
          aria-label={`${component.label} score`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={component.score ?? 0}
          title={component.summary}
        >
          {applicable && (
            <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${component.score}%` }} />
          )}
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{component.summary}</p>
      </div>
      <div className="col-start-2 row-start-1 text-right sm:col-start-auto sm:row-start-auto">
        <p className="text-sm font-semibold tabular-nums text-ink">{applicable ? `${component.score}/100` : "n/a"}</p>
        <p className="text-xs tabular-nums text-muted">{applicable ? `+${component.points} pts` : "weight moved"}</p>
      </div>
    </li>
  );
}

export function ScoreBreakdown({ components, overall }: { components: ScoreComponent[]; overall: number }) {
  const totalPoints = Math.round(components.reduce((sum, c) => sum + c.points, 0) * 10) / 10;
  return (
    <Card id="breakdown">
      <CardHeader
        title="How your score is calculated"
        description={`Six weighted components. Points add up to the overall score (${totalPoints} → ${overall}). The AI never changes it.`}
      />
      <ul className="divide-y divide-line">
        {components.map((c) => (
          <Meter key={c.id} component={c} />
        ))}
      </ul>

      <details className="group mt-5 rounded-xl bg-surface-2 px-4 py-3 ring-1 ring-line">
        <summary className="cursor-pointer select-none text-sm font-medium text-ink marker:text-muted">
          Full methodology
        </summary>
        <div className="mt-3 space-y-3 text-sm text-ink-2">
          <p>
            The score is computed by deterministic code: the same resume and posting always produce the same number, and every
            point can be traced to a rule below. Components that do not apply to a posting (for example, no years requirement)
            are excluded and their weight is redistributed proportionally.
          </p>
          <ul className="space-y-2">
            {SCORING_MODEL.map((m) => (
              <li key={m.id}>
                <span className="font-medium text-ink">
                  {m.label} · {m.weight}%
                </span>
                <span className="text-muted"> — {m.description}</span>
              </li>
            ))}
          </ul>
          <div>
            <p className="mb-1.5 font-medium text-ink">Skill evidence credit</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
              {(Object.keys(STATUS_CREDIT) as Array<keyof typeof STATUS_CREDIT>).map((status) => {
                const meta = STATUS_META[status];
                const Icon = meta.icon;
                return (
                  <li key={status} className="inline-flex items-center gap-1.5">
                    <Icon className={meta.iconClass} /> {meta.label}: {Math.round(STATUS_CREDIT[status] * 100)}%
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="text-xs text-muted">
            Bands: 85+ excellent, 70-84 strong, 50-69 moderate, under 50 weak. Skills are matched against a curated taxonomy of
            130+ technologies and practices with aliases (for example “Postgres” = PostgreSQL), and ambiguous words such as “Go”
            or “React” are matched case-sensitively to avoid false positives.
          </p>
        </div>
      </details>
    </Card>
  );
}
