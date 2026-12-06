import { NextResponse } from 'next/server'
import { generateJson, geminiConfigured } from '@/lib/server/gemini'
import { hit, clientIp } from '@/lib/server/rateLimit'
import { SYSTEM_PROMPT, RESPONSE_SCHEMA, buildUserPrompt, assembleImprovedResume, parseModelJson, MAX_RESUME_CHARS, MAX_JD_CHARS } from '@/lib/aiResume'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// POST { text, jobRole?, jobDescription? } → { text, stats }
// Sends the resume text to Google Gemini to rewrite it, then checks the result
// against the original (lib/aiResume.js) so no facts are added. Nothing is
// stored and the resume text is never logged.
export async function POST(request) {
  const rl = hit(`ai:${clientIp(request)}`, { limit: 5, windowMs: 15 * 60 * 1000 })
  if (!rl.ok) return NextResponse.json({ error: 'You have used AI improvement several times. Please wait a few minutes and try again.' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } })
  if (!geminiConfigured()) return NextResponse.json({ error: 'AI improvement is not available right now.' }, { status: 503 })

  const body = await request.json().catch(() => ({}))
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  const jobRole = typeof body?.jobRole === 'string' ? body.jobRole.slice(0, 100) : ''
  const jobDescription = typeof body?.jobDescription === 'string' ? body.jobDescription.slice(0, MAX_JD_CHARS) : ''
  if (text.length < 80) return NextResponse.json({ error: 'Resume text is too short to improve.' }, { status: 400 })
  if (text.length > MAX_RESUME_CHARS) return NextResponse.json({ error: 'This resume is too long for AI improvement.' }, { status: 413 })

  try {
    const { text: raw } = await generateJson({ system: SYSTEM_PROMPT, user: buildUserPrompt(text, { jobRole, jobDescription }), schema: RESPONSE_SCHEMA })
    const result = assembleImprovedResume(text, parseModelJson(raw))
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('AI improve failed:', e?.status || '', e?.message?.slice(0, 200) || 'unknown error')
    const busy = e?.status === 429 || e?.status === 503 || e?.status === 504
    return NextResponse.json({ error: busy ? 'The AI service is busy. Please try again in a minute.' : 'AI improvement failed. Please try again.' }, { status: 502 })
  }
}
