// A refusal is any error response from docs/api.md.
export class Refusal extends Error {
  constructor(status, body) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

export function refuse(status, code, message, extra) {
  throw new Refusal(status, { code, message, ...extra });
}

// Takes { fieldName: message or false } and refuses if any field has a message.
export function checkFields(fields) {
  const problems = Object.fromEntries(Object.entries(fields).filter(([, message]) => message));
  if (Object.keys(problems).length > 0) {
    refuse(400, 'invalid_input', 'Some details need fixing.', { fields: problems });
  }
}
