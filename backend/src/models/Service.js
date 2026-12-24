import mongoose from 'mongoose';
import { IGNORE_CAPITALS } from '../helpers/ignoreCapitals.js';

const { ObjectId } = mongoose.Schema.Types;

const serviceSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  owners: [{ type: ObjectId, ref: 'User' }],
  dependsOn: [{ type: ObjectId, ref: 'Service' }],
});

serviceSchema.index({ name: 1 }, { unique: true, collation: IGNORE_CAPITALS });
serviceSchema.index({ dependsOn: 1 }); // finds the services that need this one

export default mongoose.model('Service', serviceSchema);
