// Small helpers every API function uses: JSON replies, CORS, body parsing and error handling.
// Errors the buyer should see are thrown as HttpError; anything else becomes a plain 500 and is
// logged by name and message only (never request bodies, passwords or tokens).

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

const BASE_HEADERS: Record<string, string> = {
  'cache-control': 'no-store',
  // The phone apps call from outside a browser and the web preview from the same site; sign-in
  // travels in the Authorization header (never a cookie), so an open origin can't act for anyone.
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type',
};

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...BASE_HEADERS, ...headers } });
}

export function preflight() {
  return new Response(null, { status: 204, headers: BASE_HEADERS });
}

const MAX_BODY = 32 * 1024;

/** Reads a JSON object body (up to 32 KB). */
export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text().catch(() => '');
  if (text.length > MAX_BODY) throw new HttpError(413, 'That request is too large.');
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch {
    // falls through to the error below
  }
  throw new HttpError(400, 'The request body must be a JSON object.');
}

/** The caller's IP address as Vercel reports it (first entry of x-forwarded-for). */
export function clientIp(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/** The session token from `Authorization: Bearer <token>`, or null. */
export function bearerToken(request: Request) {
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,100})$/.exec(request.headers.get('authorization') || '');
  return m ? m[1] : null;
}

type Handler = (request: Request) => Promise<Response>;

/** Wraps a route so thrown HttpErrors become JSON replies and nothing else leaks out. */
export function route(fn: Handler): Handler {
  return async (request) => {
    try {
      return await fn(request);
    } catch (e) {
      if (e instanceof HttpError) return json({ ok: false, error: e.message, code: e.code }, e.status, e.headers);
      const err = e as Error;
      console.error(`[api] ${new URL(request.url).pathname} failed: ${err?.name}: ${err?.message}`);
      return json({ ok: false, error: 'Something went wrong on the shop server. Try again.' }, 500);
    }
  };
}
