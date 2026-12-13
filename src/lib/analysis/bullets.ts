import type { ResumeBullet, ResumeSectionKind } from "./resume";
import { wordCount } from "./text";

/**
 * Bullet impact rubric. Each check is worth a fixed number of points so a
 * bullet's score can be explained line by line in the UI.
 */
export const BULLET_RUBRIC = {
  actionVerb: 30,
  quantified: 35,
  length: 15,
  noWeakPhrase: 10,
  noFirstPerson: 10,
} as const;

export type BulletIssue = "no-action-verb" | "no-metric" | "too-short" | "too-long" | "weak-phrase" | "first-person";

export interface BulletAssessment {
  text: string;
  section: ResumeSectionKind;
  score: number;
  issues: BulletIssue[];
  checks: Record<keyof typeof BULLET_RUBRIC, boolean>;
}

export const ISSUE_LABELS: Record<BulletIssue, string> = {
  "no-action-verb": "Starts without a strong action verb",
  "no-metric": "No measurable result (number, %, $, time, scale)",
  "too-short": "Too short to show scope or impact",
  "too-long": "Too long to scan; split or tighten",
  "weak-phrase": "Uses a passive phrase such as “responsible for”",
  "first-person": "Uses first person (“I”, “my”)",
};

const ACTION_VERBS = new Set(
  `accelerated achieved analyzed architected automated boosted built championed coached collaborated
  completed conceived consolidated created cut debugged decreased delivered deployed designed developed
  devised diagnosed directed doubled drove eliminated enabled engineered established evaluated expanded
  facilitated founded generated grew guided halved identified implemented improved increased initiated
  instrumented integrated introduced launched led maintained managed mentored migrated modernized monitored
  negotiated optimized orchestrated organized overhauled owned partnered pioneered planned presented
  prototyped published raised rebuilt redesigned reduced refactored remediated replaced resolved
  restructured revamped saved scaled secured shipped simplified spearheaded standardized streamlined
  strengthened taught tested trained transformed tripled troubleshot unified upgraded validated wrote
  authored benchmarked containerized cleaned coordinated curated defined documented drafted executed
  formalized hardened implemented investigated modeled parallelized profiled programmed provisioned
  quantified researched reworked shortened sped tuned visualized won`.split(/\s+/),
);

const WEAK_PHRASES = [
  /\bresponsible for\b/i,
  /\bduties (included|include)\b/i,
  /\bhelped( to)?\b/i,
  /\bworked on\b/i,
  /\bassisted (with|in)\b/i,
  /\binvolved in\b/i,
  /\btasked with\b/i,
  /\bparticipated in\b/i,
  /\bfamiliar with\b/i,
];

// Numbers, percentages, money, multipliers and scale words count as metrics.
const METRIC_RE =
  /(\d+(\.\d+)?\s*(%|x|×|k|m|b|ms|s|sec|seconds|minutes|hours|hrs|days|weeks|users|customers|clients|requests|rps|qps)?\b)|(\$\s?\d)|(\b(two|three|four|five|six|seven|eight|nine|ten|dozens?|hundreds?|thousands?|millions?)\b)/i;

const FIRST_PERSON = /(^|\s)(i|me|my|myself)(\s|$|[,.])/i;

export function isActionVerb(word: string): boolean {
  return ACTION_VERBS.has(word.toLowerCase());
}

function firstWord(text: string): string {
  return (text.match(/[A-Za-z][A-Za-z-]*/)?.[0] ?? "").toLowerCase();
}

export function assessBullet(bullet: ResumeBullet): BulletAssessment {
  const words = wordCount(bullet.text);
  const verb = firstWord(bullet.text);
  const checks = {
    actionVerb: ACTION_VERBS.has(verb),
    quantified: METRIC_RE.test(bullet.text),
    length: words >= 8 && words <= 35,
    noWeakPhrase: !WEAK_PHRASES.some((re) => re.test(bullet.text)),
    noFirstPerson: !FIRST_PERSON.test(bullet.text),
  };

  const issues: BulletIssue[] = [];
  if (!checks.actionVerb) issues.push("no-action-verb");
  if (!checks.quantified) issues.push("no-metric");
  if (words < 8) issues.push("too-short");
  if (words > 35) issues.push("too-long");
  if (!checks.noWeakPhrase) issues.push("weak-phrase");
  if (!checks.noFirstPerson) issues.push("first-person");

  const score = (Object.keys(BULLET_RUBRIC) as Array<keyof typeof BULLET_RUBRIC>).reduce(
    (sum, key) => sum + (checks[key] ? BULLET_RUBRIC[key] : 0),
    0,
  );

  return { text: bullet.text, section: bullet.section, score, issues, checks };
}
