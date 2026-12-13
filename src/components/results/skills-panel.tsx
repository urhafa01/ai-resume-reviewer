"use client";

import { useState } from "react";
import type { KeywordMatch, SkillMatch } from "@/lib/analysis/types";
import { CheckIcon, XIcon } from "../icons";
import { Card, CardHeader, cx, STATUS_META, StatusLegend } from "../ui";

const STATUS_ORDER = { missing: 0, transferable: 1, claimed: 2, demonstrated: 3 } as const;

function SkillGroup({ title, skills }: { title: string; skills: SkillMatch[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  if (skills.length === 0) return null;
  const sorted = [...skills].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.mentions - a.mentions);
  const active = sorted.find((s) => s.id === selected) ?? null;
  const covered = skills.filter((s) => s.status === "demonstrated" || s.status === "claimed").length;

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-ink">{title}</h3>
        <span className="text-xs tabular-nums text-muted">
          {covered} of {skills.length} on your resume
        </span>
      </div>
      <ul className="flex flex-wrap gap-2">
        {sorted.map((skill) => {
          const meta = STATUS_META[skill.status];
          const Icon = meta.icon;
          const isActive = skill.id === selected;
          return (
            <li key={skill.id}>
              <button
                type="button"
                onClick={() => setSelected(isActive ? null : skill.id)}
                aria-pressed={isActive}
                aria-label={`${skill.name}: ${meta.label}`}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-sm text-ink transition-shadow",
                  meta.chip,
                  isActive && "ring-2 ring-accent",
                )}
              >
                <Icon className={cx("text-sm", meta.iconClass)} />
                {skill.name}
                {skill.mentions > 1 ? <span className="text-xs text-muted">×{skill.mentions}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {active && (
        <div className="mt-3 rounded-lg bg-surface-2 px-3 py-2.5 text-sm ring-1 ring-line" role="status">
          <p className="font-medium text-ink">
            {active.name} · {STATUS_META[active.status].label} · {Math.round(active.credit * 100)}% credit
          </p>
          <p className="mt-1 text-ink-2">
            {active.status === "demonstrated" && "Found in your experience or project content:"}
            {active.status === "claimed" && "Only found in a skills list. Show it in a bullet to earn full credit:"}
            {active.status === "transferable" && `Not found directly, but you have ${active.transferableFrom}:`}
            {active.status === "missing" &&
              `Not found anywhere in your resume. The posting mentions it ${active.mentions} time${active.mentions === 1 ? "" : "s"}.`}
          </p>
          {active.evidence ? <p className="mt-1.5 border-l-2 border-line-strong pl-2.5 text-xs text-muted">{active.evidence}</p> : null}
        </div>
      )}
    </div>
  );
}

export function SkillsPanel({ skills, additional }: { skills: SkillMatch[]; additional: string[] }) {
  const required = skills.filter((s) => s.importance === "required");
  const preferred = skills.filter((s) => s.importance === "preferred");
  return (
    <Card id="skills">
      <CardHeader title="Skills match" description="Select a skill to see the evidence behind it." action={<StatusLegend />} />
      {skills.length === 0 ? (
        <p className="text-sm text-muted">No recognised skills were found in the job description.</p>
      ) : (
        <div className="space-y-6">
          <SkillGroup title="Required" skills={required} />
          <SkillGroup title="Preferred" skills={preferred} />
        </div>
      )}
      {additional.length > 0 && (
        <div className="mt-6 border-t border-line pt-4">
          <h3 className="mb-2 text-sm font-medium text-ink">Also on your resume</h3>
          <p className="text-sm text-muted">{additional.join(" · ")}</p>
        </div>
      )}
    </Card>
  );
}

export function KeywordsPanel({ keywords }: { keywords: KeywordMatch[] }) {
  const present = keywords.filter((k) => k.present);
  const missing = keywords.filter((k) => !k.present);
  return (
    <Card id="keywords">
      <CardHeader
        title="Domain keywords"
        description="The posting's most repeated non-skill terms. Use them where they describe real work."
      />
      {keywords.length === 0 ? (
        <p className="text-sm text-muted">No recurring domain keywords were found.</p>
      ) : (
        <div className="space-y-5">
          {[
            { title: `Missing (${missing.length})`, items: missing, ok: false },
            { title: `Present (${present.length})`, items: present, ok: true },
          ].map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-sm font-medium text-ink">{group.title}</h3>
              {group.items.length === 0 ? (
                <p className="text-sm text-muted">None</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {group.items.map((k) => (
                    <li
                      key={k.term}
                      className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-sm text-ink-2 ring-1 ring-line"
                    >
                      {group.ok ? <CheckIcon className="text-good-ink" /> : <XIcon className="text-critical-ink" />}
                      {k.term}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
