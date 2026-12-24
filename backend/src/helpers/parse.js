import { refuse } from './errors.js';

// Checks a request body against a Zod schema and returns the cleaned values.
// If anything is wrong, it refuses with one message for every bad field.
export async function parse(schema, body) {
  // A missing body or a list counts as an empty form, so every field gets its message.
  const input = Array.isArray(body) ? {} : (body ?? {});
  const result = await schema.safeParseAsync(input);
  if (result.success) return result.data;

  const fields = {};
  for (const issue of result.error.issues) {
    fields[issue.path[0]] ??= issue.message; // keep the first message for each field
  }
  refuse(400, 'invalid_input', 'Some details need fixing.', { fields });
}
