// ─────────────────────────────────────────────────────────────────────────────
// Skill intelligence: taxonomy, aliases and context-aware matching.
//
// Rules (in order), each match records how it was found:
//   1. exact name, as a whole token        "PostgreSQL"
//   2. configured alias, as a whole token  "Postgres" → PostgreSQL, "JS" → JavaScript
//   3. AMBIGUOUS names (Go, R, C, Excel, Node, Spring …) need extra context:
//        - a qualifier                      "Golang", "R programming", "MS Excel"
//        - or a list position: the name stands alone between list separators
//          ("Skills: Go, C, Excel")
//        - or exact capitalisation after a tech preposition ("services in Go")
//        — never ordinary sentences ("go to", "Plan C", "Excel at teamwork", "R&D").
// A skill counts ONCE however often it appears (no reward for stuffing).
// ─────────────────────────────────────────────────────────────────────────────

/** @typedef {{ name: string, aliases?: string[], category: string, ambiguous?: boolean, qualifiers?: RegExp }} Skill */

/** @type {Skill[]} */
export const TAXONOMY = [
  // languages
  { name: 'JavaScript', aliases: ['JS', 'ES6', 'ECMAScript'], category: 'language' },
  { name: 'TypeScript', aliases: ['TS'], category: 'language' },
  { name: 'Python', category: 'language' },
  { name: 'Java', category: 'language' },
  { name: 'C', category: 'language', ambiguous: true, qualifiers: /\b(?:ansi |embedded )?c (?:programming|language)\b|\bc\/c\+\+/i },
  { name: 'C++', aliases: ['CPP'], category: 'language' },
  { name: 'C#', aliases: ['CSharp', 'C Sharp'], category: 'language' },
  { name: 'Go', aliases: ['Golang'], category: 'language', ambiguous: true, qualifiers: /\bgo ?(?:lang|language|programming)\b/i },
  { name: 'Rust', category: 'language', ambiguous: true, qualifiers: /\brust (?:programming|language)\b/i },
  { name: 'PHP', category: 'language' },
  { name: 'Ruby', category: 'language', ambiguous: true, qualifiers: /\bruby on rails\b|\bruby (?:programming|language)\b/i },
  { name: 'Kotlin', category: 'language' },
  { name: 'Swift', category: 'language', ambiguous: true, qualifiers: /\bswift ?ui\b|\bswift (?:programming|language)\b/i },
  { name: 'R', category: 'language', ambiguous: true, qualifiers: /\br (?:programming|language|studio)\b|\brstudio\b/i },
  { name: 'MATLAB', category: 'language' },
  { name: 'SQL', category: 'language' },
  { name: 'Bash', aliases: ['Shell Scripting', 'Shell'], category: 'language' },
  { name: 'HTML', aliases: ['HTML5'], category: 'language' },
  { name: 'CSS', aliases: ['CSS3'], category: 'language' },
  // frameworks / libraries
  { name: 'React', aliases: ['ReactJS', 'React.js'], category: 'framework' },
  { name: 'Next.js', aliases: ['NextJS'], category: 'framework' },
  { name: 'Node.js', aliases: ['NodeJS', 'Node'], category: 'platform' },
  { name: 'Express', aliases: ['Express.js', 'ExpressJS'], category: 'framework' },
  { name: 'NestJS', aliases: ['Nest.js'], category: 'framework' },
  { name: 'Angular', aliases: ['AngularJS'], category: 'framework' },
  { name: 'Vue.js', aliases: ['Vue', 'VueJS'], category: 'framework' },
  { name: 'Redux', category: 'framework' },
  { name: 'Spring Boot', aliases: ['SpringBoot'], category: 'framework' },
  { name: 'Spring', category: 'framework', ambiguous: true, qualifiers: /\bspring (?:framework|mvc|security|data)\b/i },
  { name: 'Hibernate', category: 'framework' },
  { name: 'Django', category: 'framework' },
  { name: 'Flask', category: 'framework' },
  { name: 'Laravel', category: 'framework' },
  { name: 'Flutter', category: 'framework' },
  { name: 'React Native', category: 'framework' },
  { name: 'jQuery', category: 'framework' },
  { name: 'Bootstrap', category: 'framework' },
  { name: 'Tailwind CSS', aliases: ['Tailwind', 'TailwindCSS'], category: 'framework' },
  { name: 'GraphQL', category: 'framework' },
  { name: 'Pandas', category: 'framework' },
  { name: 'NumPy', category: 'framework' },
  { name: 'Scikit-learn', aliases: ['sklearn', 'scikit learn'], category: 'framework' },
  { name: 'TensorFlow', category: 'framework' },
  { name: 'PyTorch', category: 'framework' },
  { name: 'JUnit', category: 'tool' },
  { name: 'Selenium', category: 'tool' },
  // data / platforms
  { name: 'PostgreSQL', aliases: ['Postgres'], category: 'database' },
  { name: 'MySQL', category: 'database' },
  { name: 'MongoDB', aliases: ['Mongo'], category: 'database' },
  { name: 'Redis', category: 'database' },
  { name: 'Oracle', aliases: ['Oracle Database', 'Oracle DB', 'Oracle SQL', 'PL/SQL'], category: 'database', ambiguous: true, qualifiers: /\boracle (?:database|db|sql|11g|12c|19c)\b/i },
  { name: 'Firebase', category: 'platform' },
  { name: 'Snowflake', category: 'database' },
  { name: 'Kafka', aliases: ['Apache Kafka'], category: 'platform' },
  { name: 'Spark', aliases: ['Apache Spark', 'PySpark'], category: 'platform' },
  { name: 'Hadoop', category: 'platform' },
  { name: 'Airflow', aliases: ['Apache Airflow'], category: 'tool' },
  { name: 'AWS', aliases: ['Amazon Web Services'], category: 'cloud' },
  { name: 'Azure', aliases: ['Microsoft Azure'], category: 'cloud' },
  { name: 'GCP', aliases: ['Google Cloud', 'Google Cloud Platform'], category: 'cloud' },
  { name: 'Docker', category: 'tool' },
  { name: 'Kubernetes', aliases: ['K8s'], category: 'tool' },
  { name: 'Terraform', category: 'tool' },
  { name: 'Ansible', category: 'tool' },
  { name: 'Jenkins', category: 'tool' },
  { name: 'CI/CD', aliases: ['CICD', 'CI CD'], category: 'practice' },
  { name: 'Linux', category: 'platform' },
  { name: 'Git', category: 'tool' }, // not GitHub/GitLab: a profile link is not evidence of the skill
  { name: 'JIRA', category: 'tool' },
  { name: 'Postman', category: 'tool' },
  { name: 'Maven', category: 'tool' },
  // business / office tools
  { name: 'Excel', aliases: ['MS Excel', 'Microsoft Excel', 'Advanced Excel'], category: 'tool', ambiguous: true, qualifiers: /\b(?:ms|microsoft|advanced) excel\b|\bexcel (?:vba|macros|formulas|sheets|dashboards|reporting)\b/i },
  { name: 'Power BI', aliases: ['PowerBI'], category: 'tool' },
  { name: 'Tableau', category: 'tool' },
  { name: 'Google Sheets', category: 'tool' },
  { name: 'MS Office', aliases: ['Microsoft Office', 'MS-Office'], category: 'tool' },
  { name: 'Tally', aliases: ['Tally ERP', 'Tally Prime', 'Tally ERP 9'], category: 'tool' },
  { name: 'SAP', category: 'tool' },
  { name: 'Salesforce', category: 'tool' },
  { name: 'HubSpot', category: 'tool' },
  { name: 'Zoho', category: 'tool' },
  { name: 'Power Automate', category: 'tool' },
  { name: 'Canva', category: 'tool' },
  { name: 'WordPress', category: 'tool' },
  { name: 'Shopify', category: 'tool' },
  { name: 'Figma', category: 'tool' },
  { name: 'Adobe XD', category: 'tool' },
  { name: 'Photoshop', aliases: ['Adobe Photoshop'], category: 'tool' },
  { name: 'Illustrator', aliases: ['Adobe Illustrator'], category: 'tool' },
  { name: 'AutoCAD', category: 'tool' },
  { name: 'SolidWorks', category: 'tool' },
  { name: 'MS Project', aliases: ['Microsoft Project'], category: 'tool' },
  { name: 'Android Studio', category: 'tool' },
  { name: 'Google Analytics', aliases: ['GA4'], category: 'tool' },
  { name: 'Google Ads', aliases: ['AdWords'], category: 'tool' },
  { name: 'Meta Ads', aliases: ['Facebook Ads'], category: 'tool' },
  { name: 'HRMS', category: 'tool' },
  { name: 'CRM', category: 'tool' },
  // concepts / practices (matched exactly or by alias)
  { name: 'REST API', aliases: ['REST APIs', 'RESTful APIs', 'RESTful', 'REST'], category: 'practice' },
  { name: 'Microservices', aliases: ['Microservice'], category: 'practice' },
  { name: 'Data Structures', aliases: ['DSA', 'Data Structures and Algorithms'], category: 'concept' },
  { name: 'Algorithms', category: 'concept' },
  { name: 'OOP', aliases: ['OOPs', 'Object Oriented Programming', 'Object-Oriented Programming'], category: 'concept' },
  { name: 'System Design', category: 'concept' },
  { name: 'Machine Learning', aliases: ['ML'], category: 'concept' },
  { name: 'Deep Learning', aliases: ['DL'], category: 'concept' },
  { name: 'NLP', aliases: ['Natural Language Processing'], category: 'concept' },
  { name: 'Statistics', category: 'concept' },
  { name: 'Unit Testing', category: 'practice' },
  { name: 'Agile', category: 'practice' },
  { name: 'Scrum', category: 'practice' },
  { name: 'SDLC', category: 'practice' },
  { name: 'STLC', category: 'practice' },
]

