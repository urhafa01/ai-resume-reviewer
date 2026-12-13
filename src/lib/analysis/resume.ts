import { isBulletLine, normalizeText, stripBullet, wordCount } from "./text";

export type ResumeSectionKind =
  | "header"
  | "summary"
  | "experience"
  | "projects"
  | "education"
  | "skills"
  | "certifications"
  | "activities"
  | "other";

export interface ResumeSection {
  kind: ResumeSectionKind;
  heading: string;
  text: string;
}

export interface ResumeBullet {
  text: string;
  section: ResumeSectionKind;
}

export interface ParsedResume {
  text: string;
  sections: ResumeSection[];
  bullets: ResumeBullet[];
  wordCount: number;
  /** Total months of dated experience, overlapping ranges merged. */
  experienceMonths: number;
  contact: {
    email: boolean;
    phone: boolean;
    linkedin: boolean;
    portfolio: boolean;
  };
}

const HEADINGS: Array<[ResumeSectionKind, RegExp]> = [
  ["summary", /^(professional\s+)?(summary|profile|objective|about(\s+me)?|career\s+objective)$/i],
  [
    "experience",
    /^(work\s+|professional\s+|relevant\s+|industry\s+)?(experience|employment(\s+history)?|work\s+history|internships?|career\s+history)$/i,
  ],
  ["projects", /^(personal\s+|academic\s+|selected\s+|technical\s+|side\s+)?projects?$/i],
  ["education", /^(education|academic\s+background|education\s*(&|and)\s*training)$/i],
  [
    "skills",
    /^(technical\s+|core\s+|key\s+)?(skills|competencies|technologies|tech\s+stack|tools(\s*(&|and)\s*technologies)?|skills\s*(&|and)\s*(tools|technologies|interests))$/i,
  ],
  ["certifications", /^(certifications?|licenses?(\s*(&|and)\s*certifications?)?|courses?|coursework|relevant\s+coursework)$/i],
  [
    "activities",
    /^(leadership(\s*(&|and)\s*activities)?|activities|extracurriculars?|volunteer(ing)?(\s+experience)?|awards?(\s*(&|and)\s*honou?rs)?|honou?rs|achievements|publications)$/i,
  ],
];

function headingKind(line: string): ResumeSectionKind | null {
  const cleaned = line.replace(/[:|]+$/, "").replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.length > 45 || isBulletLine(line)) return null;
  for (const [kind, pattern] of HEADINGS) {
    if (pattern.test(cleaned)) return kind;
  }
  return null;
}

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

const MONTH_NAME = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE_POINT = `(?:${MONTH_NAME}\\.?\\s+\\d{4}|\\d{1,2}\\/\\d{4}|\\d{4})`;
const DATE_RANGE = new RegExp(
  `(${DATE_POINT})\\s*(?:-|–|—|to|until)\\s*(${DATE_POINT}|present|current|now|today|ongoing)`,
  "gi",
);

function toMonthIndex(point: string, now: Date): number | null {
  const p = point.toLowerCase().replace(/\./g, "").trim();
  if (/^(present|current|now|today|ongoing)$/.test(p)) return now.getFullYear() * 12 + now.getMonth();
  const slash = p.match(/^(\d{1,2})\/(\d{4})$/);
  if (slash) return Number(slash[2]) * 12 + (Number(slash[1]) - 1);
  const named = p.match(/^([a-z]+)\s+(\d{4})$/);
  if (named) {
    const month = MONTHS[named[1].slice(0, 4)] ?? MONTHS[named[1].slice(0, 3)];
    if (month === undefined) return null;
    return Number(named[2]) * 12 + month;
  }
  const year = p.match(/^(\d{4})$/);
  if (year) return Number(year[1]) * 12;
  return null;
}

