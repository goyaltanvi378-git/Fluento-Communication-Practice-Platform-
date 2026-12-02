import mongoose from 'mongoose';

const { Schema } = mongoose;

const topicSchema = new Schema(
  {
    kind: { type: String, enum: ['speaking', 'debate'], required: true, index: true },
    category: { type: String, required: true, index: true },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

topicSchema.index({ kind: 1, text: 1 }, { unique: true });

export default mongoose.models.Topic || mongoose.model('Topic', topicSchema);
