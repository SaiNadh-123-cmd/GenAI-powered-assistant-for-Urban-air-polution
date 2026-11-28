/**
 * Server-side Gemini REST client enforcing JSON output and strict timeout.
 */

import { DEFAULT_GEMINI_MODEL, HTTP_TIMEOUT_MS } from './constants.mjs';

export function hasValidGeminiKey() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(apiKey && !apiKey.toLowerCase().startsWith('your_') && apiKey !== 'changeme');
}

export async function callGeminiJson({ systemInstruction, prompt, maxOutputTokens }) {
  if (!hasValidGeminiKey()) return null;
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3,
        maxOutputTokens,
      },
    }),
  });
  if (!response.ok) {
    throw new Error(`Gemini upstream status ${response.status}`);
  }
  const payload = await response.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;
  return { model, parsed: JSON.parse(rawText) };
}
