import { readFileSync } from 'node:fs';
import { createLoginVerifier } from '../src/verify-login.mjs';

const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
let verifyLogin;

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  const authorization = request.headers?.authorization;
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) {
    return response.status(401).json({ error: 'UNAUTHORIZED' });
  }
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  try {
    const base = new URL(process.env.SUPABASE_URL || '');
    const key = process.env.SUPABASE_SECRET_KEY;
    if (base.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/i.test(base.hostname)
        || base.username || base.password || base.port || base.pathname !== '/'
        || base.search || base.hash || !key || !key.startsWith('sb_secret_')) {
      return response.status(503).json({ error: 'NOTES_NOT_CONFIGURED' });
    }
    if (base.origin + '/auth/v1' !== config.identityProvider.issuer) {
      return response.status(503).json({ error: 'NOTES_NOT_CONFIGURED' });
    }
    verifyLogin ??= createLoginVerifier({ config, supabaseSecretKey: key });
    const identity = await verifyLogin(authorization);
    if (!identity) return response.status(401).json({ error: 'UNAUTHORIZED' });
    // Stage 3 checks identity only. Ownership authorization is deferred to stage 4.
    const url = new URL('/rest/v1/notes', base);
    url.searchParams.set('select', 'title,content');
    url.searchParams.set('order', 'created_at.asc,id.asc');
    const upstream = await fetch(url, {
      headers: { apikey: key, Accept: 'application/json' },
      redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    if (!upstream.ok) return response.status(502).json({ error: 'NOTES_UNAVAILABLE' });
    const rows = await upstream.json();
    if (!Array.isArray(rows) || rows.some(row => typeof row?.title !== 'string' || typeof row?.content !== 'string')) {
      return response.status(502).json({ error: 'NOTES_UNAVAILABLE' });
    }
    return response.status(200).json({
      sampleMarker: 'SAMPLE_NOTE_1',
      notes: rows.map(({ title, content }) => ({ title, content })),
    });
  } catch {
    // Never expose upstream errors, credentials or connection details.
    return response.status(503).json({ error: 'NOTES_UNAVAILABLE' });
  }
}
