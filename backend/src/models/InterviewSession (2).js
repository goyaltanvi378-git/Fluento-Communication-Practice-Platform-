import mongoose from 'mongoose';

const { Schema } = mongoose;

const interviewSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['hr', 'technical', 'general', 'intro'], required: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    questions: [{ text: String, _id: false }],
    questionSource: { type: String, enum: ['ai', 'bank'], default: 'bank' },
    answers: [
      {
        questionIndex: Number,
        text: { type: String, default: '' },
        audioKey: { type: String, default: null },
        audioProvider: { type: String, default: null },
        audioMime: { type: String, default: null },
        durationSeconds: { type: Number, default: 0 },
        evaluation: { type: Schema.Types.Mixed, default: null },
        _id: false,
      },
    ],
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    report: { type: Schema.Types.Mixed, default: null },
    isDemo: { type: Boolean, default: false },
    completedAt: Date,
  },
  { timestamps: true }
);

interviewSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.InterviewSession || mongoose.model('InterviewSession', interviewSchema);
