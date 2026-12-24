import mongoose from 'mongoose';
import Change from './models/Change.js';
import Incident from './models/Incident.js';
import Service from './models/Service.js';
import User from './models/User.js';

export async function connectDatabase(uri) {
  // Give up after 5 seconds. The usual 30 look like the server is stuck when MongoDB isn't running.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Wait for the indexes. Without the unique ones, two accounts could share an email,
  // or two services a name.
  await Promise.all([User, Service, Change, Incident].map((model) => model.init()));
}
