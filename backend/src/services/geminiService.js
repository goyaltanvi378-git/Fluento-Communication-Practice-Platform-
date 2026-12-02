import { spawn } from 'child_process';
import { env } from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { baseMime } from '../middleware/upload.js';

const GEMINI_NATIVE = new Set(['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mpeg', 'audio/mp3', 'audio/ogg', 'audio/flac', 'audio/aac', 'audio/aiff']);

/** Convert browser formats (WebM/MP4/M4A) to 16 kHz mono WAV with ffmpeg when it is installed. Returns null if unavailable. */
function convertToWav(buffer) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    try {
      const ff = spawn(env.gemini.ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', '16000', '-f', 'wav', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] });
      const out = [];
      ff.stdout.on('data', (c) => out.push(c));
      ff.on('error', () => done(null));
      ff.on('close', (code) => done(code === 0 && out.length ? Buffer.concat(out) : null));
      ff.stdin.on('error', () => {});
      ff.stdin.end(buffer);
      setTimeout(() => { try { ff.kill('SIGKILL'); } catch { /* noop */ } done(null); }, 30000).unref();
    } catch {
      done(null);
    }
  });
}

export async function prepareAudio({ buffer, mime }) {
  const m = baseMime(mime);
  if (GEMINI_NATIVE.has(m)) return { buffer, mime: m === 'audio/x-wav' || m === 'audio/wave' ? 'audio/wav' : m, converted: false };
  const wav = await convertToWav(buffer);
  if (wav) return { buffer: wav, mime: 'audio/wav', converted: true };
  logger.warn(`ffmpeg unavailable - sending ${m} to Gemini without conversion (may be rejected).`);
  return { buffer, mime: m === 'video/webm' ? 'audio/webm' : m, converted: false };
}

export function extractJson(text) {
  if (!text) throw ApiError.unavailable('The AI returned an empty response.', 'AI_EMPTY');
  const cleaned = text.replace(/```json|```/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) throw ApiError.unavailable('The AI response was not valid JSON.', 'AI_BAD_JSON');
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw ApiError.unavailable('The AI response could not be parsed.', 'AI_BAD_JSON');
  }
}

/** Calls the Gemini generateContent REST endpoint (server-side key) and returns parsed JSON. */
export async function generateJson({ prompt, audio }) {
  const parts = [{ text: prompt }];
  let usedAudio = null;
  if (audio) {
    usedAudio = await prepareAudio(audio);
    parts.push({ inline_data: { mime_type: usedAudio.mime, data: usedAudio.buffer.toString('base64') } });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.gemini.timeoutMs);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.gemini.model)}:generateContent`;
  try {
    const call = () => fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.gemini.apiKey },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } }),
    });
    let res = await call();
    // temporary provider problems (overloaded / internal error): wait briefly and try once more
    if ([500, 502, 503, 504].includes(res.status)) {
      logger.warn(`Gemini HTTP ${res.status} - retrying once`);
      await new Promise((r) => setTimeout(r, 2500));
      res = await call();
    }
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json())?.error?.message || ''; } catch { /* ignore */ }
      logger.error(`Gemini HTTP ${res.status}: ${detail.slice(0, 200)}`);
      if (res.status === 429) throw new ApiError(503, 'The AI service is busy or the quota is exhausted. Please try again later.', 'AI_RATE_LIMITED');
      if (res.status === 400 || res.status === 403 || res.status === 404) throw new ApiError(502, `The AI provider rejected the request (${res.status}). ${detail.slice(0, 160)}`, 'AI_REQUEST_FAILED');
      throw new ApiError(502, `The AI provider returned an error (HTTP ${res.status}). ${detail.slice(0, 160)} Please try again in a minute.`, 'AI_PROVIDER_ERROR');
    }
    const data = await res.json();
    const candidate = data?.candidates?.[0];
    if (!candidate) throw new ApiError(502, `The AI did not return a result${data?.promptFeedback?.blockReason ? ` (blocked: ${data.promptFeedback.blockReason})` : ''}.`, 'AI_EMPTY');
    const text = (candidate.content?.parts || []).map((p) => p.text || '').join('');
    return { json: extractJson(text), meta: { model: env.gemini.model, audioConverted: usedAudio?.converted || false } };
  } catch (err) {
    if (err.name === 'AbortError') throw new ApiError(504, 'The AI took too long to respond. Please try again.', 'AI_TIMEOUT');
    if (err.isApiError) throw err;
    logger.error(`Gemini request failed: ${err.message}`);
    throw new ApiError(502, 'Could not reach the AI service. Check your internet connection and API key.', 'AI_UNREACHABLE');
  } finally {
    clearTimeout(timer);
  }
}