const BY_NAME = new Map(TAXONOMY.map((s) => [s.name.toLowerCase(), s]))

/** Taxonomy entry for a name or alias (case-insensitive), or a plain entry for unknown names. */
export function skillInfo(name) {
  const key = (name || '').toLowerCase().trim()
  if (BY_NAME.has(key)) return BY_NAME.get(key)
  for (const s of TAXONOMY) if ((s.aliases || []).some((a) => a.toLowerCase() === key)) return s
  return { name: name.trim(), aliases: [], category: 'other' }
}

/** Canonical display name: "reactjs" → "React", unknown names returned as written. */
export const canonicalSkill = (name) => skillInfo(name).name

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Token boundaries: a skill must not be part of a bigger word ("SQL" in "MySQL", "C" in "C++").
const tokenRe = (term) => new RegExp(`(^|[^\\p{L}\\p{N}+#.])${escapeRe(term)}(?=$|[^\\p{L}\\p{N}+#]|\\.(?!\\p{L}))`, 'iu')
// List position: separators (start of line, , ; | / • : ( ) on both sides, spaces allowed,
// optional trailing qualifier in brackets — "Go, C (basics), Excel".
const listRe = (term) => new RegExp(`(^|[,;|/•·:(]|\\band\\b)\\s*${escapeRe(term)}\\s*(\\([^)]{0,30}\\))?\\s*(?=$|[,;|/•·)]|\\band\\b)`, 'i')

