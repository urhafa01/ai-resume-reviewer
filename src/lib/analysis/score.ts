import { assessBullet, type BulletAssessment } from "./bullets";
import { parseJob, type ParsedJob } from "./job";
import { parseResume, sectionKinds, type ParsedResume, type ResumeSectionKind } from "./resume";
import { findSkills } from "./skills";
import { categoryWeight, SKILL_BY_ID, SKILLS } from "./taxonomy";
import { stem, stripBullet, tokenize } from "./text";
import type {
  AnalysisReport,
  ComponentId,
  KeywordMatch,
  ScoreBand,
  ScoreComponent,
  SkillMatch,
  SkillStatus,
} from "./types";

export const MODEL_VERSION = "fit-score/1.0";

/**
 * The published scoring model. Weights sum to 100. When a component does not
 * apply (for example, the posting lists no preferred skills) its weight is
 * redistributed proportionally across the components that do, so a posting's
 * structure never silently caps the achievable score.
 */
export const SCORING_MODEL: ReadonlyArray<{ id: ComponentId; label: string; weight: number; description: string }> = [
  {
    id: "requiredSkills",
    label: "Required skills",
    weight: 40,
    description:
      "Coverage of the skills the posting requires. Demonstrated in experience or projects = 100% credit, listed only in a skills section = 70%, a closely related skill = 40%, missing = 0%. Soft skills count half, and skills the posting repeats count more.",
  },
  {
    id: "preferredSkills",
    label: "Preferred skills",
    weight: 10,
    description: "The same evidence rules applied to nice-to-have skills.",
  },
  {
    id: "keywords",
    label: "Domain keywords",
    weight: 15,
    description:
      "Share of the posting's most frequent domain terms (non-skill words and two-word phrases, weighted by frequency) that appear in the resume.",
  },
  {
    id: "impact",
    label: "Bullet impact",
    weight: 20,
    description:
      "Average rubric score of experience and project bullets: strong action verb (30), measurable result (35), 8-35 words (15), no passive filler (10), no first person (10).",
  },
  {
    id: "experience",
    label: "Experience fit",
    weight: 10,
    description:
      "Dated experience against the years the posting asks for, capped at 100%. For internships and entry-level roles without a years requirement, projects and internships count.",
  },
  {
    id: "structure",
    label: "Structure & ATS readiness",
    weight: 5,
    description:
      "Standard sections an applicant tracking system can parse (experience or projects, education, skills), contact details, and a length of 250-1,100 words.",
  },
];

export const STATUS_CREDIT: Record<SkillStatus, number> = {
  demonstrated: 1,
  claimed: 0.7,
  transferable: 0.4,
  missing: 0,
};

const EVIDENCE_SECTIONS: ReadonlySet<ResumeSectionKind> = new Set(["experience", "projects", "activities", "summary"]);

/** A comma/pipe separated line is a list, not evidence of use. */
function isListLine(line: string): boolean {
  const separators = (line.match(/[,|;•·]/g) ?? []).length;
  return separators >= 2 && separators * 4 >= line.split(/\s+/).length;
}

interface ResumeSkillEvidence {
  demonstrated: boolean;
  evidence: string;
  mentions: number;
}

function collectResumeSkills(resume: ParsedResume): Map<string, ResumeSkillEvidence> {
  const result = new Map<string, ResumeSkillEvidence>();
  const structured = resume.sections.some((s) => s.kind !== "header");

  for (const section of resume.sections) {
    for (const line of section.text.split("\n")) {
      const hits = findSkills(line);
      if (hits.size === 0) continue;
      const evidenceLine =
        !isListLine(line) && (structured ? EVIDENCE_SECTIONS.has(section.kind) : line.split(/\s+/).length >= 6);
      for (const [id, hit] of hits) {
        const existing = result.get(id);
        const clean = stripBullet(line);
        const clipped = clean.length > 220 ? `${clean.slice(0, 217)}…` : clean;
        if (!existing) {
          result.set(id, { demonstrated: evidenceLine, evidence: clipped, mentions: hit.count });
        } else {
          existing.mentions += hit.count;
          if (evidenceLine && !existing.demonstrated) {
            existing.demonstrated = true;
            existing.evidence = clipped;
          }
        }
      }
    }
  }
  return result;
}

