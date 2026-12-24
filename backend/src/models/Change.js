import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const CHANGE_TYPES = ['deploy', 'config', 'migration'];
export const TEST_RESULTS = ['passed', 'failed', 'skipped'];

const changeSchema = new mongoose.Schema({
  service: { type: ObjectId, ref: 'Service', required: true },
  type: { type: String, enum: CHANGE_TYPES, required: true },
  title: { type: String, required: true },
  createdBy: { type: ObjectId, ref: 'User', required: true },
  deployedAt: { type: Date, required: true },
  tests: { type: String, enum: TEST_RESULTS, required: true },
  linesChanged: { type: Number, required: true },
  url: { type: String, default: '' },
});

// Newest first, for every service or for one.
changeSchema.index({ deployedAt: -1, _id: -1 });
changeSchema.index({ service: 1, deployedAt: -1, _id: -1 });

export default mongoose.model('Change', changeSchema);