// Prose use: exact capitalisation after a tech preposition — "services in Go",
// "experience with C or C++", "built using Excel and SQL" — but not "Excel at teamwork".
const proseRe = (term) => new RegExp(`\\b(?:in|with|using|of|and|or|on)\\s+${escapeRe(term)}(?![\\p{L}\\p{N}+#&])(?!\\s+(?:at|to|the|a|an|for|is|was)\\b)`, 'u')

// Aliases that are themselves ambiguous words get the same list-or-qualifier rule.
const AMBIGUOUS_ALIASES = new Set(['node', 'shell', 'rest', 'ml', 'dl', 'mongo', 'vue', 'spring', 'ts', 'js'])

/**
 * Find a skill in text.
 * @returns {{ found: boolean, via?: 'exact'|'alias'|'qualifier'|'list'|'context', term?: string, evidence?: string }}
 */
export function findSkill(text, name) {
  const s = skillInfo(name)
  const lines = (text || '').split('\n')
  const evidenceFor = (re) => lines.find((l) => re.test(l))?.trim()
  if (s.qualifiers) {
    const ev = evidenceFor(s.qualifiers)
    if (ev) return { found: true, via: 'qualifier', term: s.name, evidence: ev }
  }
  const terms = [{ t: s.name, via: 'exact', amb: !!s.ambiguous }, ...(s.aliases || []).map((a) => ({ t: a, via: 'alias', amb: !!s.ambiguous || AMBIGUOUS_ALIASES.has(a.toLowerCase()) }))]
  for (const { t, via, amb } of terms) {
    if (!amb) {
      const ev = evidenceFor(tokenRe(t))
      if (ev) return { found: true, via, term: t, evidence: ev }
    } else {
      const ev = evidenceFor(listRe(t))
      if (ev) return { found: true, via: 'list', term: t, evidence: ev }
      const pv = t.length >= 1 && t[0] === t[0].toUpperCase() ? evidenceFor(proseRe(t)) : null
      if (pv) return { found: true, via: 'context', term: t, evidence: pv }
    }
  }
  return { found: false }
}

/** All taxonomy skills found in a text (each once), with evidence. */
export function extractSkills(text) {
  const out = []
  for (const s of TAXONOMY) {
    const m = findSkill(text, s.name)
    if (m.found) out.push({ skill: s.name, category: s.category, via: m.via, evidence: m.evidence })
  }
  return out
}
