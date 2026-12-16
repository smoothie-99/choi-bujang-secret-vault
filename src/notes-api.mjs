import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createLoginVerifier } from './verify-login.mjs';
import { approvedDevice } from './device-api.mjs';

const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
let verifyLogin;

function validNote(body) {
  return body && typeof body === 'object' && !Array.isArray(body)
    && typeof body.title === 'string' && body.title.trim().length > 0 && body.title.length <= 200
    && typeof body.body === 'string' && body.body.length <= 10000;
}
const toNote = row => ({ id: row.id, title: row.title, body: row.content });

export async function handleNotes(request, response, single, dependencies = {}) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Resource-Id', 'notes');
  const authorization = request.headers?.authorization;
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) {
    return response.status(401).json({ error: 'UNAUTHORIZED' });
  }
  try {
    const base = new URL(process.env.SUPABASE_URL || '');
    const key = process.env.SUPABASE_SECRET_KEY;
    if (base.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/i.test(base.hostname)
        || base.username || base.password || base.port || base.pathname !== '/'
        || base.search || base.hash || !key || !key.startsWith('sb_secret_')
        || base.origin + '/auth/v1' !== config.identityProvider.issuer) {
      return response.status(503).json({ error: 'NOTES_NOT_CONFIGURED' });
    }
    const verifier = dependencies.verifyLogin ?? (verifyLogin ??= createLoginVerifier({ config, supabaseSecretKey: key }));
    const identity = await verifier(authorization);
    if (!identity) return response.status(401).json({ error: 'UNAUTHORIZED' });

    if (typeof identity.userId !== 'string' || !UUID.test(identity.userId)) {
      return response.status(401).json({ error: 'UNAUTHORIZED' });
    }
    if (config.step >= 11 && !await approvedDevice(identity, dependencies)) return response.status(403).json({ error: 'DEVICE_APPROVAL_REQUIRED' });
    const method = request.method;
    const allowed = single ? ['GET', 'PUT', 'DELETE'] : ['GET', 'POST'];
    if (!allowed.includes(method)) {
      response.setHeader('Allow', allowed.join(', '));
      return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
    }
    const id = single ? request.query?.id : undefined;
    // Vercel may append the resolved dynamic parameter to the request URL.
    // Only accept the same UUID in the concrete path and the single id parameter.
    // Never select a different object from a query string or accept extra parameters.
    if (config.step >= 8 && typeof request.url === 'string') {
      const expectedPath = single ? '/api/notes/' + id : '/api/notes';
      const runtimePath = single && typeof id === 'string' && UUID.test(id)
        ? expectedPath + '?id=' + id : null;
      if (request.url !== expectedPath && request.url !== runtimePath) {
        return response.status(400).json({ error: 'INVALID_RESOURCE_PATH' });
      }
      if (single && Object.keys(request.query ?? {}).some(key => key !== 'id')) {
        return response.status(400).json({ error: 'INVALID_RESOURCE_PATH' });
      }
    }
    if (single && (typeof id !== 'string' || !UUID.test(id))) {
      return response.status(400).json({ error: 'INVALID_ID' });
    }
    if (['owner_id', 'ownerId', 'userId', 'role', 'resourceId'].some(field => Object.hasOwn(request.query ?? {}, field))) {
      return response.status(403).json({ error: 'OWNER_CHANGE_FORBIDDEN' });
    }
    let input = request.body;
    if (method === 'POST' || method === 'PUT') {
      if (typeof input === 'string') {
        try { input = JSON.parse(input); } catch { return response.status(400).json({ error: 'INVALID_NOTE' }); }
      }
      if (!validNote(input)) return response.status(400).json({ error: 'INVALID_NOTE' });
      // The client may never assign or transfer ownership.
      if (['owner_id', 'ownerId', 'userId', 'role', 'resourceId'].some(field => Object.hasOwn(input, field))) {
        return response.status(403).json({ error: 'OWNER_CHANGE_FORBIDDEN' });
      }
    }

    const url = new URL('/rest/v1/notes', base);
    url.searchParams.set('select', 'id,title,content,owner_id');
    const headers = { apikey: key, Accept: 'application/json' };
    const options = { method: 'GET', headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000) };
    if (single) {
      // Match both object and verified owner in the same database operation.
      url.searchParams.set('id', 'eq.' + id);
      url.searchParams.set('owner_id', 'eq.' + identity.userId);
    } else if (method === 'GET') {
      url.searchParams.set('owner_id', 'eq.' + identity.userId);
      url.searchParams.set('order', 'created_at.asc,id.asc');
    }

    if (method === 'POST') {
      const newId = input.id === undefined ? randomUUID() : input.id;
      if (typeof newId !== 'string' || !UUID.test(newId)) return response.status(400).json({ error: 'INVALID_ID' });
      if (config.step >= 10 && identity.kind === 'judge' && identity.identity === 'b' && UUID.test(identity.runId ?? '')) {
        const upstream = await (dependencies.fetcher ?? fetch)(new URL('/rest/v1/rpc/recovery_create_judge_note', base), {
          method:'POST', headers:{apikey:key,'Content-Type':'application/json'},
          body:JSON.stringify({p_id:newId,p_owner:identity.userId,p_run:identity.runId,p_title:input.title,p_content:input.body}),
          redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),
        });
        if (upstream.status === 409) return response.status(409).json({error:'NOTE_CONFLICT'});
        if (!upstream.ok || await upstream.json() !== newId) return response.status(502).json({error:'NOTES_UNAVAILABLE'});
        return response.status(201).json({id:newId});
      }
      options.method = 'POST';
      options.body = JSON.stringify({ id: newId, title: input.title, content: input.body, owner_id: identity.userId });
    } else if (method === 'PUT') {
      options.method = 'PATCH';
      // Preserve the verified owner on the updated row, never accept a client owner.
      options.body = JSON.stringify({ title: input.title, content: input.body, owner_id: identity.userId });
    } else if (method === 'DELETE') {
      options.method = 'DELETE';
    }
    if (method !== 'GET') headers.Prefer = 'return=representation';
    if (options.body) headers['Content-Type'] = 'application/json';
    const upstream = await (dependencies.fetcher ?? fetch)(url, options);
    if (upstream.status === 409) return response.status(409).json({ error: 'NOTE_CONFLICT' });
    if (!upstream.ok) return response.status(502).json({ error: 'NOTES_UNAVAILABLE' });
    const rows = await upstream.json();
    if (!Array.isArray(rows)) return response.status(502).json({ error: 'NOTES_UNAVAILABLE' });
    if (rows.some(row => typeof row?.owner_id !== 'string' || row.owner_id.toLowerCase() !== identity.userId.toLowerCase())) {
      return response.status(403).json({ error: 'FORBIDDEN' });
    }
    if (single && rows.length === 0) return response.status(404).json({ error: 'NOTE_NOT_FOUND' });
    if (method === 'POST') {
      if (rows.length !== 1 || !UUID.test(rows[0]?.id ?? '')) return response.status(502).json({ error: 'NOTES_UNAVAILABLE' });
      return response.status(201).json({ id: rows[0].id });
    }
    if (method === 'DELETE') return response.status(200).json({ id, deleted: true });
    if (rows.some(row => !UUID.test(row?.id ?? '') || typeof row.title !== 'string' || typeof row.content !== 'string')) {
      return response.status(502).json({ error: 'NOTES_UNAVAILABLE' });
    }
    return response.status(200).json(single ? toNote(rows[0]) : rows.map(toNote));
  } catch {
    return response.status(503).json({ error: 'NOTES_UNAVAILABLE' });
  }
}
