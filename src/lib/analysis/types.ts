import type { BulletAssessment } from "./bullets";
import type { Importance, Seniority } from "./job";
import type { SkillCategory } from "./taxonomy";

export type ComponentId = "requiredSkills" | "preferredSkills" | "keywords" | "impact" | "experience" | "structure";

export interface ScoreComponent {
  id: ComponentId;
  label: string;
  /** Nominal weight from the scoring model (0-100). */
  baseWeight: number;
  /** Weight after redistributing components that do not apply (0-100). */
  weight: number;
  /** Component score, 0-100. `null` when the component does not apply. */
  score: number | null;
  /** Points contributed to the overall score: score × weight / 100. */
  points: number;
  summary: string;
}

/**
 * How strongly the resume backs up a skill the job asks for:
 * - demonstrated: used in experience/project content (full credit)
 * - claimed: only listed in a skills section (partial credit)
 * - transferable: a closely related skill is present (small credit)
 * - missing: no evidence
 */
export type SkillStatus = "demonstrated" | "claimed" | "transferable" | "missing";

export interface SkillMatch {
  id: string;
  name: string;
  category: SkillCategory;
  importance: Importance;
  status: SkillStatus;
  credit: number;
  mentions: number;
  evidence?: string;
  transferableFrom?: string;
}

export interface KeywordMatch {
  term: string;
  weight: number;
  present: boolean;
}

export type ScoreBand = "excellent" | "strong" | "moderate" | "weak";

export interface AnalysisReport {
  modelVersion: string;
  overall: number;
  band: ScoreBand;
  components: ScoreComponent[];
  skills: SkillMatch[];
  /** Skills on the resume that the posting does not mention. */
  additionalSkills: string[];
  keywords: KeywordMatch[];
  bullets: BulletAssessment[];
  job: {
    title: string | null;
    seniority: Seniority | null;
    yearsRequired: number | null;
    requiredCount: number;
    preferredCount: number;
  };
  resume: {
    wordCount: number;
    bulletCount: number;
    yearsExperience: number;
    sections: string[];
    contact: { email: boolean; phone: boolean; linkedin: boolean; portfolio: boolean };
  };
}
