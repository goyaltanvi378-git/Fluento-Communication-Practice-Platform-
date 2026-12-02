import { env } from '../config/env.js';

const redact = (v) => String(v ?? '').replace(/(Bearer\s+)[\w.-]+/gi, '$1[redacted]');

export const logger = {
  info: (...a) => { if (!env.isTest) console.log('[info]', ...a.map(redact)); },
  warn: (...a) => { if (!env.isTest) console.warn('[warn]', ...a.map(redact)); },
  error: (...a) => { if (!env.isTest) console.error('[error]', ...a.map(redact)); },
};
