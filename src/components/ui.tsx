"use client";

import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { SkillStatus } from "@/lib/analysis/types";
import { ArrowsIcon, CheckIcon, CopyIcon, HalfIcon, XIcon } from "./icons";

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function Card({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx("scroll-mt-16 rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6", className)}>
      {children}
    </section>
  );
}

export function CardHeader({ title, description, action }: { title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-ink">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost";

export function Button({
  variant = "secondary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-accent text-white hover:bg-accent-ink dark:hover:bg-accent/85",
        variant === "secondary" && "border border-line-strong bg-surface text-ink hover:bg-surface-2",
        variant === "ghost" && "text-ink-2 hover:bg-surface-2 hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      className="px-2 py-1 text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          setCopied(false);
        }
      }}
      aria-label={copied ? "Copied" : label}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </Button>
  );
}

export const STATUS_META: Record<
  SkillStatus,
  { label: string; icon: (p: { className?: string }) => ReactNode; chip: string; iconClass: string }
> = {
  demonstrated: {
    label: "Demonstrated",
    icon: CheckIcon,
    chip: "bg-good-soft border-good/30",
    iconClass: "text-good-ink",
  },
  claimed: {
    label: "Listed only",
    icon: HalfIcon,
    chip: "bg-warning-soft border-warning/40",
    iconClass: "text-warning-ink",
  },
  transferable: {
    label: "Transferable",
    icon: ArrowsIcon,
    chip: "bg-serious-soft border-serious/40",
    iconClass: "text-serious-ink",
  },
  missing: {
    label: "Missing",
    icon: XIcon,
    chip: "bg-critical-soft border-critical/30",
    iconClass: "text-critical-ink",
  },
};

export function StatusLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legend">
      {(Object.keys(STATUS_META) as SkillStatus[]).map((status) => {
        const meta = STATUS_META[status];
        const Icon = meta.icon;
        return (
          <li key={status} className="inline-flex items-center gap-1.5">
            <Icon className={cx("text-sm", meta.iconClass)} />
            {meta.label}
          </li>
        );
      })}
    </ul>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "good" | "warning" | "critical" }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        tone === "neutral" && "bg-surface-2 text-ink-2 ring-1 ring-line",
        tone === "accent" && "bg-accent-soft text-accent-ink",
        tone === "good" && "bg-good-soft text-good-ink",
        tone === "warning" && "bg-warning-soft text-warning-ink",
        tone === "critical" && "bg-critical-soft text-critical-ink",
      )}
    >
      {children}
    </span>
  );
}
