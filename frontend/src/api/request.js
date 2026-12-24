// Every request the app makes goes through this file.

class ApiError extends Error {
  constructor(status, error) {
    super(error.message);
    this.status = status;
    this.code = error.code;
    this.fields = error.fields; // form errors: { fieldName: message }
    this.reasons = error.reasons; // why a service can't be deleted
  }
}

// The session provider sets this, so it hears about a session that ended.
let onSignedOut = () => {};
export function whenSignedOut(callback) {
  onSignedOut = callback;
}

export async function request(method, path, body) {
  const { status, data } = await send(method, path, body);
  if (status < 400) return data;

  if (data.error.code === 'not_signed_in') onSignedOut();
  throw new ApiError(status, data.error);
}

async function send(method, path, body) {
  // This is the only switch between sample data and the real server.
  // `npm run dev:mock` sets the mode to "mock". Other modes drop this branch from the build.
  if (import.meta.env.MODE === 'mock') {
    const { handleRequest } = await import('../mock/server.js');
    return handleRequest(method, path, body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw unreachable();
  }
  if (response.status === 204) return { status: 204, data: null };

  // When the server is down, Vite's proxy answers with a page that isn't JSON.
  const data = await response.json().catch(() => null);
  if (!data) throw unreachable();
  return { status: response.status, data };
}

function unreachable() {
  return new ApiError(0, {
    code: 'unreachable',
    message: 'WhatChanged couldn’t reach its server. Check your connection, then try again.',
  });
}
