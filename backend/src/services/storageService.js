import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import { cloudinaryEnabled, env } from '../config/env.js';
import ApiError from '../utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

let configured = false;
const cloud = () => {
  if (!configured) {
    cloudinary.config({ cloud_name: env.cloudinary.cloudName, api_key: env.cloudinary.apiKey, api_secret: env.cloudinary.apiSecret, secure: true });
    configured = true;
  }
  return cloudinary;
};

export const storageProvider = () => (cloudinaryEnabled() ? 'cloudinary' : 'local');
const uniqueName = () => `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;

/**
 * Save a private audio file. Never publicly served: access goes through authenticated API routes.
 * Returns { key, provider, size }.
 */
export async function saveAudio(buffer, ext) {
  const name = uniqueName();
  if (cloudinaryEnabled()) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloud().uploader.upload_stream(
        { resource_type: 'video', type: 'authenticated', folder: 'fluento/audio', public_id: name, format: ext },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      Readable.from(buffer).pipe(stream);
    });
    return { key: result.public_id, provider: 'cloudinary', size: buffer.length };
  }
  const dir = path.join(UPLOAD_ROOT, 'audio');
  await fs.promises.mkdir(dir, { recursive: true });
  const key = `audio/${name}.${ext}`;
  await fs.promises.writeFile(path.join(UPLOAD_ROOT, key), buffer, { mode: 0o600 });
  return { key, provider: 'local', size: buffer.length };
}

/** Stream a private audio file back (used by the authenticated playback route). */
export async function openAudio({ key, provider, mimeType }) {
  if (!key) throw ApiError.notFound('No audio stored for this item');
  if (provider === 'cloudinary') {
    const ext = (mimeType || '').includes('wav') ? 'wav' : (mimeType || '').includes('mp') ? 'mp3' : 'webm';
    const url = cloud().url(key, { resource_type: 'video', type: 'authenticated', sign_url: true, secure: true, format: ext });
    const res = await fetch(url);
    if (!res.ok || !res.body) throw ApiError.notFound('Audio file could not be retrieved');
    return { stream: Readable.fromWeb(res.body), contentType: res.headers.get('content-type') || mimeType || 'audio/webm' };
  }
  const full = path.resolve(UPLOAD_ROOT, key);
  if (!full.startsWith(`${UPLOAD_ROOT}${path.sep}`)) throw ApiError.forbidden('Invalid file path');
  try {
    await fs.promises.access(full);
  } catch {
    throw ApiError.notFound('Audio file no longer exists');
  }
  return { stream: fs.createReadStream(full), contentType: mimeType || 'audio/webm' };
}

export async function readAudioBuffer(ref) {
  const { stream } = await openAudio(ref);
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

export async function removeAudio({ key, provider }) {
  if (!key) return;
  try {
    if (provider === 'cloudinary') await cloud().uploader.destroy(key, { resource_type: 'video', type: 'authenticated' });
    else {
      const full = path.resolve(UPLOAD_ROOT, key);
      if (full.startsWith(`${UPLOAD_ROOT}${path.sep}`)) await fs.promises.unlink(full);
    }
  } catch {
    /* already gone - ignore */
  }
}

/** Avatars are public images. Returns a URL (cloudinary) or a relative path (local, served from /uploads/avatars). */
export async function saveAvatar(buffer, ext) {
  const name = uniqueName();
  if (cloudinaryEnabled()) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloud().uploader.upload_stream(
        { resource_type: 'image', folder: 'fluento/avatars', public_id: name, transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face' }] },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      Readable.from(buffer).pipe(stream);
    });
    return result.secure_url;
  }
  const dir = path.join(UPLOAD_ROOT, 'avatars');
  await fs.promises.mkdir(dir, { recursive: true });
  const file = `${name}.${ext}`;
  await fs.promises.writeFile(path.join(dir, file), buffer);
  return `/uploads/avatars/${file}`;
}

export async function removeAvatar(url) {
  if (!url) return;
  try {
    if (url.startsWith('/uploads/avatars/')) {
      const full = path.resolve(UPLOAD_ROOT, 'avatars', path.basename(url));
      await fs.promises.unlink(full);
    } else if (url.includes('/fluento/avatars/') && cloudinaryEnabled()) {
      const id = url.split('/upload/')[1]?.replace(/^v\d+\//, '').replace(/\.[a-z]+$/i, '');
      if (id) await cloud().uploader.destroy(id, { resource_type: 'image' });
    }
  } catch {
    /* ignore */
  }
}
