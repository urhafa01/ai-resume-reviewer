import { findSkills } from "./skills";
import { SKILL_BY_ID } from "./taxonomy";
import { isBulletLine, JOB_BOILERPLATE, normalizeText, stem, STOPWORDS, stripBullet, tokenize } from "./text";

export type Importance = "required" | "preferred";
export type Seniority = "intern" | "entry" | "mid" | "senior";

export interface JobSkill {
  id: string;
  importance: Importance;
  /** Mentions across the posting; repeated skills matter more. */
  mentions: number;
}

export interface JobKeyword {
  term: string;
  /** Stemmed form used for matching. */
  stemmed: string;
  weight: number;
}

export interface ParsedJob {
  text: string;
  title: string | null;
  seniority: Seniority | null;
  yearsRequired: number | null;
  skills: JobSkill[];
  keywords: JobKeyword[];
}

type JobContext = "required" | "preferred" | "responsibilities" | "ignore" | "neutral";

const CONTEXT_HEADINGS: Array<[JobContext, RegExp]> = [
  [
    "preferred",
    /\b(preferred|nice[\s-]to[\s-]haves?|bonus(\s+points)?|pluses|extra\s+credit|desired|good\s+to\s+have|ideally)\b/i,
  ],
  [
    "required",
    /\b(requirements?|qualifications|must[\s-]haves?|what\s+you('|\s+wi)ll\s+(need|bring)|what\s+we('|\s+a)re\s+looking\s+for|who\s+you\s+are|you\s+(have|bring|might\s+be)|skills|minimum|basic\s+qualifications)\b/i,
  ],
  [
    "responsibilities",
    /\b(responsibilities|what\s+you('|\s+wi)ll\s+do|the\s+role|your\s+role|day[\s-]to[\s-]day|in\s+this\s+role|duties|about\s+the\s+(role|job|position))\b/i,
  ],
  [
    "ignore",
    /\b(benefits|perks|compensation|salary|pay\s+range|equal\s+opportunity|eeo|about\s+(us|the\s+company)|who\s+we\s+are|our\s+(mission|values|culture)|why\s+join|how\s+to\s+apply|accommodations?)\b/i,
  ],
];

const PREFERRED_LINE = /\b(preferred|nice[\s-]to[\s-]have|a\s+plus|is\s+a\s+bonus|bonus|desirable|ideally|familiarity\s+with\s+.+\s+helpful|helpful\s+but\s+not\s+required|not\s+required)\b/i;

function looksLikeHeading(line: string): boolean {
  if (isBulletLine(line)) return false;
  const cleaned = line.replace(/[:]+$/, "").trim();
  const words = cleaned.split(/\s+/).length;
  // A line that names a skill ("Strong React skills") is content, not a heading.
  return (
    words <= 6 &&
    cleaned.length <= 60 &&
    /^[A-Z]/.test(cleaned) &&
    !/[.!?,;]$/.test(cleaned) &&
    findSkills(cleaned).size === 0
  );
}

function classifyLines(text: string): Array<{ line: string; context: JobContext }> {
  let context: JobContext = "neutral";
  return text.split("\n").map((line) => {
    if (looksLikeHeading(line)) {
      const match = CONTEXT_HEADINGS.find(([, pattern]) => pattern.test(line));
      if (match) {
        context = match[0];
        return { line, context };
      }
    }
    return { line, context };
  });
}

function detectSeniority(text: string, title: string | null): Seniority | null {
  const haystack = `${title ?? ""}\n${text}`.toLowerCase();
  const titleText = (title ?? "").toLowerCase();
  if (/\bintern(ship)?\b|\bco-?op\b/.test(titleText) || /\b(summer\s+)?internship\b/.test(haystack.slice(0, 400))) {
    return "intern";
  }
  if (/\b(senior|sr\.?|staff|principal|lead)\b/.test(titleText)) return "senior";
  if (/\b(junior|jr\.?|entry[\s-]level|new\s+grad(uate)?|graduate|associate)\b/.test(titleText || haystack.slice(0, 400))) {
    return "entry";
  }
  if (/\bmid[\s-]level\b/.test(haystack)) return "mid";
  return null;
}

const YEARS_RE = /(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*)?(?:\+\s*)?years?(?:\s+of)?(?:\s+\w+){0,4}?\s+(?:experience|exp\b)/gi;

function detectYearsRequired(lines: Array<{ line: string; context: JobContext }>): number | null {
  let best: number | null = null;
  for (const { line, context } of lines) {
    if (context === "ignore" || context === "preferred" || PREFERRED_LINE.test(line)) continue;
    for (const match of line.matchAll(YEARS_RE)) {
      const years = Number(match[1]);
      if (years > 0 && years <= 20) best = best === null ? years : Math.min(best, years);
    }
  }
  return best;
}

/**
 * Picks domain keywords that are not already captured as skills: things like
 * "payments", "observability" or "design system". Bigrams get a boost because
 * they are usually more specific than single words.
 */
function extractKeywords(contentText: string, skillTerms: Set<string>, limit = 12): JobKeyword[] {
  const isContent = (t: string) =>
    !STOPWORDS.has(t) && !JOB_BOILERPLATE.has(t) && !skillTerms.has(t) && !/^\d/.test(t) && t.length >= 3;

  const counts = new Map<string, { term: string; count: number; bigram: boolean }>();
  const bump = (key: string, term: string, bigram: boolean) => {
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { term, count: 1, bigram });
  };

  // Bigrams never cross a line or clause boundary, which keeps out noise
  // such as "alerting write" spanning two bullets.
  for (const clause of contentText.split(/[\n.,;:!?()\u2014\u2013]+|\s-\s/)) {
    const tokens = tokenize(clause);
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (isContent(t) && t.length >= 4) bump(stem(t), t, false);
      const next = tokens[i + 1];
      if (next && isContent(t) && isContent(next)) bump(`${stem(t)} ${stem(next)}`, `${t} ${next}`, true);
    }
  }

  return [...counts.entries()]
    .map(([stemmed, { term, count, bigram }]) => ({ stemmed, term, weight: count * (bigram ? 1.6 : 1) }))
    .filter((k) => k.weight >= 1.6)
    .sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term))
    // Drop unigrams fully contained in a stronger bigram to avoid duplicates.
    .filter((k, _, all) => k.stemmed.includes(" ") || !all.some((o) => o.stemmed.includes(" ") && o.weight >= k.weight && o.stemmed.split(" ").includes(k.stemmed)))
    .slice(0, limit)
    .map((k) => ({ ...k, weight: Math.round(k.weight * 10) / 10 }));
}

