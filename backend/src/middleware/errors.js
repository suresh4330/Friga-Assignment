import { refuse, Refusal } from '../helpers/errors.js';

// The usual reasons express.json() can't read a body, and the message we send for each.
const BODY_ERRORS = {
  'entity.parse.failed': 'The request isn’t valid JSON.',
  'entity.too.large': 'That’s too much to send at once.',
};

const NOTHING_HERE = 'There is nothing at this address.';

// Runs when no route matched.
export function notFound() {
  refuse(404, 'not_found', NOTHING_HERE);
}

// Express recognises an error handler by its four arguments, so keep all of them.
export function errorHandler(err, req, res, next) {
  // The reply has already started, so let Express close the connection.
  if (res.headersSent) return next(err);

  if (err instanceof Refusal) return res.status(err.status).json({ error: err.body });

  // Express can't read an id with a broken %-code in it, such as "/api/services/%E0".
  if (err instanceof URIError) {
    return res.status(404).json({ error: { code: 'not_found', message: NOTHING_HERE } });
  }

  // Express marks every body it can't read with a 4xx status.
  if (err.status >= 400 && err.status < 500) {
    const message = BODY_ERRORS[err.type] ?? 'The request couldn’t be read.';
    return res.status(400).json({ error: { code: 'invalid_input', message, fields: {} } });
  }

  // Unexpected: log the details here, but don't send them to the caller.
  console.error(err);
  res.status(500).json({
    error: { code: 'server_error', message: 'Something went wrong on the server.' },
  });
}
