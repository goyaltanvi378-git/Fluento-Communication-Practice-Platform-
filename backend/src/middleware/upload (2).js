import multer from 'multer';
import path from 'path';
import { env } from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const AUDIO_MIME = {
  'audio/webm': 'webm',
  'video/webm': 'webm',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
};
const IMAGE_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const baseMime = (m = '') => String(m).split(';')[0].trim().toLowerCase();
export const audioExt = (mime) => AUDIO_MIME[baseMime(mime)];
export const imageExt = (mime) => IMAGE_MIME[baseMime(mime)];

const hex = (buf, start, len) => buf.subarray(start, start + len).toString('hex');
const ascii = (buf, start, len) => buf.subarray(start, start + len).toString('latin1');

/** Verifies file content (magic bytes) really is audio, not just a spoofed Content-Type. */
export function looksLikeAudio(buf) {
  if (!buf || buf.length < 12) return false;
  return (
    hex(buf, 0, 4) === '1a45dfa3' || // webm / matroska
    (ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 4) === 'WAVE') ||
    ascii(buf, 0, 3) === 'ID3' ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) || // mp3 / aac frame
    ascii(buf, 0, 4) === 'OggS' ||
    ascii(buf, 4, 4) === 'ftyp' || // mp4 / m4a
    ascii(buf, 0, 4) === 'fLaC'
  );
}

export function looksLikeImage(buf) {
  if (!buf || buf.length < 12) return false;
  return hex(buf, 0, 3) === 'ffd8ff' || hex(buf, 0, 4) === '89504e47' || (ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 4) === 'WEBP');
}

const memory = multer.memoryStorage();

const wrap = (mw) => (req, res, next) =>
  mw(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(ApiError.badRequest('File is too large.', 'FILE_TOO_LARGE'));
      return next(ApiError.badRequest(`Upload error: ${err.message}`, 'UPLOAD_ERROR'));
    }
    return next(err);
  });

export const audioUpload = wrap(
  multer({
    storage: memory,
    limits: { fileSize: env.maxAudioBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!audioExt(file.mimetype)) return cb(ApiError.badRequest('Unsupported audio type. Use WebM, WAV, MP3, OGG, M4A, AAC or FLAC.', 'UNSUPPORTED_AUDIO'));
      return cb(null, true);
    },
  }).single('audio')
);

export const imageUpload = wrap(
  multer({
    storage: memory,
    limits: { fileSize: env.maxImageBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!imageExt(file.mimetype)) return cb(ApiError.badRequest('Unsupported image type. Use JPG, PNG or WebP.', 'UNSUPPORTED_IMAGE'));
      return cb(null, true);
    },
  }).single('image')
);

export const safeName = (name = '') => path.basename(name).replace(/[^\w.-]/g, '_').slice(0, 60);
