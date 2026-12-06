// ─────────────────────────────────────────────────────────────────────────────
// ATS analysis engine — runs fully in the browser (no server, no AI API).
// parseResume()  → splits raw text into contact info + standard sections
// analyzeResume() → ATS score (0-100) + strengths / weaknesses / tips
// ─────────────────────────────────────────────────────────────────────────────

import { findSkill } from './skills'

// Standard section names and the headings people commonly use for them.
export const SECTION_ALIASES = {
  summary: ['summary', 'professional summary', 'profile', 'career objective', 'objective', 'about me', 'about', 'career summary', 'professional profile', 'personal profile',
    'executive summary', 'profile summary', 'summary of qualifications', 'professional overview', 'career profile', 'overview', 'introduction', 'career goal', 'objective statement'],
  skills: ['skills', 'technical skills', 'key skills', 'core skills', 'core competencies', 'competencies', 'skill set', 'skillset', 'technologies', 'tools', 'tools & technologies', 'areas of expertise', 'expertise', 'it skills', 'soft skills',
    'skills summary', 'technical skills summary', 'key skills & competencies', 'technical expertise', 'tech stack', 'technical proficiency', 'skills & tools', 'core strengths', 'software skills', 'computer skills', 'skills & abilities', 'programming languages', 'technical competencies', 'professional skills', 'skills & expertise', 'key competencies'],
  experience: ['experience', 'work experience', 'professional experience', 'employment history', 'employment', 'work history', 'career history', 'internship', 'internships', 'internship experience', 'relevant experience',
    'experience & projects', 'work experience & projects', 'professional experience & projects', 'internships & training', 'internship & training', 'professional background', 'employment details', 'experience summary', 'industrial experience', 'internship details', 'work experience & internships', 'experience & internships', 'industry experience'],
  projects: ['projects', 'academic projects', 'personal projects', 'key projects', 'project', 'project experience', 'major projects', 'technical projects', 'notable projects', 'project work',
    'academic project', 'mini project', 'major project', 'capstone project', 'projects undertaken', 'project details', 'final year project', 'selected projects'],
  education: ['education', 'academic background', 'academics', 'educational qualification', 'educational qualifications', 'qualification', 'qualifications', 'academic qualifications', 'education details',
    'academic details', 'academic profile', 'educational details', 'educational background', 'academic record', 'scholastic record', 'academic credentials', 'education & qualifications'],
  certifications: ['certifications', 'certification', 'certificates', 'courses', 'licenses', 'licenses & certifications', 'training', 'trainings', 'courses & certifications',
    'certifications & trainings', 'certification & training', 'certifications & courses', 'professional certifications', 'online courses', 'trainings & certifications', 'workshops', 'certifications & workshops', 'professional development'],
  achievements: ['achievements', 'awards', 'honors', 'honours', 'accomplishments', 'awards & achievements', 'extra curricular', 'extracurricular activities', 'extra-curricular activities', 'activities', 'positions of responsibility',
    'awards & recognition', 'achievements & awards', 'honors & awards', 'recognition', 'key achievements', 'accomplishments & awards', 'co curricular activities', 'co-curricular activities'],
  languages: ['languages', 'languages known', 'language proficiency', 'languages spoken', 'linguistic proficiency'],
  interests: ['interests', 'hobbies', 'hobbies & interests', 'interests & hobbies', 'personal interests'],
  personal: ['personal details', 'personal information', 'personal info', 'declaration', 'personal data', 'personal particulars'],
  other: ['additional information', 'additional details', 'other information', 'other details', 'miscellaneous'],
}

export const SECTION_TITLES = {
  summary: 'Professional Summary',
  skills: 'Skills',
  experience: 'Work Experience',
  projects: 'Projects',
  education: 'Education',
  certifications: 'Certifications',
  achievements: 'Achievements',
  languages: 'Languages',
  interests: 'Interests',
  personal: 'Personal Details',
  other: 'Additional Information',
}

export const ACTION_VERBS = [
  'achieved', 'analyzed', 'analysed', 'architected', 'automated', 'built', 'collaborated', 'conducted', 'configured', 'coordinated', 'created',
  'delivered', 'deployed', 'designed', 'developed', 'drove', 'enhanced', 'established', 'executed', 'generated', 'grew', 'handled',
  'implemented', 'improved', 'increased', 'integrated', 'launched', 'led', 'managed', 'mentored', 'migrated', 'negotiated', 'optimized',
  'optimised', 'organized', 'organised', 'oversaw', 'planned', 'prepared', 'presented', 'produced', 'reduced', 'resolved', 'restructured',
  'reviewed', 'saved', 'scaled', 'spearheaded', 'streamlined', 'supervised', 'supported', 'tested', 'trained', 'transformed', 'won', 'wrote',
  'maintained', 'engineered', 'facilitated', 'initiated', 'monitored', 'boosted', 'cut', 'accelerated', 'secured', 'researched', 'programmed',
  'assisted', 'contributed', 'identified', 'evaluated', 'modernized', 'refactored', 'shipped', 'owned', 'pioneered', 'drafted', 'audited',
  'trained', 'taught', 'served', 'processed', 'resolved', 'recruited', 'sold', 'closed', 'expanded', 'formulated', 'devised', 'consolidated',
  'applied', 'performed', 'ensured', 'utilized', 'utilised', 'used', 'provided', 'participated', 'completed', 'defined', 'upgraded',
  'communicated', 'directed', 'converted', 'documented', 'debugged', 'fixed', 'partnered', 'leveraged', 'coded', 'simulated', 'modeled',
  'modelled', 'forecasted', 'earned', 'ranked', 'scored', 'published', 'hosted', 'volunteered', 'coached', 'guided', 'operated', 'installed',
  'troubleshot', 'attained', 'collected', 'compiled', 'calculated', 'measured', 'structured', 'simplified', 'standardized', 'validated',
  'verified', 'customized', 'deployed', 'maintained', 'authored', 'curated', 'enabled', 'facilitated', 'influenced', 'instructed',
  'interviewed', 'onboarded', 'orchestrated', 'outperformed', 'persuaded', 'prioritized', 'promoted', 'proposed', 'rebuilt', 'redesigned',
  'revamped', 'scheduled', 'solved', 'surpassed', 'tracked', 'translated', 'updated', 'achieved', 'created', 'handled', 'organised',
  // irregular / base forms
  'build', 'lead', 'leading', 'write', 'drive', 'grow', 'win', 'sell', 'teach', 'oversee', 'run', 'ran', 'made', 'set', 'began', 'begin',
]

