/**
 * Database seed: sample topics (speaking + debate) and, optionally, demo users.
 *   npm run seed            -> topics only
 *   npm run seed -- --demo  -> topics + demo users (password: Demo1234)
 */
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../src/config/db.js';
import Topic from '../src/models/Topic.js';
import User from '../src/models/User.js';
import Achievement from '../src/models/Achievement.js';
import { ACHIEVEMENTS } from '../src/utils/achievements.js';
import { debateTopicList, speakingTopics } from '../src/utils/topics.js';

const withDemo = process.argv.includes('--demo');

async function run() {
  await connectDB();
  const ops = [
    ...Object.entries(speakingTopics).flatMap(([category, list]) => list.map((text) => ({ kind: 'speaking', category, text }))),
    ...debateTopicList.map((t) => ({ kind: 'debate', category: t.category, text: t.title })),
  ].map((t) => ({ updateOne: { filter: { kind: t.kind, text: t.text }, update: { $setOnInsert: { ...t, active: true } }, upsert: true } }));
  const res = await Topic.bulkWrite(ops);
  console.log(`Topics: ${res.upsertedCount} added, ${ops.length - res.upsertedCount} already present.`);

  if (withDemo) {
    const hash = await bcrypt.hash('Demo1234', 10);
    const demo = [
      ['Aarav Mehta', 'aarav_speaks', 'aarav@demo.fluento.app', 4820, 21, 'Advanced'],
      ['Sofia Alvarez', 'sofia_talks', 'sofia@demo.fluento.app', 4510, 15, 'Advanced'],
      ['Liam Chen', 'liamc', 'liam@demo.fluento.app', 3960, 9, 'Intermediate'],
      ['Priya Sharma', 'priya_s', 'priya@demo.fluento.app', 3720, 12, 'Intermediate'],
    ];
    for (const [name, username, email, xp, streak, level] of demo) {
      // eslint-disable-next-line no-await-in-loop
      const u = await User.findOneAndUpdate({ email }, { $setOnInsert: { name, username, email, passwordHash: hash, passwordSet: true, xp, streak, level, emailVerified: true, totalSessions: 20, totalSpeakingMinutes: 120, averageFluency: 76, scoredSessions: 20 } }, { upsert: true, new: true });
      const first = ACHIEVEMENTS[0];
      // eslint-disable-next-line no-await-in-loop
      await Achievement.updateOne({ user: u._id, badge: first.badge }, { $setOnInsert: { name: first.name, description: first.description, icon: first.icon } }, { upsert: true });
    }
    console.log('Demo users ready (password: Demo1234): aarav@demo.fluento.app, sofia@demo.fluento.app, liam@demo.fluento.app, priya@demo.fluento.app');
  }
  await disconnectDB();
}

run().catch((e) => { console.error(e.message); process.exit(1); });
