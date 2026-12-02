import mongoose from 'mongoose';

const { Schema } = mongoose;

const practiceSessionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: String, required: true, trim: true, maxlength: 300 },
    category: { type: String, trim: true, default: 'General' },
    audio: {
      key: { type: String, default: null },
      provider: { type: String, enum: ['local', 'cloudinary', null], default: null },
      mimeType: { type: String, default: null },
      size: { type: Number, default: 0 },
    },
    durationSeconds: { type: Number, default: 0, min: 0, max: 600 },
    transcript: { type: String, default: '' },
    status: { type: String, enum: ['uploaded', 'analyzing', 'analyzed', 'failed'], default: 'uploaded', index: true },
    analysis: { type: Schema.Types.Mixed, default: null },
    scores: {
      overall: Number,
      fluency: Number,
      grammar: Number,
      pronunciation: Number,
      vocabulary: Number,
      confidence: Number,
    },
    isDemo: { type: Boolean, default: false },
    analysisError: { type: String, default: null },
  },
  { timestamps: true }
);

practiceSessionSchema.index({ user: 1, createdAt: -1 });

export default mongoose.models.PracticeSession || mongoose.model('PracticeSession', practiceSessionSchema);
