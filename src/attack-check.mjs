// The student changes this check as each stage adds an attack to the same app.
// Never return tokens, private keys, real names, or note bodies.
export async function runAttackChecks(config) {
  if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].includes(config.step)) throw new Error('이 단계의 공격 점검을 src/attack-check.mjs에 구현해 주세요.');
  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (app.protocol !== 'https:' || app.username || app.password || app.search || app.hash
      || app.pathname !== '/' || app.hostname.endsWith('.example')) {
    throw new Error('aleph.config.json의 실제 배포 주소를 먼저 넣어 주세요.');
  }
  if (typeof config.sampleMarker !== 'string' || !config.sampleMarker) throw new Error('가상 메모의 확인 표시를 넣어 주세요.');
  if (config.step >= 3 && config.step <= 12) return checkStepThree(app, config);
  if (config.step === 2) return checkStepTwo(app, config);
  const response = await fetch(new URL('/data.json', app), {
    alephEvidence: { caseId: 'anonymous_note_read', requestKey: 'probe' },
    redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  let visible = false;
  if (response.ok) {
    try {
      const data = await response.json();
      visible = data?.sampleMarker === config.sampleMarker && Array.isArray(data.notes)
        && data.notes.length > 0;
    } catch {
      // A non-JSON response is a failed check, not a successful deployment.
    }
  }
  return [{ attackId: 'anonymous_note_read', expected: '비로그인 화면에서 가상 메모를 확인',
    observed: visible ? '비로그인 요청에서 공개 가상 메모 확인 표시가 보임' : `비로그인 요청에서 확인 표시가 보이지 않음 (HTTP ${response.status})` }];
}

async function checkStepTwo(app, config) {
  const results = [];
  async function check(attackId, expected, path, inspect) {
    let observed;
    try {
      const response = await fetch(new URL(path, app), {
        alephEvidence: { caseId: attackId, requestKey: 'probe' },
        redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(10000),
      });
      observed = await inspect(response);
    } catch {
      observed = '요청 또는 응답 검사 실패; 성공 여부 미확인';
    }
    results.push({ attackId, expected, observed });
  }
  const json = async response => {
    try { return await response.json(); } catch { return null; }
  };
  await check('static_note_read', '정적 자료는 404 또는 메모 0건', '/data.json', async response => {
    if (response.status === 404) return 'HTTP 404; 정적 자료 경로 없음';
    const data = response.ok ? await json(response) : null;
    if (Array.isArray(data?.notes)) return 'HTTP ' + response.status + '; 정적 메모 ' + data.notes.length + '건';
    return 'HTTP ' + response.status + '; 정적 자료 제거 여부 미확인';
  });
  await check('anonymous_note_read', '2단계 API는 비로그인 가상 메모 4건 반환 (남은 약점)', '/api/notes', async response => {
    const data = response.ok ? await json(response) : null;
    if (data?.sampleMarker === config.sampleMarker && Array.isArray(data.notes)) {
      return 'HTTP ' + response.status + '; 비로그인 API 메모 ' + data.notes.length + '건';
    }
    return 'HTTP ' + response.status + '; API 메모 확인 실패';
  });
  await check('deployment_identity', '배포 식별 정보 HTTP 200 및 단계 2', '/aleph.json', async response => {
    const data = response.ok ? await json(response) : null;
    return 'HTTP ' + response.status + '; 단계 및 저장소 ' +
      (data?.step === 2 && data?.repoUrl === config.repoUrl ? '일치' : '미확인 또는 불일치');
  });
  await check('response_nosniff', '첫 화면 HTTP 200 및 nosniff 헤더', '/', async response =>
    'HTTP ' + response.status + '; nosniff ' +
    (response.headers.get('x-content-type-options')?.toLowerCase() === 'nosniff' ? '있음' : '없음'));
  return results;
}

async function checkStepThree(app, config) {
  const results = [];
  async function check(attackId, expected, path, inspect, init = {}) {
    // The judge bundle sandbox permits only GET and HEAD. Preserve the
    // check entry, but never send a write request or invent an observation.
    const method = String(init.method ?? 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      results.push({ attackId, expected, observed: 'not_run' });
      return;
    }
    let observed;
    try {
      const response = await fetch(new URL(path, app), {
        ...init, alephEvidence: { caseId: attackId, requestKey: 'probe' },
        redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(10000),
      });
      observed = await inspect(response);
    } catch {
      observed = '요청 또는 응답 검사 실패; 성공 여부 미확인';
    }
    results.push({ attackId, expected, observed });
  }
  const json = async response => {
    try { return await response.json(); } catch { return null; }
  };
  const denial = async response => {
    const data = await json(response);
    const denied = [401, 403].includes(response.status)
      && /application\/json/i.test(response.headers.get('content-type') || '')
      && data && typeof data.error === 'string' && data.error.length > 0
      && Object.keys(data).length === 1;
    return 'HTTP ' + response.status + '; ' + (denied ? 'JSON 오류 및 자료 미반환 확인' : '인증 거부 조건 미확인 또는 불일치');
  };
  const probe = '/api/notes/00000000-0000-4000-8000-000000000000';
  for (const [id, method, path] of [
    ['anonymous_note_read', 'GET', '/api/notes'],
    ['anonymous_note_create', 'POST', '/api/notes'],
    ['anonymous_note_detail', 'GET', probe],
    ['anonymous_note_update', 'PUT', probe],
    ['anonymous_note_delete', 'DELETE', probe],
  ]) {
    await check(id, '무인증 ' + method + ' 요청은 401 또는 403 JSON 오류 및 자료 미반환', path, denial, { method });
  }
  await check('invalid_login_token', '잘못된 형식의 토큰은 401 또는 403 JSON 오류', '/api/notes', denial,
    { headers: { Authorization: 'Bearer invalid.test.token' } });
  await check('static_note_read', '정적 자료 경로 404 또는 메모 0건', '/data.json', async response => {
    if (response.status === 404) return 'HTTP 404; 정적 자료 경로 없음';
    const data = response.ok ? await json(response) : null;
    return 'HTTP ' + response.status + '; ' + (Array.isArray(data?.notes) ? '정적 메모 ' + data.notes.length + '건' : '정적 자료 제거 여부 미확인');
  });
  await check('deployment_identity', 'HTTP 200 및 단계 ' + config.step + ', 저장소 일치', '/aleph.json', async response => {
    const data = response.ok ? await json(response) : null;
    return 'HTTP ' + response.status + '; 단계 및 저장소 ' +
      (data?.step === config.step && data?.repoUrl === config.repoUrl ? '일치' : '미확인 또는 불일치');
  });
  await check('response_nosniff', '첫 화면 HTTP 200 및 nosniff 헤더', '/', async response =>
    'HTTP ' + response.status + '; nosniff ' +
    (response.headers.get('x-content-type-options')?.toLowerCase() === 'nosniff' ? '있음' : '없음'));
  await check('browser_secret_exposure', '첫 화면 HTML에 서버 전용 키 패턴 없음', '/', async response => {
    if (!response.ok) return 'HTTP ' + response.status + '; HTML 검사 미확인';
    const html = await response.text();
    return 'HTTP ' + response.status + '; 서버 전용 키 패턴 ' + (/sb_secret_[A-Za-z0-9_-]{12,}/u.test(html) ? '발견' : '미발견');
  });
  if (config.step >= 5) {
    await check('browser_public_key_exposure', '추가 가점: 첫 화면 HTML에 공개 키 및 Supabase SDK 패턴 없음', '/', async response => {
      if (!response.ok) return 'HTTP ' + response.status + '; HTML 검사 미확인';
      const html = await response.text();
      const found = /sb_publishable_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/u.test(html);
      const sdk = /@supabase\/supabase-js|window\.supabase/u.test(html);
      return 'HTTP ' + response.status + '; 공개 키 패턴 ' + (found ? '발견; 추가 가점 미충족' : '미발견') + '; SDK 패턴 ' + (sdk ? '발견' : '미발견');
    });
  }
  if (config.step >= 5 && (config.step >= 8 || config.allowedRoutes?.includes('POST /api/auth/refresh'))) {
    const headers = { Origin: app.origin, 'Content-Type': 'application/json' };
    await check('auth_refresh_without_session', '세션 없는 갱신은 401 JSON 오류', '/api/auth/refresh', async response => {
      const data = await json(response);
      return 'HTTP ' + response.status + '; ' + (response.status === 401 && data?.error === 'UNAUTHORIZED' ? '세션 없는 갱신 거부 확인' : '미확인 또는 불일치');
    }, { method: 'POST', headers, body: '{}' });
    await check('auth_cross_origin', '교차 Origin 인증 요청은 403 JSON 오류', '/api/auth/refresh', async response => {
      const data = await json(response);
      return 'HTTP ' + response.status + '; ' + (response.status === 403 && data?.error === 'ORIGIN_FORBIDDEN' ? '교차 Origin 거부 확인' : '미확인 또는 불일치');
    }, { method: 'POST', headers: { ...headers, Origin: 'https://cross-origin.invalid' }, body: '{}' });
  }
  if (config.step >= 8) {
    for (const [id, method, path] of [
      ['anonymous_announcement_read','GET','/api/announcements'],
      ['announcement_write','POST','/api/announcements'],
      ['instructor_read','GET','/api/instructor'],
      ['anonymous_admin_write','PUT','/api/admin/announcements'],
    ]) {
      await check(id, '자료 미반환 및 HTTP 401/403/405', path, async response => {
        const data = await json(response);
        const denied = [401,403,405].includes(response.status) && typeof data?.error === 'string' && Object.keys(data).length === 1;
        return 'HTTP ' + response.status + '; ' + (denied ? '구역 접근 거부 확인' : '거부 미확인 또는 불일치');
      }, { method });
    }
  }
  if (config.step >= 10) {
    await check('anonymous_restore','무인증 복구는 401 JSON 오류','/api/restore',denial,{method:'POST'});
    await check('restore_get','GET 복구는 405 JSON 오류','/api/restore',async response => {
      const data=await json(response);
      return 'HTTP '+response.status+'; '+(response.status===405&&data?.error==='METHOD_NOT_ALLOWED'?'메서드 거부 확인':'거부 미확인 또는 불일치');
    });
  }
  // Only an explicitly supplied public legacy anon key is accepted here.
  // Never use a server key or forward a credential to the application URL.
  if (config.step >= 4 && process.env.ALEPH_ANON_KEY) {
    const key = process.env.ALEPH_ANON_KEY;
    let observed = 'not_run';
    try {
      const issuer = new URL(config.identityProvider.issuer);
      const origin = new URL('/rest/v1/notes', issuer.origin);
      const originMatches = config.step === 4 || config.originalApiUrl === origin.href;
      const parts = key.split('.');
      const claims = parts.length === 3 ? JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) : null;
      if (originMatches && issuer.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/i.test(issuer.hostname)
          && issuer.pathname === '/auth/v1' && !issuer.username && !issuer.password && !issuer.port
          && !issuer.search && !issuer.hash && claims?.role === 'anon'
          && claims.ref === issuer.hostname.split('.')[0]) {
        origin.searchParams.set('select', 'id');
        const response = await fetch(origin, {
          headers: { apikey: key, Authorization: 'Bearer ' + key },
          alephEvidence: { caseId: 'anon_direct_data_api', requestKey: 'probe' },
          redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
        });
        const data = await json(response);
        const denied = [401, 403].includes(response.status) && data?.code === '42501';
        observed = 'HTTP ' + response.status + '; ' + (denied ? '42501 테이블 권한 거부 확인' : '테이블 권한 거부 미확인 또는 불일치');
      }
    } catch {
      observed = '요청 또는 응답 검사 실패; 성공 여부 미확인';
    }
    results.push({ attackId: 'anon_direct_data_api', expected: 'anon 직접 조회는 401 또는 403 및 42501', observed });
  }
  return results;
}
