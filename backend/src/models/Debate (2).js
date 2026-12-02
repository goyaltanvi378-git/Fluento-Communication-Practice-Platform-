import mongoose from 'mongoose';

const { Schema } = mongoose;

const debateSchema = new Schema(
  {
    topic: { type: String, required: true, trim: true, maxlength: 300 },
    category: { type: String, default: 'Society' },
    host: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    participants: [{ user: { type: Schema.Types.ObjectId, ref: 'User' }, side: { type: String, enum: ['for', 'against'] }, speakingSeconds: { type: Number, default: 0 }, _id: false }],
    arguments: [{ user: { type: Schema.Types.ObjectId, ref: 'User' }, side: { type: String, enum: ['for', 'against'] }, text: { type: String, maxlength: 4000 }, durationSeconds: { type: Number, default: 0 }, createdAt: { type: Date, default: Date.now } }],
    status: { type: String, enum: ['waiting', 'live', 'ended'], default: 'waiting', index: true },
    durationSeconds: { type: Number, default: 0 },
    evaluation: { type: Schema.Types.Mixed, default: null },
    result: { winner: { type: String, enum: ['for', 'against', 'draw', null], default: null }, winnerUser: { type: Schema.Types.ObjectId, ref: 'User', default: null } },
    isDemo: { type: Boolean, default: false },
    startedAt: Date,
    endedAt: Date,
  },
  { timestamps: true }
);

debateSchema.index({ 'participants.user': 1, createdAt: -1 });

export default mongoose.models.Debate || mongoose.model('Debate', debateSchema);
