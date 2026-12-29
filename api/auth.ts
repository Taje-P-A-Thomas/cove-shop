// Vercel function: /api/auth
// GET: who is signed in (Authorization: Bearer <token>).
// POST { action: 'signup', name, email, password } | { action: 'signin', email, password }
//      | { action: 'demo' } | { action: 'signout' }
import { currentUser, signIn, signOut, signUp } from '../server/auth';
import { db } from '../server/db';
import { demoSession } from '../server/demo';
import { clientIp, HttpError, json, preflight, readBody, route } from '../server/http';
import { hit, SIGN_IN_LIMIT } from '../server/rateLimit';

export const OPTIONS = preflight;

export const GET = route(async (request) => {
  const user = await currentUser(request);
  return user ? json({ ok: true, user }) : json({ ok: false, error: 'Not signed in.', code: 'signed_out' }, 401);
});

export const POST = route(async (request) => {
  const body = await readBody(request);
  const action = body.action;
  if (action === 'signout') {
    await signOut(request);
    return json({ ok: true });
  }
  if (action !== 'signup' && action !== 'signin' && action !== 'demo') {
    throw new HttpError(400, 'Unknown sign-in action.', 'invalid');
  }
  await hit(await db(), SIGN_IN_LIMIT, clientIp(request));
  const session =
    action === 'demo' ? await demoSession() : action === 'signup' ? await signUp(body) : await signIn(body);
  return json({ ok: true, ...session }, action === 'signup' ? 201 : 200);
});
