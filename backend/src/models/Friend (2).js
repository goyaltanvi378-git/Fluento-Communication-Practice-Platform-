import mongoose from 'mongoose';

const { Schema } = mongoose;

const friendSchema = new Schema(
  {
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    receiver: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending', index: true },
  },
  { timestamps: true }
);

friendSchema.index({ sender: 1, receiver: 1 }, { unique: true });

export default mongoose.models.Friend || mongoose.model('Friend', friendSchema);
