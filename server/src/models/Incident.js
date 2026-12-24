import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const timelineEntrySchema = new mongoose.Schema(
  {
    at: { type: Date, required: true },
    by: { type: ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: ['opened', 'investigating', 'lead', 'resolved', 'note'], required: true },
    text: { type: String, required: true },
  },
  { _id: false },
);

// One row of the ranking, as rankSuspects() returns it.
const suspectSchema = new mongoose.Schema(
  {
    change: { type: ObjectId, ref: 'Change', required: true },
    score: { type: Number, required: true },
    reasons: [{ _id: false, kind: String, text: String, points: Number, max: Number }],
  },
  { _id: false },
);

const incidentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  service: { type: ObjectId, ref: 'Service', required: true },
  severity: { type: Number, enum: [1, 2, 3], required: true },
  status: { type: String, enum: ['open', 'investigating', 'resolved'], default: 'open' },
  lead: { type: ObjectId, ref: 'User', required: true },
  startedAt: { type: Date, required: true },
  resolvedAt: { type: Date, default: null },
  causeChange: { type: ObjectId, ref: 'Change', default: null },
  causeNote: { type: String, default: '' },
  timeline: [timelineEntrySchema],
  suspectsAtResolve: [suspectSchema], // saved once, so later changes can't rewrite history
});

incidentSchema.index({ service: 1 });

export default mongoose.model('Incident', incidentSchema);
