/**
 * Standalone topic seeder (no backend code needed).
 *   1) copy .env.example to .env and set MONGODB_URI
 *   2) npm install
 *   3) npm run seed
 * Safe to run repeatedly: existing topics are left untouched.
 */
import 'dotenv/config';
import fs from 'fs';
import mongoose from 'mongoose';

const uri = process.env.MONGODB_URI;
if (!uri) { console.error('Set MONGODB_URI in .env first.'); process.exit(1); }

const topicSchema = new mongoose.Schema({ kind: String, category: String, text: String, active: { type: Boolean, default: true } }, { timestamps: true });
topicSchema.index({ kind: 1, text: 1 }, { unique: true });
const Topic = mongoose.model('Topic', topicSchema);

const data = JSON.parse(fs.readFileSync(new URL('./topics.json', import.meta.url), 'utf8'));
const items = [
  ...Object.entries(data.speaking).flatMap(([category, list]) => list.map((text) => ({ kind: 'speaking', category, text }))),
  ...data.debate.map((t) => ({ kind: 'debate', category: t.category, text: t.title })),
];

await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
const res = await Topic.bulkWrite(items.map((t) => ({ updateOne: { filter: { kind: t.kind, text: t.text }, update: { $setOnInsert: { ...t, active: true } }, upsert: true } })));
console.log(`Topics: ${res.upsertedCount} added, ${items.length - res.upsertedCount} already present.`);
await mongoose.disconnect();
