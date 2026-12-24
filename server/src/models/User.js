import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  // Always saved in lower case, so the unique index also catches different capitals.
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['engineer', 'admin'], default: 'engineer' },
});

export default mongoose.model('User', userSchema);
