import { readFileSync } from 'node:fs';
import { createLoginVerifier } from './verify-login.mjs';
import { approvedDevice } from './device-api.mjs';

const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
let verifier;
export const RESOURCE_IDS = Object.freeze({ notes: 'notes', announcements: 'announcements', instructor: 'instructor' });

// Server-only allowlist; judge or client claims never grant instructor authority.
export function isInstructor(identity, env) {
  return identity?.kind === 'student' && typeof identity.userId === 'string' &&
    UUID.test(identity.userId) && (env.INSTRUCTOR_USER_IDS ?? '').split(',').map(x => x.trim().toLowerCase())
      .filter(x => UUID.test(x)).includes(identity.userId.toLowerCase());
}

export async function handleZone(request, response, zone, deps = {}) {
  response.setHeader('Cache-Control', 'no-store');
  if (zone === 'announcements' || zone === 'admin_announcements') response.setHeader('X-Resource-Id', 'announcements');
  if (zone === 'instructor') response.setHeader('X-Resource-Id', 'instructor');
  const reject = (status, error) => response.status(status).json({ error });
  if (zone === 'instructor') return reject(403, 'RESOURCE_FORBIDDEN');
  if (!['announcements', 'admin_announcements'].includes(zone)) return reject(403, 'RESOURCE_FORBIDDEN');
  const admin = zone === 'admin_announcements';
  const allowed = admin ? 'PUT' : 'GET';
  if (request.method !== allowed) {
    response.setHeader('Allow', allowed);
    return reject(405, 'METHOD_NOT_ALLOWED');
  }
  const expectedPath = admin ? '/api/admin/announcements' : '/api/announcements';
  if (typeof request.url === 'string' && request.url !== expectedPath) return reject(400, 'INVALID_RESOURCE_PATH');
  const auth = request.headers?.authorization;
  if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) return reject(401, 'UNAUTHORIZED');
  const env = deps.env ?? process.env;
  try {
    const base = new URL(env.SUPABASE_URL || '');
    const key = env.SUPABASE_SECRET_KEY;
    if (base.protocol !== 'https:' || base.origin + '/auth/v1' !== config.identityProvider.issuer ||
        base.username || base.password || base.port || base.pathname !== '/' || base.search || base.hash ||
        typeof key !== 'string' || !key.startsWith('sb_secret_')) return reject(503, 'RESOURCE_NOT_CONFIGURED');
    const verify = deps.verifyLogin ?? (verifier ??= createLoginVerifier({ config, supabaseSecretKey: key }));
    const identity = await verify(auth);
    if (!identity || !UUID.test(identity.userId ?? '')) return reject(401, 'UNAUTHORIZED');
    if (config.step >= 11 && !await approvedDevice(identity, deps)) return reject(403, 'DEVICE_APPROVAL_REQUIRED');
    if (admin && !isInstructor(identity, env)) return reject(403, 'INSTRUCTOR_REQUIRED');
    const url = new URL('/rest/v1/announcements', base);
    url.searchParams.set('select', 'id,title,body');
    const headers = { apikey: key, Accept: 'application/json' };
    const options = { method: 'GET', headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000) };
    if (admin) {
      let input = request.body;
      if (typeof input === 'string') { try { input = JSON.parse(input); } catch { return reject(400, 'INVALID_ANNOUNCEMENT'); } }
      if (!input || typeof input !== 'object' || Array.isArray(input) ||
          Object.keys(input).sort().join(',') !== 'body,title' ||
          typeof input.title !== 'string' || !input.title.trim() || input.title.length > 200 ||
          typeof input.body !== 'string' || input.body.length > 10000) return reject(400, 'INVALID_ANNOUNCEMENT');
      url.searchParams.set('id', 'eq.class-notice');
      options.method = 'PATCH';
      headers.Prefer = 'return=representation';
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify({ title: input.title, body: input.body });
    }
    const upstream = await (deps.fetcher ?? fetch)(url, options);
    if (!upstream.ok) return reject(502, 'RESOURCE_UNAVAILABLE');
    const rows = await upstream.json();
    if (!Array.isArray(rows) || rows.some(row => row?.id !== 'class-notice' || typeof row.title !== 'string' || typeof row.body !== 'string') ||
        (admin && rows.length !== 1)) return reject(502, 'RESOURCE_UNAVAILABLE');
    return response.status(200).json({ resourceId: RESOURCE_IDS.announcements, notices: rows.map(({id,title,body}) => ({id,title,body})) });
  } catch { return reject(503, 'RESOURCE_UNAVAILABLE'); }
}
