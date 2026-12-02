import Topic from '../models/Topic.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { pickRandom } from '../utils/helpers.js';
import { debateCategories, debateTopicList, speakingTopics, topicCategories } from '../utils/topics.js';

const staticPool = (kind) => (kind === 'debate'
  ? debateTopicList.map((t) => ({ category: t.category, text: t.title }))
  : Object.entries(speakingTopics).flatMap(([category, list]) => list.map((text) => ({ category, text }))));

async function pool(kind, category) {
  const filter = { kind, active: true, ...(category && category !== 'All' ? { category } : {}) };
  const dbItems = await Topic.find(filter).select('category text').lean();
  if (dbItems.length) return dbItems;
  return staticPool(kind).filter((t) => !filter.category || t.category === filter.category);
}

export const randomTopic = asyncHandler(async (req, res) => {
  const kind = req.query.kind || 'speaking';
  const items = await pool(kind, req.query.category);
  if (!items.length) throw ApiError.notFound('No topics found for that category', 'NO_TOPICS');
  const t = pickRandom(items);
  res.json({ success: true, topic: { text: t.text, category: t.category, kind } });
});

export const listTopics = asyncHandler(async (req, res) => {
  const kind = req.query.kind || 'speaking';
  const items = await pool(kind, req.query.category);
  res.json({ success: true, topics: items.map((t) => ({ text: t.text, category: t.category })), categories: kind === 'debate' ? debateCategories : topicCategories });
});

export const createTopic = asyncHandler(async (req, res) => {
  const t = await Topic.create(req.body);
  res.status(201).json({ success: true, topic: t });
});
