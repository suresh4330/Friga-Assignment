import request from 'supertest';
import app from '../../src/app.js';
import User from '../../src/models/User.js';

// Registers someone and returns them with a browser that keeps their cookie.
export async function signIn(name, role = 'engineer') {
  const browser = request.agent(app);
  const email = `${name.replaceAll(' ', '.')}@example.com`;
  const { body } = await browser.post('/api/auth/register').send({ name, email, password: 'correct horse' });

  // Nobody can register as an admin, so change the role in the database.
  if (role !== 'engineer') await User.updateOne({ _id: body.user.id }, { role });
  return { id: body.user.id, name, browser };
}

// The Person shape in docs/api.md.
export const person = ({ id, name }) => ({ id, name });
