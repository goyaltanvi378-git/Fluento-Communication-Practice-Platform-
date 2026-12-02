import mongoose from 'mongoose';

const { Schema } = mongoose;

const groupRoomSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 3, maxlength: 60 },
    host: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    participants: [{ user: { type: Schema.Types.ObjectId, ref: 'User' }, joinedAt: { type: Date, default: Date.now }, _id: false }],
    invited: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    topic: { type: String, required: true, trim: true, maxlength: 300 },
    type: { type: String, enum: ['public', 'private'], default: 'public', index: true },
    status: { type: String, enum: ['waiting', 'live', 'ended'], default: 'waiting', index: true },
    maxParticipants: { type: Number, default: 6, min: 2, max: 8 },
    startedAt: Date,
    endedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.models.GroupRoom || mongoose.model('GroupRoom', groupRoomSchema);
