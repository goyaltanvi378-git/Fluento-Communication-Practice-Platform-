import mongoose from 'mongoose';

const { Schema } = mongoose;

/** One row per rewarded activity. Powers weekly leaderboard, weekly/monthly activity and fluency trends. */
const xpEventSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true },
    reason: { type: String, enum: ['spotlight', 'interview', 'debate', 'room', 'bonus'], required: true },
    minutes: { type: Number, default: 0 },
    score: { type: Number, default: null },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false }
);

xpEventSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.XpEvent || mongoose.model('XpEvent', xpEventSchema);
