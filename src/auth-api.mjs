import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
const COOKIE = '__Host-aleph_refresh';
const cookie = (value, age) => COOKIE + '=' + encodeURIComponent(value) + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + age;
function readRefresh(request) {
  const part = String(request.headers?.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='));
  try { return part ? decodeURIComponent(part.slice(COOKIE.length + 1)) : ''; } catch { return ''; }
}
function sameOrigin(request) {
  const origin = request.headers?.origin;
  const host = request.headers?.host;
  if (typeof origin !== 'string' || typeof host !== 'string') return false;
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && url.origin === origin && url.host === host
      && request.headers?.['sec-fetch-site'] !== 'cross-site';
  } catch { return false; }
}
export function createAuthHandler({ env = process.env, fetcher = fetch } = {}) {
  return async function handle(request, response, action) {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Pragma', 'no-cache');
    const fail = (status, error) => response.status(status).json({ error });
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); return fail(405, 'METHOD_NOT_ALLOWED'); }
    if (!sameOrigin(request)) return fail(403, 'ORIGIN_FORBIDDEN');
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers?.['content-type'] || '')) return fail(415, 'JSON_REQUIRED');
    if (!['login','refresh','logout'].includes(action)) return fail(404, 'NOT_FOUND');
    try {
      const base = new URL(env.SUPABASE_URL || '');
      const key = env.SUPABASE_PUBLISHABLE_KEY;
      if (base.protocol !== 'https:' || base.href !== base.origin + '/' || base.origin + '/auth/v1' !== config.identityProvider.issuer
          || !/^[a-z0-9-]+\.supabase\.co$/i.test(base.hostname) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key || '')) return fail(503, 'AUTH_NOT_CONFIGURED');
      let body = request.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return fail(400, 'INVALID_INPUT'); } }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'INVALID_INPUT');
      const upstream = (path, payload, token) => fetcher(new URL('/auth/v1/' + path, base), {
        method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify(payload), redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000)
      });
      if (action === 'logout') {
        const refresh = readRefresh(request);
        // Rotate the cookie token to obtain a token for this exact session, then revoke locally.
        if (refresh) {
          const rotated = await upstream('token?grant_type=refresh_token', { refresh_token: refresh });
          if (rotated.ok) {
            const session = await rotated.json();
            if (typeof session.access_token !== 'string') return fail(502, 'AUTH_UNAVAILABLE');
            const revoked = await upstream('logout?scope=local', {}, session.access_token);
            if (!revoked.ok && revoked.status !== 401 && revoked.status !== 403) return fail(502, 'AUTH_UNAVAILABLE');
          } else if (![400,401,403].includes(rotated.status)) return fail(502, 'AUTH_UNAVAILABLE');
        }
        response.setHeader('Set-Cookie', cookie('', 0));
        return response.status(200).json({ loggedOut: true });
      }
      let result;
      if (action === 'login') {
        if (typeof body.email !== 'string' || !body.email.trim() || body.email.length > 320 ||
            typeof body.password !== 'string' || !body.password || body.password.length > 1024) return fail(400, 'INVALID_INPUT');
        result = await upstream('token?grant_type=password', { email: body.email.trim(), password: body.password });
      } else {
        const refresh = readRefresh(request);
        if (!refresh || refresh.length > 8192) return fail(401, 'UNAUTHORIZED');
        result = await upstream('token?grant_type=refresh_token', { refresh_token: refresh });
      }
      if (!result.ok) {
        if (result.status === 429) return fail(429, 'RATE_LIMITED');
        if ([400,401,403].includes(result.status)) {
          if (action === 'refresh') response.setHeader('Set-Cookie', cookie('', 0));
          return fail(401, 'UNAUTHORIZED');
        }
        return fail(502, 'AUTH_UNAVAILABLE');
      }
      const data = await result.json();
      if (typeof data.access_token !== 'string' || typeof data.refresh_token !== 'string' ||
          !data.refresh_token || !Number.isFinite(data.expires_in) || data.expires_in <= 0 ||
          typeof data.user?.id !== 'string') return fail(502, 'AUTH_UNAVAILABLE');
      response.setHeader('Set-Cookie', cookie(data.refresh_token, 60 * 60 * 24 * 30));
      return response.status(200).json({
        access_token: data.access_token, expires_at: Math.floor(Date.now()/1000) + data.expires_in,
        user: { id: data.user.id, email: typeof data.user.email === 'string' ? data.user.email : '' }
      });
    } catch { return fail(503, 'AUTH_UNAVAILABLE'); }
  };
}
export const handleAuth = createAuthHandler();