function matchSkills(job: ParsedJob, resumeSkills: Map<string, ResumeSkillEvidence>): SkillMatch[] {
  const familyIndex = new Map<string, string[]>();
  for (const id of resumeSkills.keys()) {
    const family = SKILL_BY_ID.get(id)?.family;
    if (family) familyIndex.set(family, [...(familyIndex.get(family) ?? []), id]);
  }

  return job.skills.map((jobSkill) => {
    const def = SKILL_BY_ID.get(jobSkill.id)!;
    const own = resumeSkills.get(jobSkill.id);
    let status: SkillStatus = "missing";
    let evidence: string | undefined;
    let transferableFrom: string | undefined;

    if (own) {
      status = own.demonstrated ? "demonstrated" : "claimed";
      evidence = own.evidence;
    } else if (def.family) {
      const related = (familyIndex.get(def.family) ?? []).filter((id) => id !== def.id);
      if (related.length > 0) {
        status = "transferable";
        transferableFrom = related.map((id) => SKILL_BY_ID.get(id)!.name).join(", ");
        evidence = resumeSkills.get(related[0])?.evidence;
      }
    }

    return {
      id: def.id,
      name: def.name,
      category: def.category,
      importance: jobSkill.importance,
      status,
      credit: STATUS_CREDIT[status],
      mentions: jobSkill.mentions,
      evidence,
      transferableFrom,
    };
  });
}

function skillCoverage(matches: SkillMatch[]): number | null {
  if (matches.length === 0) return null;
  let earned = 0;
  let possible = 0;
  for (const match of matches) {
    // Repeated skills matter more, with diminishing returns.
    const weight = categoryWeight(match.category) * (1 + Math.min(match.mentions - 1, 2) * 0.25);
    earned += match.credit * weight;
    possible += weight;
  }
  return (earned / possible) * 100;
}

function matchKeywords(job: ParsedJob, resume: ParsedResume): KeywordMatch[] {
  const stems = tokenize(resume.text).map(stem);
  const unigramSet = new Set(stems);
  const joined = ` ${stems.join(" ")} `;
  return job.keywords.map((keyword) => ({
    term: keyword.term,
    weight: keyword.weight,
    present: keyword.stemmed.includes(" ") ? joined.includes(` ${keyword.stemmed} `) : unigramSet.has(keyword.stemmed),
  }));
}

function keywordScore(keywords: KeywordMatch[]): number | null {
  if (keywords.length === 0) return null;
  const total = keywords.reduce((sum, k) => sum + k.weight, 0);
  const present = keywords.filter((k) => k.present).reduce((sum, k) => sum + k.weight, 0);
  return (present / total) * 100;
}

function impactScore(bullets: BulletAssessment[]): number {
  const core = bullets.filter((b) => b.section === "experience" || b.section === "projects");
  const pool = core.length > 0 ? core : bullets;
  if (pool.length === 0) return 0;
  return pool.reduce((sum, b) => sum + b.score, 0) / pool.length;
}

function experienceScore(job: ParsedJob, resume: ParsedResume): { score: number | null; summary: string } {
  const years = resume.experienceMonths / 12;
  const kinds = sectionKinds(resume);
  const hasPractical = kinds.has("experience") || kinds.has("projects");

  if (job.yearsRequired) {
    const ratio = Math.min(1, years / job.yearsRequired);
    return {
      score: ratio * 100,
      summary:
        years === 0
          ? `The posting asks for ${job.yearsRequired}+ years; no dated roles were found (use "Mon YYYY – Mon YYYY").`
          : `About ${years.toFixed(1)} years of dated experience against ${job.yearsRequired}+ required.`,
    };
  }
  if (job.seniority === "intern" || job.seniority === "entry") {
    return {
      score: hasPractical ? 100 : 60,
      summary: hasPractical
        ? "Entry-level role with no years requirement; your experience and projects satisfy it."
        : "Entry-level role, but no experience or projects section was detected.",
    };
  }
  return { score: null, summary: "The posting states no years requirement, so this component is not scored." };
}

function structureScore(resume: ParsedResume): { score: number; summary: string } {
  const kinds = sectionKinds(resume);
  const checks: Array<[boolean, number, string]> = [
    [kinds.has("experience") || kinds.has("projects"), 25, "experience or projects section"],
    [kinds.has("education"), 15, "education section"],
    [kinds.has("skills"), 20, "skills section"],
    [resume.contact.email, 15, "email address"],
    [resume.contact.linkedin || resume.contact.portfolio, 10, "LinkedIn, GitHub or portfolio link"],
    [resume.wordCount >= 250 && resume.wordCount <= 1100, 15, `length of 250-1,100 words (yours: ${resume.wordCount})`],
  ];
  const score = checks.reduce((sum, [ok, points]) => sum + (ok ? points : 0), 0);
  const missing = checks.filter(([ok]) => !ok).map(([, , label]) => label);
  return {
    score,
    summary: missing.length === 0 ? "All standard sections and contact details are present." : `Missing: ${missing.join("; ")}.`,
  };
}