/** Sums dated ranges, merging overlaps so concurrent roles are not double counted. */
export function estimateExperienceMonths(text: string, now: Date = new Date()): number {
  const ranges: Array<[number, number]> = [];
  for (const match of text.matchAll(DATE_RANGE)) {
    const start = toMonthIndex(match[1], now);
    let end = toMonthIndex(match[2], now);
    if (start === null || end === null) continue;
    // A bare end year ("2021 - 2023") means "some time in 2023": count it as inclusive.
    if (/^\d{4}$/.test(match[2].trim())) end += 11;
    if (end < start || start < 1960 * 12 || end > (now.getFullYear() + 1) * 12) continue;
    ranges.push([start, end + 1]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let current: [number, number] | null = null;
  for (const range of ranges) {
    if (!current || range[0] > current[1]) {
      if (current) total += current[1] - current[0];
      current = [...range];
    } else {
      current[1] = Math.max(current[1], range[1]);
    }
  }
  if (current) total += current[1] - current[0];
  return total;
}

function splitSections(lines: string[]): ResumeSection[] {
  const sections: ResumeSection[] = [];
  let current: ResumeSection = { kind: "header", heading: "", text: "" };
  for (const line of lines) {
    const kind = headingKind(line);
    if (kind) {
      if (current.text.trim() || current.kind !== "header") sections.push(current);
      current = { kind, heading: line.replace(/[:|]+$/, "").trim(), text: "" };
    } else {
      current.text += (current.text ? "\n" : "") + line;
    }
  }
  sections.push(current);
  return sections.filter((section) => section.text.trim().length > 0);
}

const DATE_LINE = new RegExp(`${DATE_POINT}`, "i");
const BULLET_SECTIONS: ReadonlySet<ResumeSectionKind> = new Set(["experience", "projects", "activities", "summary"]);

/**
 * Extracts achievement bullets. PDF text often wraps a single bullet across
 * several lines, so continuation lines are folded back into the bullet that
 * precedes them. When a resume has no bullet glyphs at all, sentence-like
 * lines in experience/projects are used instead.
 */
function extractBullets(sections: ResumeSection[]): ResumeBullet[] {
  const bullets: ResumeBullet[] = [];
  for (const section of sections) {
    if (!BULLET_SECTIONS.has(section.kind)) continue;
    const lines = section.text.split("\n");
    const hasGlyphs = lines.some(isBulletLine);
    let open: ResumeBullet | null = null;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        open = null;
        continue;
      }
      if (isBulletLine(line)) {
        open = { text: stripBullet(line), section: section.kind };
        bullets.push(open);
        continue;
      }
      if (hasGlyphs) {
        const continuation =
          open !== null &&
          !/[.!?]$/.test(open.text) &&
          (/^[a-z0-9(%$&,]/.test(line) || (open.text.length > 55 && !DATE_LINE.test(line) && line.length > 20));
        if (continuation && open) {
          open.text = `${open.text} ${line}`.replace(/\s+/g, " ");
        } else {
          open = null; // a role title, company or date line
        }
        continue;
      }
      // No bullet glyphs: treat sentence-like lines as bullets.
      if (section.kind !== "summary" && wordCount(line) >= 7 && !DATE_LINE.test(line.slice(0, 25))) {
        bullets.push({ text: line, section: section.kind });
      }
    }
  }
  // Two-word bullets are kept so the rubric can flag them as too short.
  return bullets.filter((b) => wordCount(b.text) >= 2);
}

export function parseResume(raw: string, now: Date = new Date()): ParsedResume {
  const text = normalizeText(raw);
  const lines = text.split("\n");
  const sections = splitSections(lines);
  const experienceText = sections
    .filter((s) => s.kind === "experience")
    .map((s) => s.text)
    .join("\n");

  return {
    text,
    sections,
    bullets: extractBullets(sections),
    wordCount: wordCount(text),
    experienceMonths: estimateExperienceMonths(experienceText, now),
    contact: {
      email: /[\w.+-]+@[\w-]+\.[\w.-]+/.test(text),
      phone: /(\+?\d[\d\s().-]{8,}\d)/.test(text),
      linkedin: /linkedin\.com\/|linkedin/i.test(text),
      portfolio: /github\.com\/|gitlab\.com\/|https?:\/\/|www\.|portfolio/i.test(text),
    },
  };
}

export function sectionKinds(resume: ParsedResume): Set<ResumeSectionKind> {
  return new Set(resume.sections.map((s) => s.kind));
}
