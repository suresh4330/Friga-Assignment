import mongoose from 'mongoose';
import { z } from 'zod';

// Stricter than Mongoose's own conversion, which also takes any 12 characters.
export function isId(value) {
  return typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
}

async function allExist(Model, ids) {
  if (!ids.every(isId)) return false;
  return (await Model.countDocuments({ _id: { $in: ids } })) === ids.length;
}

// Zod schema for the id of a saved record.
export function idOf(Model, message) {
  return z.string(message).refine((id) => allExist(Model, [id]), message);
}

// Zod schema for a list of them. An id that is in the list twice is kept once.
export function idsOf(Model, message) {
  return z
    .array(z.string(message), message)
    .transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))])
    .refine((ids) => allExist(Model, ids), message);
}
