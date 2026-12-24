export const DUPLICATE_KEY = 11000; // MongoDB's code for breaking a unique index

// A refusal is any error reply from docs/api.md. The error handler sends its body as it is.
export class Refusal extends Error {
  constructor(status, body) {
    super(body.message);
    this.status = status;
    this.body = body;
  }
}

// `extra` is for the parts only some errors have, such as `fields`.
export function refuse(status, code, message, extra) {
  throw new Refusal(status, { code, message, ...extra });
}
