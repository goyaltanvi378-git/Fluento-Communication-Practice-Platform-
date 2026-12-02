import mongoose from 'mongoose';

const { Schema } = mongoose;

const achievementSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    badge: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    icon: { type: String, default: 'award' },
    earnedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

achievementSchema.index({ user: 1, badge: 1 }, { unique: true });

export default mongoose.models.Achievement || mongoose.model('Achievement', achievementSchema);