export function parseJob(raw: string): ParsedJob {
  const text = normalizeText(raw);
  const firstLine = text.split("\n").find((l) => l.trim().length > 0) ?? null;
  const title = firstLine && firstLine.length <= 90 && !/[.!?]$/.test(firstLine) ? stripBullet(firstLine) : null;
  const lines = classifyLines(text);

  const skillStats = new Map<string, { required: number; preferred: number }>();
  for (const { line, context } of lines) {
    if (context === "ignore") continue;
    const preferred = context === "preferred" || PREFERRED_LINE.test(line);
    for (const [id, hit] of findSkills(line)) {
      const stats = skillStats.get(id) ?? { required: 0, preferred: 0 };
      if (preferred) stats.preferred += hit.count;
      else stats.required += hit.count;
      skillStats.set(id, stats);
    }
  }

  const skills: JobSkill[] = [...skillStats.entries()]
    .map(([id, stats]) => ({
      id,
      importance: (stats.required > 0 ? "required" : "preferred") as Importance,
      mentions: stats.required + stats.preferred,
    }))
    .sort((a, b) => b.mentions - a.mentions || a.id.localeCompare(b.id));

  const skillTerms = new Set<string>();
  for (const { id } of skills) {
    const def = SKILL_BY_ID.get(id);
    for (const alias of [...(def?.aliases ?? []), ...(def?.strict ?? [])]) {
      for (const token of tokenize(alias)) skillTerms.add(token);
    }
  }

  const contentText = lines
    .filter(({ context }) => context !== "ignore")
    .map(({ line }) => line)
    .join("\n");

  return {
    text,
    title,
    seniority: detectSeniority(text, title),
    yearsRequired: detectYearsRequired(lines),
    skills,
    keywords: extractKeywords(contentText, skillTerms),
  };
}
