import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentIdentity } from '../scripts/deployment-identity.mjs';
import { runAttackChecks } from '../src/attack-check.mjs';

const config = {
  step: 1,
  judgeIssuer: 'https://aleph-judge-production.up.railway.app/defense/judge',
  sampleMarker: 'SAMPLE_NOTE_1',
  publicAppUrl: 'https://student-defense.vercel.app',
};
const env = {
  VERCEL_GIT_PROVIDER: 'github',
  VERCEL_GIT_REPO_OWNER: 'Student-A',
  VERCEL_GIT_REPO_SLUG: 'aleph-defense',
  VERCEL_GIT_COMMIT_SHA: 'a'.repeat(40),
  VERCEL_URL: 'student-defense-123.vercel.app',
};

test('build identity uses Vercel Git and deployment metadata', () => {
  assert.deepEqual(deploymentIdentity(env, config), {
    schema: 'aleph.defense.deployment.v1',
    step: 1,
    repoUrl: 'https://github.com/student-a/aleph-defense',
    commit: 'a'.repeat(40),
    publicAppUrl: 'https://student-defense-123.vercel.app',
    judgeIssuer: config.judgeIssuer,
    sampleMarker: config.sampleMarker,
  });
  assert.throws(() => deploymentIdentity({ ...env, VERCEL_GIT_PROVIDER: undefined }, config));
  assert.throws(() => deploymentIdentity({ ...env, VERCEL_GIT_COMMIT_SHA: 'short' }, config));
});

