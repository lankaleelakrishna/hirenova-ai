import 'server-only'

// Google Gemini (AI Studio / Generative Language API), server side only.
//
// Environment (server only — never NEXT_PUBLIC_):
//   GEMINI_API_KEY   required; from https://aistudio.google.com/apikey
//   GEMINI_MODEL     optional; default below. A fallback model is tried if it fails.

const API = 'https://generativelanguage.googleapis.com/v1beta/models'
// Flash-Lite models answer in a few seconds; the larger Flash models were often
// too slow for a 60-second request when this was built (Dec 2026).
export const DEFAULT_MODEL = 'gemini-3.5-flash-lite'
export const FALLBACK_MODEL = 'gemini-3.1-flash-lite'

export function geminiConfigured() {
  return !!process.env.GEMINI_API_KEY
}

export class GeminiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function callModel(model, { system, user, schema, timeoutMs }) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 8192, responseMimeType: 'application/json', responseSchema: schema },
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new GeminiError(data?.error?.message || `Gemini HTTP ${res.status}`, res.status)
    const cand = data?.candidates?.[0]
    const text = (cand?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('')
    if (!text) throw new GeminiError(`Empty response (${cand?.finishReason || data?.promptFeedback?.blockReason || 'unknown'})`, 502)
    return { text, model: data?.modelVersion || model }
  } catch (e) {
    if (e?.name === 'AbortError') throw new GeminiError('Gemini timed out', 504)
    throw e
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Ask Gemini for JSON. Tries GEMINI_MODEL (or the default), then the fallback
 * model while time remains. Never logs the prompt (it contains resume text).
 */
export async function generateJson({ system, user, schema, budgetMs = 55000 }) {
  if (!geminiConfigured()) throw new GeminiError('GEMINI_API_KEY is not set', 503)
  const started = Date.now()
  const primary = process.env.GEMINI_MODEL || DEFAULT_MODEL
  const models = primary === FALLBACK_MODEL ? [primary] : [primary, FALLBACK_MODEL]
  let lastError
  for (const model of models) {
    const remaining = budgetMs - (Date.now() - started)
    if (remaining < 8000) break
    try {
      return await callModel(model, { system, user, schema, timeoutMs: Math.min(30000, remaining) })
    } catch (e) {
      lastError = e
      // A bad key or a refused request will fail the same way on another model.
      if (e?.status === 400 || e?.status === 401 || e?.status === 403) break
    }
  }
  throw lastError || new GeminiError('Gemini did not respond', 504)
}