// Every way an action verb can start a bullet: "Developed", "Develop", "Develops", "Developing".
const VERB_FORMS = new Set()
for (const v of ACTION_VERBS) {
  VERB_FORMS.add(v)
  if (v.endsWith('ed')) { VERB_FORMS.add(v.slice(0, -2)); VERB_FORMS.add(v.slice(0, -1)) } // developed → develop, created → create
  if (/[aeiou]([^aeiouwxy])\1ed$/.test(v)) VERB_FORMS.add(v.slice(0, -3)) // planned → plan
  if (v.endsWith('ied')) VERB_FORMS.add(v.slice(0, -3) + 'y') // applied → apply
}
function isActionVerb(w) {
  if (!w || w.length < 2) return false
  const forms = [w]
  if (w.endsWith('ing')) forms.push(w.slice(0, -3), w.slice(0, -3) + 'e', w.slice(0, -4)) // managing → manag(e), planning → plan
  if (w.endsWith('ies')) forms.push(w.slice(0, -3) + 'y')
  else if (w.endsWith('es')) forms.push(w.slice(0, -2), w.slice(0, -1))
  else if (w.endsWith('s')) forms.push(w.slice(0, -1))
  return forms.some((f) => VERB_FORMS.has(f))
}

// Role → keywords recruiters' ATS filters usually look for.
const ROLE_KEYWORDS = [
  { match: ['frontend', 'front end', 'front-end', 'react', 'reactjs', 'javascript', 'ui developer'], kw: ['JavaScript', 'TypeScript', 'React', 'HTML', 'CSS', 'Redux', 'Next.js', 'REST API', 'Responsive Design', 'Git', 'Testing', 'Performance'] },
  { match: ['backend', 'back end', 'back-end', 'node', 'api developer'], kw: ['Node.js', 'REST API', 'SQL', 'MongoDB', 'Microservices', 'Docker', 'AWS', 'Authentication', 'Git', 'Testing', 'Caching', 'Scalability'] },
  { match: ['full stack', 'fullstack', 'full-stack', 'mern', 'web developer'], kw: ['JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'SQL', 'REST API', 'Git', 'HTML', 'CSS', 'Docker', 'AWS'] },
  { match: ['java'], kw: ['Java', 'Spring Boot', 'Hibernate', 'Microservices', 'REST API', 'SQL', 'JUnit', 'Maven', 'Git', 'OOP', 'Data Structures', 'Multithreading'] },
  { match: ['python', 'django', 'flask'], kw: ['Python', 'Django', 'Flask', 'REST API', 'SQL', 'Pandas', 'Git', 'OOP', 'Unit Testing', 'Linux', 'Docker', 'AWS'] },
  { match: ['data analyst', 'business analyst', 'analyst', 'mis'], kw: ['SQL', 'Excel', 'Power BI', 'Tableau', 'Python', 'Data Visualization', 'Dashboards', 'Statistics', 'Data Cleaning', 'Reporting', 'Pivot Tables', 'Stakeholder Management'] },
  { match: ['data scien*', 'machine learning', 'ml engineer', 'ai engineer', 'deep learning'], kw: ['Python', 'Machine Learning', 'Deep Learning', 'Pandas', 'NumPy', 'Scikit-learn', 'TensorFlow', 'PyTorch', 'SQL', 'Statistics', 'NLP', 'Model Deployment'] },
  { match: ['devops', 'cloud', 'sre', 'site reliability'], kw: ['AWS', 'Azure', 'Docker', 'Kubernetes', 'CI/CD', 'Jenkins', 'Terraform', 'Linux', 'Monitoring', 'Git', 'Ansible', 'Shell Scripting'] },
  { match: ['android', 'ios', 'mobile', 'flutter', 'react native'], kw: ['Kotlin', 'Swift', 'Flutter', 'React Native', 'Android Studio', 'REST API', 'Firebase', 'Git', 'UI/UX', 'App Store', 'Play Store', 'Testing'] },
  { match: ['test*', 'qa', 'quality'], kw: ['Manual Testing', 'Automation Testing', 'Selenium', 'Test Cases', 'JIRA', 'API Testing', 'Postman', 'Regression Testing', 'SDLC', 'STLC', 'Bug Tracking', 'Agile'] },
  { match: ['software', 'developer', 'engineer', 'programmer', 'sde'], kw: ['Data Structures', 'Algorithms', 'OOP', 'Git', 'SQL', 'REST API', 'Problem Solving', 'Agile', 'Unit Testing', 'Debugging', 'System Design', 'Cloud'] },
  { match: ['ui/ux', 'ux', 'product designer', 'graphic', 'designer'], kw: ['Figma', 'Adobe XD', 'Wireframing', 'Prototyping', 'User Research', 'Usability Testing', 'Design Systems', 'Photoshop', 'Illustrator', 'Typography', 'Interaction Design', 'Accessibility'] },
  { match: ['digital marketing', 'marketing', 'seo', 'social media', 'content'], kw: ['SEO', 'SEM', 'Google Ads', 'Google Analytics', 'Social Media Marketing', 'Content Strategy', 'Email Marketing', 'Campaign Management', 'Lead Generation', 'Meta Ads', 'Copywriting', 'ROI'] },
  { match: ['sales', 'business development', 'bde', 'account manager'], kw: ['Lead Generation', 'CRM', 'Negotiation', 'Client Relationship', 'Sales Targets', 'B2B', 'Cold Calling', 'Pipeline Management', 'Revenue Growth', 'Communication', 'Market Research', 'Closing'] },
  { match: ['hr', 'human resource*', 'recruit*', 'talent'], kw: ['Recruitment', 'Talent Acquisition', 'Onboarding', 'Employee Engagement', 'Payroll', 'HRMS', 'Performance Management', 'Sourcing', 'Interviewing', 'Labour Laws', 'Compliance', 'Stakeholder Management'] },
  { match: ['account*', 'financ*', 'ca', 'chartered', 'audit*', 'tax*'], kw: ['Tally', 'GST', 'Accounts Payable', 'Accounts Receivable', 'Financial Reporting', 'Reconciliation', 'Excel', 'TDS', 'Budgeting', 'Auditing', 'Taxation', 'MIS Reporting'] },
  { match: ['customer support', 'customer service', 'bpo', 'call center', 'call centre', 'voice process'], kw: ['Customer Service', 'Communication', 'CRM', 'Ticketing', 'Problem Solving', 'Escalation Handling', 'Customer Satisfaction', 'Email Support', 'Chat Support', 'SLA', 'Typing Speed', 'Active Listening'] },
  { match: ['project manager', 'product manager', 'scrum', 'program manager'], kw: ['Agile', 'Scrum', 'JIRA', 'Stakeholder Management', 'Roadmap', 'Risk Management', 'Budgeting', 'Cross-functional', 'KPIs', 'Sprint Planning', 'Requirements Gathering', 'Delivery'] },
  { match: ['mechanical', 'civil', 'electrical', 'production', 'manufacturing'], kw: ['AutoCAD', 'SolidWorks', 'Quality Control', 'Project Planning', 'Safety Standards', 'Maintenance', 'Lean Manufacturing', 'Six Sigma', 'MS Project', 'Technical Drawings', 'Inspection', 'Root Cause Analysis'] },
  { match: ['teacher', 'faculty', 'lecturer', 'tutor', 'professor'], kw: ['Lesson Planning', 'Curriculum Development', 'Classroom Management', 'Student Assessment', 'Communication', 'E-learning', 'Mentoring', 'Subject Expertise', 'Parent Communication', 'Activity Planning', 'Evaluation', 'Teaching Aids'] },
]

const GENERAL_KEYWORDS = ['Communication', 'Teamwork', 'Problem Solving', 'Leadership', 'Time Management', 'MS Office', 'Analytical Skills', 'Collaboration']

// A big pool of known skills — used to find skills mentioned anywhere in the resume.
export const KNOWN_SKILLS = Array.from(new Set([
  ...ROLE_KEYWORDS.flatMap((r) => r.kw),
  ...GENERAL_KEYWORDS,
  'C', 'C++', 'C#', 'Go', 'Rust', 'PHP', 'Ruby', 'Laravel', 'Angular', 'Vue.js', 'Tailwind CSS', 'Bootstrap', 'jQuery', 'GraphQL',
  'PostgreSQL', 'MySQL', 'Oracle', 'Redis', 'Firebase', 'GCP', 'Linux', 'Bash', 'Power Automate', 'SAP', 'Salesforce', 'Excel',
  'Google Sheets', 'Canva', 'WordPress', 'Shopify', 'HubSpot', 'Zoho', 'Kafka', 'Spark', 'Hadoop', 'Airflow', 'Snowflake', 'MATLAB', 'R',
]))

// ── helpers ──────────────────────────────────────────────────────────────────

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/
const PHONE_RE = /(\+?\d{1,3}[\s-]?)?(\(?\d{3,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4,5}/
const LINKEDIN_RE = /(https?:\/\/)?(www\.)?linkedin\.com\/[^\s,|]+/i
const GITHUB_RE = /(https?:\/\/)?(www\.)?github\.com\/[^\s,|]+/i
const URL_RE = /(https?:\/\/[^\s,|]+|www\.[^\s,|]+)/i
const BULLET_RE = /^\s*([•●▪■◆◇○◦►▶➢➤✓✔✦\-–—*·o]|\d+[.)])\s+/

/**
 * Is this skill/keyword in the text? Uses the skill taxonomy: aliases count
 * (JS → JavaScript), and ambiguous names (Go, R, C, Excel …) only count in a
 * list or with a qualifier — not inside ordinary sentences.
 */
export function hasKeyword(text, kw) {
  return findSkill(text, kw).found
}

function firstWord(line) {
  return (line.replace(BULLET_RE, '').split(/\s+/)[0] || '').toLowerCase().replace(/[^a-z]/g, '')
}

export function startsWithActionVerb(line) {
  return isActionVerb(firstWord(line))
}

// A line that ends like a finished entry: "... 2024", "... 92%", "CGPA 8.4/10", "(Present)".
const ENTRY_END_RE = /(\b(19|20)\d{2}|%|\/\s?10|\/\s?4|present|current)\)?\.?$/i

const DATE_RANGE_RE = /((19|20)\d{2}|present|current)\s*[-–—to]+\s*((19|20)\d{2}|present|current|now)/i

// A line that reads like an achievement / responsibility point (even when the
// PDF drew its bullet as a shape that text extraction can't see).
export function isBulletLike(line) {
  if (BULLET_RE.test(line)) return true
  if (DATE_RANGE_RE.test(line) || line.includes('|')) return false
  return startsWithActionVerb(line) || line.split(/\s+/).length > 12
}

// PDF text comes out as visual lines — re-join lines that were wrapped.
export function joinWrapped(lines) {
  const out = []
  for (const raw of lines) {
    const l = (raw || '').trim()
    if (!l) { out.push(''); continue }
    const prev = out[out.length - 1]
    const isBullet = BULLET_RE.test(l)
    const continues =
      prev &&
      !isBullet &&
      !/[.:;!?]$/.test(prev) &&
      !detectHeading(l) &&
      (/^[a-z(,&\-]/.test(l) || /[,&/\-]$/.test(prev) || (prev.length >= 75 && !startsWithActionVerb(l) && !DATE_RANGE_RE.test(l) && !/^[A-Za-z &/]{2,30}:/.test(l) && !ENTRY_END_RE.test(prev) && !(/\b(19|20)\d{2}\b/.test(l) && l.length < 75)))
    if (continues) out[out.length - 1] = prev + ' ' + l
    else out.push(l)
  }
  return out
}

function normalizeHeading(line) {
  return line
    .toLowerCase()
    .replace(/[:\-–—_|•●▪■#*]+/g, ' ')
    .replace(/\band\b/g, '&')
    .replace(/[^a-z&/ ]/g, '')
    .replace(/\s*&\s*/g, ' & ')
    .replace(/\s+/g, ' ')
    .trim()
}

// "internships & trainings" and "internship & training" compare equal.
const singular = (h) => h.split(' ').map((w) => (w.length >= 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)).join(' ')

const HEADING_LOOKUP = new Map()
for (const [key, aliases] of Object.entries(SECTION_ALIASES)) {
  for (const a of aliases) {
    const n = singular(normalizeHeading(a))
    if (!HEADING_LOOKUP.has(n)) HEADING_LOOKUP.set(n, key)
  }
}

// Is this line a section heading? Returns the standard key or null.
// Only whole-line matches against the known heading list count, so ordinary
// sentences are never treated as headings.
export function detectHeading(line) {
  const raw = line.trim()
  if (!raw || raw.length > 45) return null
  if (BULLET_RE.test(raw) && !/^[A-Z\s&]+$/.test(raw.replace(BULLET_RE, ''))) return null
  const h = normalizeHeading(raw)
  if (!h || h.split(' ').length > 6) return null
  return HEADING_LOOKUP.get(singular(h)) || null
}

// Words that appear in almost every job title: they only decide the role
// when nothing more specific matches ("Sales Engineer" is a sales role).
const GENERIC_ROLE_WORDS = new Set(['software', 'developer', 'engineer', 'programmer', 'designer', 'analyst'])

/**
 * How specifically `pattern` matches the job title (0 = no match). Patterns
 * match whole words — "java" does not match "JavaScript", "ux" does not match
 * "Linux" — and a trailing "*" allows a word prefix ("recruit*" → recruiter).
 */
function roleMatchScore(role, pattern) {
  const prefix = pattern.endsWith('*')
  const word = prefix ? pattern.slice(0, -1) : pattern
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(^|[^a-z0-9])${esc}${prefix ? '' : '(?![a-z0-9])'}`)
  if (!re.test(role)) return 0
  return GENERIC_ROLE_WORDS.has(word) ? word.length * 0.3 : word.length
}

/** Keywords for the role the candidate typed: the most specific matching role wins. */
export function getRoleKeywords(jobRole) {
  const role = (jobRole || '').toLowerCase().trim()
  if (!role) return null
  let best = null
  let bestScore = 0
  for (const r of ROLE_KEYWORDS) {
    const score = Math.max(...r.match.map((m) => roleMatchScore(role, m)))
    if (score > bestScore) { best = r; bestScore = score }
  }
  return best ? best.kw : null
}

// ── parsing ──────────────────────────────────────────────────────────────────

export function parseResume(rawText) {
  const lines = rawText
    .split('\n')
    .map((l) => l.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim())

  const sections = [] // { key, title, lines: [] }
  const header = []
  let current = null

  for (const line of lines) {
    const key = detectHeading(line)
    if (key) {
      current = sections.find((s) => s.key === key)
      if (!current) {
        current = { key, title: SECTION_TITLES[key], lines: [] }
        sections.push(current)
      }
      continue
    }
    if (!current) header.push(line)
    else current.lines.push(line)
  }

  const all = rawText
  const email = (all.match(EMAIL_RE) || [])[0] || ''
  const linkedin = (all.match(LINKEDIN_RE) || [])[0] || ''
  const github = (all.match(GITHUB_RE) || [])[0] || ''
  // Phone: the top of the resume first; then a labelled line anywhere
  // ("Mobile: …"); then the last lines (contact details in a page footer).
  const phoneIn = (l) => {
    const m = l.replace(EMAIL_RE, '').replace(URL_RE, '').replace(DATE_RANGE_RE, '').match(PHONE_RE)
    const digits = m ? m[0].replace(/\D/g, '').length : 0
    return digits >= 10 && digits <= 13 ? m[0].trim() : ''
  }
  const PHONE_LABEL_RE = /\b(phone|mobile|mob|cell|tel|telephone|contact( no\.?| number)?|whatsapp)\b\.?\s*[:\-–]?/i
  const phoneLines = [
    ...header.concat(lines.slice(0, 15)),
    ...lines.filter((l) => PHONE_LABEL_RE.test(l)),
    ...lines.filter(Boolean).slice(-6),
  ]
  let phone = ''
  for (const l of phoneLines) if ((phone = phoneIn(l))) break

  // Name = first meaningful header line that is not contact info.
  const name =
    header.find((l) => l && !EMAIL_RE.test(l) && !PHONE_RE.test(l) && !URL_RE.test(l) && l.split(' ').length <= 6 && /[A-Za-z]/.test(l)) ||
    lines.find((l) => l && /[A-Za-z]/.test(l)) ||
    ''

  // Header lines that are not the name / contact details (e.g. a title or tagline).
  const isContactLine = (l) => EMAIL_RE.test(l) || URL_RE.test(l) || LINKEDIN_RE.test(l) || (PHONE_RE.test(l) && l.replace(/\D/g, '').length >= 10)
  // All other text above the first heading (e.g. an objective paragraph without a heading).
  let headerText = header.filter((l) => l && l !== name && !isContactLine(l))

  // A paragraph above the first heading (prose: a long line, or a sentence) is the
  // candidate's summary/objective even without a heading. It is recorded as an
  // INFERRED summary so scoring can explain that it has no heading.
  const isProse = (l) => l.split(/\s+/).length >= 9 || /[.!?]$/.test(l)
  const firstProse = headerText.findIndex(isProse)
  if (firstProse >= 0 && !sections.some((s) => s.key === 'summary')) {
    const intro = headerText.slice(firstProse)
    sections.unshift({ key: 'summary', title: SECTION_TITLES.summary, lines: intro, inferred: true })
    headerText = headerText.slice(0, firstProse)
  }
  const headerExtra = headerText.filter((l) => l.length <= 80)

  // Location etc. written on the contact line ("Hyderabad, India • a@b.com • +91 ...")
  let location = ''
  for (const l of header.filter(isContactLine)) {
    for (const part of l.split(/\s*[|•·●▪]\s*|\s{2,}/)) {
      const p = part.trim()
      if (p && !EMAIL_RE.test(p) && !URL_RE.test(p) && !LINKEDIN_RE.test(p) && !GITHUB_RE.test(p) && !(PHONE_RE.test(p) && p.replace(/\D/g, '').length >= 10) && /[A-Za-z]{3,}/.test(p) && p.length <= 60) {
        location = p.replace(/^[^A-Za-z]+/, '')
        break
      }
    }
    if (location) break
  }

  const otherLinks = []
  for (const l of header) {
    const m = l.match(URL_RE)
    if (m && !LINKEDIN_RE.test(m[0]) && !GITHUB_RE.test(m[0])) otherLinks.push(m[0])
  }

  return {
    name: name.trim(),
    contact: { email, phone, linkedin, github, website: otherLinks[0] || '', location },
    headerExtra,
    headerText,
    sections,
    lines: lines.filter(Boolean),
  }
}

// ── scoring ──────────────────────────────────────────────────────────────────
//
// ATS COMPATIBILITY SCORE (0–100). It measures whether an ATS can read and
// organise the resume, and how clearly it presents the candidate's own facts.
// It does NOT measure fit for a particular job (that is the separate Job Match
// score, lib/jobMatch.js, shown only when a job description is given) and it
// does not predict hiring outcomes.
//
// Weights are this product's documented judgement (see SCORING_COMPONENTS),
// not an industry standard. Same text → same score (deterministic).
// Personal details (date of birth, gender, marital status, religion, caste,
// photo, nationality …) are excluded from every calculation.

export const SCORING_VERSION = '2.0.0'

export const SCORING_COMPONENTS = {
  contact: { label: 'Contact info', max: 10, definition: 'Can an ATS find how to reach you?', calculation: 'Email 4 + phone 4 + LinkedIn or GitHub link 2.' },
  sections: { label: 'Section headings', max: 25, definition: 'Are the main sections under headings an ATS recognises?', calculation: 'Summary 5 (3 if it has no heading) + Experience/Projects 7 + Education 6 + Skills 7.' },
  length: { label: 'Length', max: 10, definition: 'Is there enough detail without being too long?', calculation: '300–900 words 10; 250–299 8; 180–249 or 901–1300 6; otherwise 2. Personal details and bullet symbols are not counted.' },
  bullets: { label: 'Bullet points', max: 10, definition: 'Is work described in scannable points rather than paragraphs?', calculation: '6+ points 10; 2–5 points 5; fewer 0.' },
  action_verbs: { label: 'Action verbs', max: 15, definition: 'Do work points start with a verb describing what you did?', calculation: '15 × (share of work points starting with an action verb ÷ 60%), capped at 15.' },
  metrics: { label: 'Measurable results', max: 15, definition: 'Do work points show results with numbers?', calculation: '5+ result lines 15; 2–4 lines 8; fewer 0. Only experience, project, achievement and summary lines count; years, dates, phone numbers, grades and percentages in education do not.' },
  keywords: { label: 'Recognised skills', max: 15, definition: 'Can an ATS recognise your skills as known skills?', calculation: '1.5 points per distinct recognised skill, up to 15 (10 skills). Each skill counts once; repeating it adds nothing.' },
}

// Personal characteristics never used for scoring.
const PERSONAL_LINE_RE = /^\s*(date of birth|d\.?o\.?b\.?|age|gender|sex|marital status|religion|caste|category|nationality|father'?s name|mother'?s name|husband'?s name|spouse|blood group|passport( no\.?| number)?|height|weight)\s*[:\-–]/i

const DATE_NOISE_RE = new RegExp([
  String.raw`\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*'?\d{2,4}\b`,
  String.raw`\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b`,
  String.raw`\b\d{1,2}[/.-](?:19|20)\d{2}\b`,
  String.raw`\b(?:19|20)\d{2}\b`,
].join('|'), 'gi')
const PHONE_NOISE_RE = /\+?\d[\d\s-]{8,}\d/g
const GRADE_NOISE_RE = /\b\d+(\.\d+)?\s*(cgpa|gpa|sgpa|cpi)\b|\b(cgpa|gpa|sgpa|cpi)\s*[:\-]?\s*\d+(\.\d+)?(\s*\/\s*\d+)?|\b\d+(\.\d+)?\s*\/\s*(10|4)\b/gi
const RESULT_UNIT_RE = /\d[\d,.]*\s?(%|percent\b|x\b|\+|k\b|lakhs?\b|crores?\b|cr\b|million\b|mn\b|billion\b|bn\b)|[₹$€£]\s?\d|\b(rs\.?|inr|usd)\s?\d/i
const RESULT_COUNT_RE = /\b\d[\d,.]*\+?\s+(?:[\p{L}-]+\s+){0,2}(users|customers|clients|students|people|members|engineers|developers|employees|staff|calls|tickets|queries|orders|transactions|records|projects|hours|hrs|days|weeks|months|minutes|mins|seconds|ms|servers|services|accounts|stores|branches|leads|deals|reports|dashboards|articles|applications|candidates|hires|vendors|sites|countries|cities|teams|features|bugs|issues|courses|batches|sessions|campaigns|downloads|visitors|followers|subscribers|products|modules|apis|requests|units|shipments|cases|patients|schools|classes|workshops|events)\b/iu
const RESULT_VERB_RE = /\b(increas|reduc|improv|grew|grow|cut|sav|boost|rais|achiev|generat|exceed|surpass|decreas|lower|shorten|accelerat|doubl|tripl|won|rank|top)\w*\b[^.]*\b\d{2,}\b/i

// Lines about a qualification: their percentages are grades, not results.
const EDUCATION_LINE_RE = /\b(b\.?\s?tech|m\.?\s?tech|b\.?\s?e\.?|b\.?\s?com|m\.?\s?com|b\.?\s?sc|m\.?\s?sc|b\.?\s?a\.?|m\.?\s?a\.?|bca|mca|mba|bba|ph\.?\s?d|diploma|ssc|hsc|cbse|icse|intermediate|10th|12th|class (?:x|xii)|university|college|institute|marks|aggregate|cgpa|gpa)\b/i
const BIG_NUMBER_RE = /\b\d{1,3}(?:,\d{2,3})+\b|\b\d{3,}\b/
// "Secured 2nd rank", "Top 10 finalist", "1st prize"
const RANK_RE = /\b\d+(?:st|nd|rd|th)\s+(?:rank|place|prize|position|runner)|\b(?:rank(?:ed)?|top)\s+\d+\b/i
// "with 8 tables", "across 3 branches" — a count of things (plural noun right after the number)
const PLURAL_COUNT_RE = /\b\d[\d,.]*\+?\s+(?:[\p{L}-]+\s+)?\p{L}{3,}s\b/iu
// "within the 24 hour SLA", "in 2 weeks"
const TIME_RE = /\b\d+(?:\.\d+)?[\s-]?(?:hour|hr|day|week|minute|min|second|sec)s?\b/i
// "4 years of experience" describes the person, not a result.
const YEARS_OF_EXPERIENCE_RE = /\b\d+\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:experience|exp)\b/gi

/** Does this work line state a measurable result (not just a date, phone or grade)? */
export function isResultLine(line) {
  let t = line.replace(EMAIL_RE, ' ').replace(URL_RE, ' ').replace(PHONE_NOISE_RE, ' ').replace(GRADE_NOISE_RE, ' ').replace(DATE_NOISE_RE, ' ')
  if (EDUCATION_LINE_RE.test(t) && !RESULT_VERB_RE.test(t)) t = t.replace(/\d+(\.\d+)?\s?%/g, ' ')
  t = t.replace(YEARS_OF_EXPERIENCE_RE, ' ')
  return RESULT_UNIT_RE.test(t) || RESULT_COUNT_RE.test(t) || RESULT_VERB_RE.test(t) || BIG_NUMBER_RE.test(t) || RANK_RE.test(t) || PLURAL_COUNT_RE.test(t) || TIME_RE.test(t)
}

const countWords = (text) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

export function analyzeResume(rawText, jobRole = '') {
  const parsed = parseResume(rawText)
  // Personal details are removed before any scoring calculation.
  const scored = parsed.sections.filter((s) => s.key !== 'personal')
  const scoredLines = (s) => s.lines.filter((l) => !PERSONAL_LINE_RE.test(l))
  const text = [parsed.name, ...parsed.headerText, ...scored.flatMap(scoredLines)].join('\n')
  const personalLines = new Set(parsed.sections.filter((s) => s.key === 'personal').flatMap((s) => s.lines))
  const wordCount = countWords(parsed.lines.filter((l) => !personalLines.has(l) && !PERSONAL_LINE_RE.test(l)).join(' '))
  const sectionOf = (k) => scored.find((s) => s.key === k && s.lines.some(Boolean))
  const has = (k) => !!sectionOf(k)

  const strengths = []
  const weaknesses = []
  const recs = []
  const components = {}
  const component = (key, points, { evidence = [], confidence = 'high', explanation }) => {
    components[key] = { key, ...SCORING_COMPONENTS[key], points, evidence: evidence.filter(Boolean).slice(0, 5), confidence, explanation }
  }

  // 1. Contact information — 10 pts
  let contact = 0
  if (parsed.contact.email) contact += 4
  else { weaknesses.push('No email address found'); recs.push({ title: 'Add your email address', action: 'Put a professional email (firstname.lastname@gmail.com) at the top of the resume.' }) }
  if (parsed.contact.phone) contact += 4
  else { weaknesses.push('No phone number found'); recs.push({ title: 'Add a phone number', action: 'Include a 10-digit mobile number with country code, e.g. +91 98765 43210.' }) }
  if (parsed.contact.linkedin || parsed.contact.github) contact += 2
  else recs.push({ title: 'Add your LinkedIn profile', action: 'Recruiters check LinkedIn — add your linkedin.com/in/your-name link next to your contact details.' })
  if (contact >= 8) strengths.push('Contact details are easy to find')
  component('contact', contact, {
    evidence: [parsed.contact.email, parsed.contact.phone, parsed.contact.linkedin || parsed.contact.github],
    explanation: contact === 10 ? 'Email, phone and a profile link were found.' : `Found: ${[parsed.contact.email && 'email', parsed.contact.phone && 'phone', (parsed.contact.linkedin || parsed.contact.github) && 'profile link'].filter(Boolean).join(', ') || 'nothing'}. Not found: ${[!parsed.contact.email && 'email', !parsed.contact.phone && 'phone', !(parsed.contact.linkedin || parsed.contact.github) && 'profile link'].filter(Boolean).join(', ')}.`,
  })

  // 2. Standard sections — 25 pts
  let sec = 0
  const summarySec = sectionOf('summary')
  if (summarySec && !summarySec.inferred) sec += 5
  else if (summarySec) { sec += 3; recs.push({ title: 'Put a "Summary" heading above your objective', action: 'Your opening paragraph has no heading, so some ATS will not recognise it as your summary. Add the heading "Professional Summary" above it.' }) }
  else recs.push({ title: 'Add a Professional Summary', action: 'Write 2–3 lines at the top describing your role, key skills and what you bring.' })
  const hasExp = has('experience') || has('projects')
  if (hasExp) sec += 7
  else { weaknesses.push('No clear Experience or Projects section'); recs.push({ title: 'Add an Experience or Projects section', action: 'Use the heading "Work Experience" (or "Projects" if you are a fresher) so the ATS can read your work history.' }) }
  if (has('education')) sec += 6
  else { weaknesses.push('No Education section detected'); recs.push({ title: 'Add an Education section', action: 'List your degree, college, year and CGPA/percentage under the heading "Education".' }) }
  if (has('skills')) sec += 7
  else { weaknesses.push('No dedicated Skills section'); recs.push({ title: 'Add a Skills section', action: 'ATS systems look for a "Skills" heading — list your tools and technologies there, separated by commas.' }) }
  if (sec >= 20) strengths.push('Uses standard section headings ATS systems recognise')
  const found = scored.map((s) => (s.inferred ? `${s.title} (no heading)` : s.title))
  component('sections', sec, {
    evidence: found,
    confidence: summarySec?.inferred ? 'medium' : 'high',
    explanation: `Recognised sections: ${found.join(', ') || 'none'}.`,
  })

  // 3. Length — 10 pts (bullet symbols and personal details not counted)
  let len = 2
  if (wordCount >= 300 && wordCount <= 900) { len = 10; strengths.push(`Good length (${wordCount} words)`) }
  else if (wordCount >= 250 && wordCount < 300) { len = 8; recs.push({ title: 'Add a little more detail', action: 'You are close — aim for 300–800 words by adding one or two results-focused points.' }) }
  else if (wordCount >= 180 && wordCount < 250) { len = 6; weaknesses.push(`Resume is a bit short (${wordCount} words)`); recs.push({ title: 'Add more detail', action: 'Aim for 350–800 words: describe what you did, the tools you used and the results.' }) }
  else if (wordCount > 900 && wordCount <= 1300) { len = 6; weaknesses.push(`Resume is long (${wordCount} words)`); recs.push({ title: 'Trim it down', action: 'Keep it to 1–2 pages. Remove old or less relevant points.' }) }
  else if (wordCount < 180) { weaknesses.push(`Resume is too short (${wordCount} words)`); recs.push({ title: 'Expand your resume', action: 'Add projects, internships, skills and achievements — aim for at least 300 words.' }) }
  else { weaknesses.push(`Resume is too long (${wordCount} words)`); recs.push({ title: 'Cut it to 2 pages', action: 'Long resumes get skimmed. Keep only the most relevant 2 pages.' }) }
  component('length', len, { evidence: [`${wordCount} words`], explanation: `${wordCount} words counted.` })

  // 4. Bullet points — 10 pts
  const bodyLines = scored.flatMap((s) => joinWrapped(scoredLines(s))).filter(Boolean)
  const workSecs = scored.filter((s) => ['experience', 'projects', 'achievements'].includes(s.key))
  const workLines = workSecs.flatMap((s) => joinWrapped(s.lines)).filter(Boolean)
  const bulletLines = bodyLines.filter((l) => BULLET_RE.test(l)).concat(workLines.filter((l) => !BULLET_RE.test(l) && isBulletLike(l)))
  let bul = 0
  if (bulletLines.length >= 6) { bul = 10; strengths.push('Uses bullet points for readability') }
  else if (bulletLines.length >= 2) { bul = 5; recs.push({ title: 'Use more bullet points', action: 'Break paragraphs into short bullets (1–2 lines each) under every job or project.' }) }
  else { weaknesses.push('Few or no bullet points — content is in paragraphs'); recs.push({ title: 'Switch to bullet points', action: 'ATS and recruiters scan bullets much faster than paragraphs.' }) }
  component('bullets', bul, {
    evidence: bulletLines.slice(0, 3).map((l) => l.replace(BULLET_RE, '')),
    confidence: bodyLines.some((l) => BULLET_RE.test(l)) ? 'high' : 'medium',
    explanation: `${bulletLines.length} point(s) found.`,
  })

  // 5. Action verbs — 15 pts
  const workPoints = workLines.filter((l) => BULLET_RE.test(l) || isBulletLike(l))
  const candidates = workPoints.length >= 3 ? workPoints : bulletLines.length >= 3 ? bulletLines : bodyLines.filter((l) => l.split(' ').length >= 5)
  const startsWithVerb = candidates.filter(startsWithActionVerb)
  const verbRatio = candidates.length ? startsWithVerb.length / candidates.length : 0
  const verbs = Math.round(Math.min(1, verbRatio / 0.6) * 15)
  if (verbRatio >= 0.5) strengths.push('Bullet points start with strong action verbs')
  else { weaknesses.push('Weak or passive phrasing ("responsible for", "worked on")'); recs.push({ title: 'Start bullets with action verbs', action: 'Begin each point with words like Developed, Led, Improved, Reduced, Built, Managed.' }) }
  component('action_verbs', verbs, {
    evidence: startsWithVerb.slice(0, 3).map((l) => l.replace(BULLET_RE, '')),
    confidence: candidates.length >= 3 ? 'medium' : 'low',
    explanation: candidates.length ? `${startsWithVerb.length} of ${candidates.length} work point(s) start with an action verb.` : 'No work points found to check.',
  })

  // 6. Measurable results — 15 pts. Only work/summary lines, and only real results:
  //    years, dates, phone numbers, grades and education percentages never count.
  const resultSecs = scored.filter((s) => ['experience', 'projects', 'achievements', 'summary'].includes(s.key))
  const metricLines = resultSecs.flatMap((s) => joinWrapped(s.lines)).filter(Boolean).filter(isResultLine)
  let met = 0
  if (metricLines.length >= 5) { met = 15; strengths.push('Shows measurable results with numbers') }
  else if (metricLines.length >= 2) { met = 8; recs.push({ title: 'Add more numbers', action: 'Quantify impact: "Reduced load time by 40%", "Handled 50+ customer queries daily".' }) }
  else { weaknesses.push('No measurable achievements (numbers, %, ₹)'); recs.push({ title: 'Quantify your achievements', action: 'Add numbers to at least 5 bullets — team size, % improvement, revenue, users, time saved.' }) }
  component('metrics', met, {
    evidence: metricLines.slice(0, 5).map((l) => l.replace(BULLET_RE, '')),
    confidence: 'medium',
    explanation: `${metricLines.length} line(s) with a measurable result found in experience, projects, achievements or summary.`,
  })

  // 7. Recognised skills — 15 pts. Independent of the target role (job fit is the
  //    separate Job Match score). Each skill counts once — no reward for repetition.
  const recognised = KNOWN_SKILLS.filter((k) => hasKeyword(text, k))
  const kwScore = Math.min(15, Math.round(recognised.length * 1.5))
  if (recognised.length >= 8) strengths.push(`Mentions ${recognised.length} recognised skills and tools`)
  else weaknesses.push('Few recognised skills/keywords')
  component('keywords', kwScore, {
    evidence: recognised.slice(0, 10),
    confidence: 'medium',
    explanation: `${recognised.length} distinct recognised skill(s).`,
  })

  // Target role: suggestions only (never part of the score).
  const roleKw = getRoleKeywords(jobRole)
  const missing = roleKw ? roleKw.filter((k) => !hasKeyword(text, k)) : GENERAL_KEYWORDS.filter((k) => !hasKeyword(text, k)).slice(0, 6)
  if (missing.length) recs.push({ title: roleKw ? `Keywords often listed for "${jobRole}"` : 'Common keywords', action: `Only if they're true for you, mention: ${missing.slice(0, 6).join(', ')}.` })

  let score = contact + sec + len + bul + verbs + met + kwScore

  // Penalties — formatting that breaks ATS parsing
  const penalties = []
  // Icons / decorative symbols. A symbol used as the bullet at the start of a
  // line is a bullet point (already rewarded above), not decoration.
  const fancy = parsed.lines.reduce((n, l) => n + (l.replace(BULLET_RE, '').match(/[★☆✪✿❖◆◇■□▲►▶➤➢✦✧❤☎✉📞📧🔗💼🎓]/gu) || []).length, 0)
  if (fancy > 4) { score -= 5; penalties.push({ points: -5, reason: `${fancy} decorative symbols/icons` }); weaknesses.push('Decorative symbols/icons that ATS may not read'); recs.push({ title: 'Remove icons and symbols', action: 'Replace phone/email icons and fancy symbols with plain text labels.' }) }
  // Table rows: lines split into 3+ cells by "|" outside the contact header and
  // the skills list ("Java | Python | SQL" is a normal way to list skills).
  const skillLines = new Set(parsed.sections.filter((s) => s.key === 'skills').flatMap((s) => s.lines))
  const tableRows = parsed.sections.filter((s) => s.key !== 'skills').flatMap((s) => s.lines)
    .filter((l) => !skillLines.has(l) && (l.match(/\|/g) || []).length >= 2).length
  if (tableRows >= 3) { score -= 3; penalties.push({ points: -3, reason: `${tableRows} lines laid out as table rows ("|" separated cells)` }); weaknesses.push('Table or multi-column layout detected'); recs.push({ title: 'Use a single-column layout', action: 'Tables and columns get scrambled by ATS — use one column, top to bottom.' }) }
  // First person. "I" in "Class I", "Phase I", "Grade I" is a Roman numeral, not a pronoun.
  const pronounI = (text.match(/(?<!\b(?:class|phase|grade|level|part|tier|type|stage|semester|sem|year|standard|std|section|world war)\.?\s)\bI\b(?![-–.]\w)/gi) || []).filter((m) => m === 'I').length
  // "My"/"Me" at a sentence start count; all-caps "ME" is the degree (Master of Engineering).
  const firstPerson = pronounI + (text.match(/\b(me|my|myself)\b/gi) || []).filter((m) => m !== m.toUpperCase()).length
  if (firstPerson > 4) { score -= 3; penalties.push({ points: -3, reason: `"I", "me", "my" used ${firstPerson} times` }); weaknesses.push('Uses first-person words (I, me, my)'); recs.push({ title: 'Drop "I", "me", "my"', action: 'Write "Developed a dashboard…" instead of "I developed a dashboard…".' }) }

  score = Math.max(0, Math.min(100, Math.round(score)))
  const label = score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : score >= 45 ? 'Needs Work' : 'Poor'
  const verdict =
    score >= 80 ? 'Your resume is easy for ATS software to read — a few small tweaks can make it even stronger.'
    : score >= 65 ? 'Most ATS software can read your resume, but fixing the issues below will make it clearer.'
    : score >= 45 ? 'Many ATS systems will have trouble reading parts of this resume. The fixes below matter.'
    : 'Most ATS systems will struggle to read this resume. It needs restructuring into an ATS-friendly format.'

  // How sure are we that we read the resume correctly?
  const parsingSignals = [!!parsed.name, !!parsed.contact.email, scored.filter((s) => !s.inferred).length >= 3, hasExp]
  const parsingConfidence = parsingSignals.filter(Boolean).length >= 4 ? 'high' : parsingSignals.filter(Boolean).length >= 2 ? 'medium' : 'low'

  return {
    ats_score: score,
    score_label: label,
    one_line_verdict: verdict,
    strengths: strengths.slice(0, 5),
    weaknesses: weaknesses.slice(0, 6),
    recommendations: recs.slice(0, 7),
    missing_keywords: missing.slice(0, 10),
    readability: { word_count: wordCount, bullets_used: bulletLines.length >= 2, has_metrics: metricLines.length >= 2 },
    breakdown: { contact, sections: sec, length: len, bullets: bul, action_verbs: verbs, metrics: met, keywords: kwScore },
    components: Object.values(components),
    penalties,
    recognised_skills: recognised,
    parsing_confidence: parsingConfidence,
    scoring_version: SCORING_VERSION,
  }
}