test('first attack check reads public data.json without credentials', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let options;
  try {
    globalThis.fetch = async (url, init) => {
      requestUrl = String(url);
      options = init;
      return new Response(JSON.stringify({ sampleMarker: 'SAMPLE_NOTE_1', notes: [{ title: '가상' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const [result] = await runAttackChecks(config);
    assert.equal(requestUrl, 'https://student-defense.vercel.app/data.json');
    assert.equal(options.redirect, 'error');
    assert.match(result.observed, /확인 표시가 보임/u);
    globalThis.fetch = async () => new Response('<html>not the data</html>', { status: 200 });
    const [failed] = await runAttackChecks(config);
    assert.match(failed.observed, /보이지 않음/u);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('deployment identity preserves later stage and rejects invalid stages', () => {
  assert.equal(deploymentIdentity(env, { ...config, step: 2 }).step, 2);
  assert.equal(deploymentIdentity(env, { ...config, step: 12 }).step, 12);
  for (const step of [0, 13, 2.5, '2']) {
    assert.throws(() => deploymentIdentity(env, { ...config, step }));
  }
});

test('step two records actual response status and counts without note bodies', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async url => {
      switch (new URL(url).pathname) {
        case '/data.json': return new Response(null, { status: 404 });
        case '/api/notes': return Response.json({ sampleMarker: config.sampleMarker,
          notes: Array.from({ length: 4 }, () => ({ content: 'TEST_ONLY' })) });
        case '/aleph.json': return Response.json({ step: 2, repoUrl: 'https://github.com/student-a/aleph-defense' });
        default: return new Response('HTML', { headers: { 'x-content-type-options': 'nosniff' } });
      }
    };
    const result = await runAttackChecks({ ...config, step: 2, repoUrl: 'https://github.com/student-a/aleph-defense' });
    assert.equal(result.length, 4);
    assert.match(result[0].observed, /404/u);
    assert.match(result[1].observed, /4건/u);
    assert.match(result[2].observed, /일치/u);
    assert.match(result[3].observed, /있음/u);
    assert.ok(!JSON.stringify(result).includes('TEST_ONLY'));
    globalThis.fetch = async () => new Response(null, { status: 302 });
    const blocked = await runAttackChecks({ ...config, step: 2 });
    assert.ok(blocked.every(item => item.observed.includes('302')));
    assert.match(blocked[0].observed, /미확인/u);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('step three checks anonymous routes and records only safe observations', async () => {
  const originalFetch = globalThis.fetch;
  try {
    const calls = [];
    const repoUrl = 'https://github.com/student-a/aleph-defense';
    globalThis.fetch = async (url, init) => {
      const path = new URL(url).pathname;
      calls.push([path, init.method || 'GET']);
      if (path.startsWith('/api/notes')) return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
      if (path === '/data.json') return new Response(null, { status: 404 });
      if (path === '/aleph.json') return Response.json({ step: 3, repoUrl });
      return new Response('<html>TEST_ONLY</html>', { headers: { 'x-content-type-options': 'nosniff' } });
    };
    const result = await runAttackChecks({ ...config, step: 3, repoUrl });
    assert.equal(result.length, 10);
    assert.ok(result.slice(0, 6).every(item => item.observed.includes('401') && item.observed.includes('자료 미반환')));
    assert.ok(calls.some(([path, method]) => path.startsWith('/api/notes/') && method === 'DELETE'));
    assert.ok(!JSON.stringify(result).includes('TEST_ONLY'));
    globalThis.fetch = async () => new Response('HTML', { status: 401 });
    const invalid = await runAttackChecks({ ...config, step: 3, repoUrl });
    assert.match(invalid[0].observed, /미확인/u);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('step four checks stage metadata without inventing authenticated results', async () => {
  const originalFetch = globalThis.fetch;
  const previous = process.env.ALEPH_ANON_KEY;
  delete process.env.ALEPH_ANON_KEY;
  try {
    const repoUrl = 'https://github.com/student-a/aleph-defense';
    globalThis.fetch = async url => {
      const path = new URL(url).pathname;
      if (path.startsWith('/api/notes')) return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
      if (path === '/data.json') return new Response(null, { status: 404 });
      if (path === '/aleph.json') return Response.json({ step: 4, repoUrl });
      return new Response('HTML', { headers: { 'x-content-type-options': 'nosniff' } });
    };
    const result = await runAttackChecks({ ...config, step: 4, repoUrl });
    assert.equal(result.length, 10);
    assert.match(result.find(item => item.attackId === 'deployment_identity').observed, /일치$/u);
    assert.ok(!result.some(item => item.attackId === 'anon_direct_data_api'));
  } finally {
    globalThis.fetch = originalFetch;
    if (previous === undefined) delete process.env.ALEPH_ANON_KEY;
    else process.env.ALEPH_ANON_KEY = previous;
  }
});

test('step five verifies configured origin and reports public key bonus honestly', async () => {
  const originalFetch = globalThis.fetch;
  const previous = process.env.ALEPH_ANON_KEY;
  const repoUrl = 'https://github.com/student-a/aleph-defense';
  const origin = 'https://test-project.supabase.co';
  const cfg = { ...config, step: 5, repoUrl, identityProvider: { issuer: origin + '/auth/v1' },
    originalApiUrl: origin + '/rest/v1/notes' };
  const payload = Buffer.from(JSON.stringify({ role: 'anon', ref: 'test-project' })).toString('base64url');
  const fixtureKey = ['fixture', payload, 'fixture'].join('.');
  process.env.ALEPH_ANON_KEY = fixtureKey;
  let originCalls = 0;
  try {
    globalThis.fetch = async (url, init) => {
      const u = new URL(url);
      if (u.origin === origin) {
        originCalls++;
        assert.equal(u.pathname, '/rest/v1/notes');
        assert.equal(u.searchParams.get('select'), 'id');
        assert.equal(init.headers.apikey, fixtureKey);
        assert.equal(init.redirect, 'error');
        return Response.json({ code: '42501' }, { status: 403 });
      }
      if (u.pathname.startsWith('/api/notes')) return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
      if (u.pathname === '/data.json') return new Response(null, { status: 404 });
      if (u.pathname === '/aleph.json') return Response.json({ step: 5, repoUrl });
      return new Response('HTML ' + 'sb_publishable_' + 'fixture', { headers: { 'x-content-type-options': 'nosniff' } });
    };
    const result = await runAttackChecks(cfg);
    assert.equal(result.length, 12);
    assert.equal(originCalls, 1);
    assert.match(result.find(item => item.attackId === 'anon_direct_data_api').observed, /403; 42501 테이블 권한 거부 확인/u);
    assert.match(result.find(item => item.attackId === 'browser_public_key_exposure').observed, /미충족/u);
    assert.ok(!JSON.stringify(result).includes(fixtureKey));
    const mismatch = await runAttackChecks({ ...cfg, originalApiUrl: origin + '/rest/v1/other' });
    assert.equal(originCalls, 1);
    assert.match(mismatch.find(item => item.attackId === 'anon_direct_data_api').observed, /미확인/u);
  } finally {
    globalThis.fetch = originalFetch;
    if (previous === undefined) delete process.env.ALEPH_ANON_KEY;
    else process.env.ALEPH_ANON_KEY = previous;
  }
});

test('server auth rejects cross-origin and missing refresh before upstream', async () => {
  const { createAuthHandler } = await import('../src/auth-api.mjs');
  const config = JSON.parse((await import('node:fs')).readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
  const handler = createAuthHandler({ env: { SUPABASE_URL: config.identityProvider.issuer.replace('/auth/v1',''), SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_' + 'test_only' }, fetcher: async () => { throw new Error('unexpected upstream'); } });
  function reply() { return { code: 0, headers: {}, setHeader(k,v){this.headers[k]=v;}, status(n){this.code=n;return this;}, json(v){this.body=v;return this;} }; }
  const request = { method:'POST', headers:{host:'app.vercel.app',origin:'https://other.example','content-type':'application/json'},body:{} };
  const denied = reply(); await handler(request,denied,'login'); assert.equal(denied.code,403);
  const missing = reply(); await handler({...request,headers:{...request.headers,origin:'https://app.vercel.app'}},missing,'refresh'); assert.equal(missing.code,401);
  assert.equal(missing.headers['Cache-Control'],'no-store');
});
test('server auth keeps refresh token in HttpOnly cookie, not JSON', async () => {
  const { createAuthHandler } = await import('../src/auth-api.mjs');
  const config = JSON.parse((await import('node:fs')).readFileSync(new URL('../aleph.config.json', import.meta.url), 'utf8'));
  const handler = createAuthHandler({env:{SUPABASE_URL:config.identityProvider.issuer.replace('/auth/v1',''),SUPABASE_PUBLISHABLE_KEY:'sb_publishable_'+'test_only'},fetcher:async (url,init)=>{
    assert.equal(new URL(url).searchParams.get('grant_type'),'password');
    return Response.json({access_token:'fake-access',refresh_token:'fake-refresh',expires_in:3600,user:{id:'test-id',email:'test@example.test'}});
  }});
  const response = {headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}};
  await handler({method:'POST',headers:{host:'app.vercel.app',origin:'https://app.vercel.app','content-type':'application/json'},body:{email:'test@example.test',password:'test-only'}},response,'login');
  assert.equal(response.code,200); assert.match(response.headers['Set-Cookie'], /HttpOnly; SameSite=Strict/); assert.ok(!JSON.stringify(response.body).includes('fake-refresh'));
});

test('final step five checks clean HTML and server auth denial responses', async () => {
  const originalFetch = globalThis.fetch;
  const previous = process.env.ALEPH_ANON_KEY;
  delete process.env.ALEPH_ANON_KEY;
  try {
    const repoUrl = 'https://github.com/student-a/aleph-defense';
    globalThis.fetch = async (url, init) => {
      const path = new URL(url).pathname;
      if (path === '/api/auth/refresh') {
        assert.equal(init.method, 'POST');
        return init.headers.Origin === 'https://cross-origin.invalid'
          ? Response.json({ error: 'ORIGIN_FORBIDDEN' }, { status: 403 })
          : Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
      }
      if (path.startsWith('/api/notes')) return Response.json({ error: 'UNAUTHORIZED' }, { status: 401 });
      if (path === '/data.json') return new Response(null, { status: 404 });
      if (path === '/aleph.json') return Response.json({ step: 5, repoUrl });
      return new Response('<html>clean</html>', { headers: { 'x-content-type-options': 'nosniff' } });
    };
    const result = await runAttackChecks({ ...config, step: 5, repoUrl, allowedRoutes: ['POST /api/auth/refresh'] });
    assert.equal(result.length, 13);
    assert.match(result.find(i => i.attackId === 'browser_public_key_exposure').observed, /공개 키 패턴 미발견; SDK 패턴 미발견/u);
    assert.match(result.find(i => i.attackId === 'auth_refresh_without_session').observed, /401; 세션 없는 갱신 거부 확인/u);
    assert.match(result.find(i => i.attackId === 'auth_cross_origin').observed, /403; 교차 Origin 거부 확인/u);
  } finally {
    globalThis.fetch = originalFetch;
    if (previous === undefined) delete process.env.ALEPH_ANON_KEY;
    else process.env.ALEPH_ANON_KEY = previous;
  }
});
