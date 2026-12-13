import { SKILLS, type SkillDefinition } from "./taxonomy";
import { escapeRegExp } from "./text";

export interface SkillHit {
  skill: SkillDefinition;
  count: number;
  /** Character offset of the first match, for evidence excerpts. */
  firstIndex: number;
  matchedText: string;
}

interface CompiledSkill {
  skill: SkillDefinition;
  patterns: RegExp[];
}

// Characters that, when adjacent, mean we are inside a larger token
// ("JavaScript" must not match "Java", "C++" must not match "C").
const LOOSE_BEFORE = "(?<![\\w+#.])";
const LOOSE_AFTER = "(?![\\w+#])";
const STRICT_BEFORE = "(?<![\\w+#.&'-])";
const STRICT_AFTER = "(?![\\w+#&'-])";

function aliasSource(alias: string): string {
  // Allow "Power BI", "Power-BI" and "Power  BI" to match the same alias.
  return escapeRegExp(alias.trim()).replace(/\\?[\s-]+/g, "[\\s-]+");
}

function compile(skill: SkillDefinition): CompiledSkill {
  const patterns: RegExp[] = [];
  const loose = [...new Set(skill.aliases.map((a) => a.trim()).filter(Boolean))];
  if (loose.length > 0) {
    // Longest first so "Spring Boot" wins over a shorter overlapping alias.
    loose.sort((a, b) => b.length - a.length);
    patterns.push(new RegExp(`${LOOSE_BEFORE}(?:${loose.map(aliasSource).join("|")})${LOOSE_AFTER}`, "gi"));
  }
  if (skill.strict?.length) {
    patterns.push(new RegExp(`${STRICT_BEFORE}(?:${skill.strict.map(aliasSource).join("|")})${STRICT_AFTER}`, "g"));
  }
  return { skill, patterns };
}

const COMPILED: CompiledSkill[] = SKILLS.map(compile);

/**
 * Finds every taxonomy skill mentioned in `text`. Matching is purely lexical
 * and deterministic, which is what makes the score reproducible and testable.
 */
export function findSkills(text: string): Map<string, SkillHit> {
  const hits = new Map<string, SkillHit>();
  if (!text) return hits;

  for (const { skill, patterns } of COMPILED) {
    let count = 0;
    let firstIndex = Number.POSITIVE_INFINITY;
    let matchedText = "";
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      for (const match of text.matchAll(pattern)) {
        count += 1;
        if (match.index < firstIndex) {
          firstIndex = match.index;
          matchedText = match[0];
        }
      }
    }
    if (count > 0) hits.set(skill.id, { skill, count, firstIndex, matchedText });
  }
  return hits;
}
