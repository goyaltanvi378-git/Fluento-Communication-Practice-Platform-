import mongoose from 'mongoose';

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9_.]{3,20}$/ },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false, default: null },
    passwordSet: { type: Boolean, default: false },
    googleId: { type: String, index: true, sparse: true, default: undefined },
    profileImage: { type: String, default: null },
    bio: { type: String, default: 'Practising English every day. Speak more, fear less!', maxlength: 160 },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    xp: { type: Number, default: 0, min: 0, index: true },
    streak: { type: Number, default: 0, min: 0 },
    lastPracticeDate: { type: Date, default: null },
    totalSessions: { type: Number, default: 0, min: 0 },
    totalSpeakingMinutes: { type: Number, default: 0, min: 0 },
    averageFluency: { type: Number, default: 0, min: 0, max: 100 },
    scoredSessions: { type: Number, default: 0, min: 0 },
    friends: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    emailVerified: { type: Boolean, default: false },
    verifyTokenHash: { type: String, select: false, default: null },
    verifyTokenExpires: { type: Date, select: false, default: null },
    resetTokenHash: { type: String, select: false, default: null },
    resetTokenExpires: { type: Date, select: false, default: null },
    tokenVersion: { type: Number, default: 0, select: false },
    settings: {
      notifications: {
        reminder: { type: Boolean, default: true },
        friends: { type: Boolean, default: true },
        rooms: { type: Boolean, default: true },
        weekly: { type: Boolean, default: true },
      },
      sound: { effects: { type: Boolean, default: true }, volume: { type: Number, default: 70, min: 0, max: 100 } },
      language: {
        ui: { type: String, default: 'English' },
        native: { type: String, default: 'Hindi' },
        accent: { type: String, default: 'American' },
      },
    },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', username: 'text' });

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const o = this.toObject({ versionKey: false });
  delete o.passwordHash;
  delete o.verifyTokenHash;
  delete o.verifyTokenExpires;
  delete o.resetTokenHash;
  delete o.resetTokenExpires;
  delete o.tokenVersion;
  delete o.scoredSessions;
  o.id = String(o._id);
  delete o._id;
  o.friendsCount = (o.friends || []).length;
  delete o.friends;
  o.hasPassword = Boolean(this.passwordSet);
  delete o.passwordSet;
  return o;
};

export default mongoose.models.User || mongoose.model('User', userSchema);