export function scoreBand(score: number): ScoreBand {
  if (score >= 85) return "excellent";
  if (score >= 70) return "strong";
  if (score >= 50) return "moderate";
  return "weak";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function describeSkills(matches: SkillMatch[], kind: string): string {
  if (matches.length === 0) return `The posting lists no ${kind} skills that the taxonomy recognises, so this component is not scored.`;
  const count = (status: SkillStatus) => matches.filter((m) => m.status === status).length;
  return `${count("demonstrated")} demonstrated, ${count("claimed")} listed only, ${count("transferable")} transferable, ${count("missing")} missing of ${matches.length} ${kind} skills.`;
}

/** Applies the scoring model, redistributing weight from components that do not apply. */
export function combineComponents(
  raw: Array<{ id: ComponentId; score: number | null; summary: string }>,
): { overall: number; components: ScoreComponent[] } {
  const applicableWeight = SCORING_MODEL.filter((m) => raw.find((r) => r.id === m.id)?.score !== null).reduce(
    (sum, m) => sum + m.weight,
    0,
  );
  const components = SCORING_MODEL.map((model) => {
    const entry = raw.find((r) => r.id === model.id);
    const score = entry?.score ?? null;
    const weight = score === null || applicableWeight === 0 ? 0 : (model.weight / applicableWeight) * 100;
    const clamped = score === null ? null : Math.max(0, Math.min(100, score));
    return {
      id: model.id,
      label: model.label,
      baseWeight: model.weight,
      weight: round1(weight),
      score: clamped === null ? null : Math.round(clamped),
      points: clamped === null ? 0 : round1((clamped * weight) / 100),
      summary: entry?.summary ?? "",
    };
  });
  // Summing the displayed points keeps the headline number reconcilable with the breakdown.
  const overall = Math.round(components.reduce((sum, c) => sum + c.points, 0));
  return { overall: Math.max(0, Math.min(100, overall)), components };
}

export interface AnalyzeOptions {
  now?: Date;
}

/**
 * Deterministic, explainable resume-to-job analysis. The same inputs always
 * produce the same report; no network calls, no randomness. The AI layer
 * builds on this report but never changes the score.
 */
export function analyzeResume(resumeText: string, jobText: string, options: AnalyzeOptions = {}): AnalysisReport {
  const resume = parseResume(resumeText, options.now);
  const job = parseJob(jobText);
  const resumeSkills = collectResumeSkills(resume);
  const skills = matchSkills(job, resumeSkills);
  const required = skills.filter((s) => s.importance === "required");
  const preferred = skills.filter((s) => s.importance === "preferred");
  const keywords = matchKeywords(job, resume);
  const bullets = resume.bullets.map(assessBullet);
  const experience = experienceScore(job, resume);
  const structure = structureScore(resume);
  const impact = impactScore(bullets);
  const strongBullets = bullets.filter((b) => b.score >= 75).length;

  const { overall, components } = combineComponents([
    { id: "requiredSkills", score: skillCoverage(required), summary: describeSkills(required, "required") },
    { id: "preferredSkills", score: skillCoverage(preferred), summary: describeSkills(preferred, "preferred") },
    {
      id: "keywords",
      score: keywordScore(keywords),
      summary:
        keywords.length === 0
          ? "No recurring domain keywords were found in the posting."
          : `${keywords.filter((k) => k.present).length} of ${keywords.length} top domain keywords appear in your resume.`,
    },
    {
      id: "impact",
      score: impact,
      summary:
        bullets.length === 0
          ? "No achievement bullets were detected. Use one line per accomplishment, starting with a verb."
          : `${strongBullets} of ${bullets.length} bullets are strong (75+). Quantified results are the biggest lever.`,
    },
    { id: "experience", ...experience },
    { id: "structure", ...structure },
  ]);

  const jobSkillIds = new Set(job.skills.map((s) => s.id));
  const additionalSkills = SKILLS.filter((s) => resumeSkills.has(s.id) && !jobSkillIds.has(s.id) && s.category !== "soft").map(
    (s) => s.name,
  );

  return {
    modelVersion: MODEL_VERSION,
    overall,
    band: scoreBand(overall),
    components,
    skills,
    additionalSkills,
    keywords,
    bullets: bullets.slice(0, 40),
    job: {
      title: job.title,
      seniority: job.seniority,
      yearsRequired: job.yearsRequired,
      requiredCount: required.length,
      preferredCount: preferred.length,
    },
    resume: {
      wordCount: resume.wordCount,
      bulletCount: bullets.length,
      yearsExperience: round1(resume.experienceMonths / 12),
      sections: [...sectionKinds(resume)].filter((k) => k !== "header" && k !== "other"),
      contact: resume.contact,
    },
  };
}
