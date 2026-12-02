import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod;

/** Starts an in-memory MongoDB and returns { app, models, ctx }. Env vars must be set BEFORE calling. */
export async function boot(envOverrides = {}) {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
  process.env.CLIENT_URL = 'http://localhost:5173';
  delete process.env.GEMINI_API_KEY;
  process.env.AI_DEMO_MODE = 'false';
  Object.assign(process.env, envOverrides);
  mongod = await MongoMemoryServer.create();
  const { connectDB } = await import('../src/config/db.js');
  await connectDB(mongod.getUri());
  const { createApp } = await import('../src/app (2).js');
  return { app: createApp() };
}

export async function shutdown() {
  const mongoose = (await import('mongoose')).default;
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

let counter = 0;
export async function registerUser(app, overrides = {}) {
  counter += 1;
  const body = { name: `Test User ${counter}`, email: `user${counter}-${Date.now()}@example.com`, password: 'Passw0rd123', ...overrides };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.token, user: res.body.user, body };
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });

/** Minimal valid WAV file (RIFF/WAVE header + silence). */
export function wavBuffer(seconds = 1) {
  const sampleRate = 8000;
  const dataLen = sampleRate * seconds;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataLen, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34); buf.write('data', 36); buf.writeUInt32LE(dataLen, 40);
  return buf;
}

export { request };
