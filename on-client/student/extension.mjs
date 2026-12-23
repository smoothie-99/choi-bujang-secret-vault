// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
  // AI 오류는 제공 UI가 사용하는 안전한 메시지 계약과 대조합니다.
  // 알 수 없는 코드나 원문 오류는 화면에 노출하지 않습니다.
  function safeAiError(error) {
    const messages = {
      ON_AI_LOGIN_REQUIRED: '학생 앱에서 먼저 포털 계정을 연결하세요.',
      ON_AI_LOGIN_EXPIRED: '로그인 기한이 지났습니다. 포털에 다시 로그인한 뒤 계정을 연결하세요.',
      ON_AI_LOGIN_REJECTED: '현재 로그인과 프로젝트를 확인할 수 없습니다. 로그인한 계정과 프로젝트를 확인하세요.',
      ON_AI_LOGIN_TIMEOUT: '로그인 확인이 늦어 점검을 마치지 못했습니다. 잠시 후 「AI 연결 점검」을 다시 누르세요.',
      ON_AI_LOGIN_UNAVAILABLE: '지금은 포털에 연결할 수 없습니다. 잠시 후 「AI 연결 점검」을 다시 누르세요.',
      ON_AI_PROVISIONING_PENDING: '이 PC에서 앱 전용 열쇠를 확인하지 못했습니다. 연결 상태와 이용 권한을 확인하세요.',
      WB_CLCO_AUTH_REQUIRED: '앱 전용 열쇠의 인증을 확인하세요. Workbench 열쇠를 복사하지 마세요.',
      WB_CLCO_ACCESS_BLOCKED: '학생 앱 AI 이용이 제한됐습니다. 운영 중지 상태와 이용 권한을 담당자에게 확인하세요.',
      WB_CLCO_COHORT_BUDGET_EXHAUSTED: '반의 AI 사용량이 소진됐습니다. 담당자에게 확인하세요.',
      WB_CLCO_RATE_LIMITED: 'AI 요청이 잠시 제한됐습니다. 잠시 후 직접 다시 요청하세요.',
      WB_CLCO_LIMIT_REACHED: 'AI 이용 한도에 도달했습니다. 담당자에게 확인하세요.',
      WB_CLCO_SESSION_CLOSED: '현재 AI 이용 시간이 아닙니다. 이용 시간을 확인하세요.',
      WB_CLCO_TIMEOUT: 'AI 응답 시간이 초과됐습니다. 필요하면 직접 다시 요청하세요.',
      REQUEST_TIMEOUT: '서버의 AI 응답 시간이 초과됐습니다. 필요하면 직접 다시 요청하세요.',
      ENGINE_TIMEOUT: '서버의 확인 시간이 초과됐습니다. 필요하면 직접 다시 요청하세요.',
      TIMEOUT: 'AI 응답 시간이 초과됐습니다. 필요하면 직접 다시 요청하세요.',
      WB_CLCO_CANCELLED: 'AI 요청을 취소했습니다. 이전 응답은 현재 결과가 아닙니다.',
      CANCELLED: 'AI 요청을 취소했습니다. 이전 응답은 현재 결과가 아닙니다.',
      REQUEST_CANCELLED: 'AI 요청을 취소했습니다. 이전 응답은 현재 결과가 아닙니다.',
      MODEL_NOT_CONFIGURED: '서버에 사용할 AI 모델을 설정하세요.',
      ON_AI_AUTHORIZATION_CHANGED: 'AI 이용 권한 내용이 점검 도중 바뀌었습니다. 다시 점검하기 전에 담당자에게 현재 권한을 확인하세요.',
      ON_AI_MODEL_LIST_EMPTY: '현재 앱 권한으로 쓸 수 있는 AI 모델이 없습니다. 담당자에게 모델 허용 설정을 확인하세요.',
      SUBJECT_SCOPE_UNVERIFIED: '현재 로그인과 사건·프로젝트의 연결을 확인할 수 없습니다.',
      ON_AI_INVALID_INPUT: '설명에 필요한 사건 근거·규칙을 확인할 수 없습니다.',
      ON_AI_INVALID_OUTPUT: 'AI 설명의 근거·조치·응답 형식을 확인할 수 없습니다.',
      AI_REQUEST_UNVERIFIED: 'AI 연결 또는 응답을 확인할 수 없습니다. 기존 기록을 확인하세요.',
      NETWORK_ERROR: '로컬 서버에 연결할 수 없습니다.',
      NATIVE_HOST_DISABLED: '계정 연결 기능이 준비되지 않았습니다. 실행 도구와 담당자 안내를 확인하세요.',
    };
    const code = Object.hasOwn(messages, error?.code) ? error.code : 'AI_REQUEST_UNVERIFIED';
    const message = error?.message === messages[code] ? error.message : messages[code];
    return { code, message };
  }

  return {
    renderIdentity({ me, devices, sessions }) {
      const root = document.createElement('div');
      const deviceLabels = {
        compliant: '보안 기준 충족',
        noncompliant: '보안 기준 미충족',
        unknown: '확인 불가',
      };
      const sessionLabels = {
        active: '활성',
        expired: '만료',
        revoked: '철회됨',
        unknown: '확인 불가',
      };
      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가',
      };

      function add(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.append(element);
        return element;
      }

      function value(input) {
        return typeof input === 'string' && input.length ? input : '확인 불가';
      }

      function stateLabel(labels, status) {
        return Object.hasOwn(labels, status) ? labels[status] : '확인 불가';
      }

      // 각 조회의 상태와 모드는 독립적으로 표시합니다.
      function resource(title, input, renderData) {
        const section = document.createElement('section');
        root.append(section);
        add(section, 'h3', title);
        if (Object.hasOwn(modeLabels, input.mode)) {
          add(section, 'p', '데이터 모드: ' + modeLabels[input.mode]);
        }
        if (input.status === 'loading') {
          add(section, 'p', '불러오는 중');
        } else if (input.status === 'error') {
          add(section, 'p', '연결 실패: ' + value(input.error?.message));
        } else if (input.status === 'ok') {
          renderData(section, input.data);
        } else {
          add(section, 'p', '확인 불가');
        }
      }

      function deviceText(device) {
        return value(device.label) + ' (ID: ' + value(device.id) + ') — '
          + stateLabel(deviceLabels, device.status);
      }

      function sessionText(session) {
        return 'ID: ' + value(session.id) + ' — '
          + stateLabel(sessionLabels, session.status);
      }

      resource('현재 계정·기기·세션', me, (section, data) => {
        add(section, 'p', '사용자: ' + value(data.user.label) + ' (ID: ' + value(data.user.id) + ')');
        add(section, 'p', '현재 기기: ' + deviceText(data.device));
        add(section, 'p', '현재 세션: ' + sessionText(data.session));
      });

      resource('기기 목록', devices, (section, data) => {
        if (data.length === 0) {
          add(section, 'p', '조회된 기기 없음');
          return;
        }
        const list = document.createElement('ul');
        section.append(list);
        for (const device of data) add(list, 'li', deviceText(device));
      });

      resource('세션 목록', sessions, (section, data) => {
        if (data.length === 0) {
          add(section, 'p', '조회된 세션 없음');
          return;
        }
        const list = document.createElement('ul');
        section.append(list);
        for (const session of data) add(list, 'li', sessionText(session));
      });

      // 앱이 매 호출마다 새 DOM으로 기존 학생 영역을 교체합니다.
      return root;
    },
    renderDecision({ status, mode, data, error, appId }) {
      const root = document.createElement('div');
      function add(text) {
        const line = document.createElement('p');
        line.textContent = text;
        root.append(line);
      }
      function value(input, fallback = '확인 불가') {
        return typeof input === 'string' && input.trim() ? input : fallback;
      }

      const modeLabels = {
        demo: '예제 자료',
        disconnected: '연결 없음',
        unknown: '확인 불가',
      };
      if (Object.hasOwn(modeLabels, mode)) {
        add('데이터 모드: ' + modeLabels[mode]);
      }

      if (status === 'idle') {
        add('앱을 골라 접속을 요청하세요.');
        return root;
      }
      // 요청 중·실패 시에도 이번에 선택한 앱을 표시하되 이전 판정은 표시하지 않습니다.
      add('업무 앱 ID: ' + value(status === 'ok' ? data?.appId ?? appId : appId));
      if (status === 'loading') {
        add('판정 확인 중');
        return root;
      }
      if (status === 'error') {
        add('요청 실패: ' + value(error?.message, '오류 내용을 확인할 수 없습니다.'));
        add('요청 실패는 접근 거부 판정이 아닙니다.');
        return root;
      }
      if (status !== 'ok') {
        add('판정 확인 불가(unknown)');
        return root;
      }

      const labels = {
        allow: '접근 허용(allow)',
        deny: '접근 거부(deny)',
        challenge: '추가 인증 또는 확인 필요(challenge)',
        unknown: '판정 확인 불가(unknown)',
      };
      const decision = Object.hasOwn(labels, data?.decision) ? data.decision : 'unknown';
      add('판정: ' + labels[decision]);
      if (decision === 'allow') {
        add('정책상 접근 허용이며 실제 앱 접속 성공을 보장하지 않습니다.');
      } else if (decision === 'challenge') {
        add('추가 확인이 필요하며 케셰브가 확인 절차를 대신하지 않습니다.');
      }
      add('판정 이유: ' + value(data?.reason, '판정 이유 확인 불가'));
      add('판정 시각: ' + value(data?.checkedAt, '판정 시각 확인 불가'));
      return root;
    },
    renderEvents({ status, mode, data, error }) {
      const root = document.createElement('div');
      function add(parent, tag, text) {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        parent.append(element);
        return element;
      }
      const modeLabels = { demo: '예제 자료', disconnected: '연결 없음', unknown: '확인 불가' };
      const kinds = { access: '접속 기록', xdr: 'XDR 경보' };
      const accessLabels = { allowed: '접근 허용', denied: '접근 거부', unknown: '확인 불가' };
      const sessionLabels = { active: '활성', expired: '만료', revoked: '철회됨', unknown: '확인 불가' };
      const deviceLabels = { compliant: '보안 기준 충족', noncompliant: '보안 기준 미충족', unknown: '확인 불가' };
      function stateText(labels, code) {
        const known = Object.hasOwn(labels, code);
        return (known ? labels[code] : '확인 불가') + '(' + (known ? code : 'unknown') + ')';
      }
      function appText(appId) {
        return appId || '앱 확인 불가';
      }

      if (Object.hasOwn(modeLabels, mode)) add(root, 'p', '데이터 모드: ' + modeLabels[mode]);
      if (status === 'loading') {
        add(root, 'p', '기록을 불러오는 중');
        return root;
      }
      if (status === 'error') {
        add(root, 'p', '기록을 불러오지 못했습니다: ' + (error?.message || '오류 내용 확인 불가'));
        if (error?.code === 'CONTRACT_MISMATCH') add(root, 'p', '확인 불가: 기록 응답 형식이 계약과 다릅니다.');
        return root;
      }
      if (status !== 'ok' || !Array.isArray(data)) {
        add(root, 'p', '기록 확인 불가');
        return root;
      }

      // 서버가 전달한 본인 범위의 기록만 사용합니다. 새 조회나 탐지, 조치를 수행하지 않습니다.
      add(root, 'p', '본인의 최근 보안 기록(최대 40건) · XDR은 저장된 경보입니다.');
      if (data.length === 0) {
        add(root, 'p', '표시할 기록이 없습니다');
        return root;
      }

      const events = [...data].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
      const controls = add(root, 'div');
      function filter(name, values, format) {
        const label = add(controls, 'label', name + ' ');
        const select = add(label, 'select');
        select.setAttribute('aria-label', name);
        const all = add(select, 'option', '전체');
        all.value = 'all';
        for (const value of new Set(values)) {
          const option = add(select, 'option', format(value));
          option.value = value;
        }
        select.selectedIndex = 0;
        return select;
      }
      const kindFilter = filter('기록 종류', events.map(event => event.kind), value => stateText(kinds, value));
      const appFilter = filter('업무 앱', events.map(event => event.appId ?? ''), appText);
      const accessFilter = filter('접속 상태', events.map(event => event.state.access), value => stateText(accessLabels, value));
      const count = add(root, 'p');
      const list = add(root, 'ul');
      const detail = add(root, 'div');

      function showDetail(event) {
        const section = document.createElement('section');
        section.setAttribute('data-student-event-detail', event.id);
        add(section, 'h3', event.id + ' 상세');
        add(section, 'p', '사건 ID: ' + event.id);
        add(section, 'p', '업무 앱: ' + appText(event.appId));
        add(section, 'p', '시각: ' + event.at);
        add(section, 'p', '종류: ' + stateText(kinds, event.kind));
        add(section, 'p', '요약: ' + event.summary);
        function entries(title, rows) {
          add(section, 'h4', title);
          if (rows.length === 0) {
            add(section, 'p', '없음');
          } else {
            const items = add(section, 'ul');
            for (const row of rows) add(items, 'li', 'ID: ' + row.id + ' — ' + row.text);
          }
        }
        entries('근거', event.evidence);
        entries('규칙', event.rules);
        add(section, 'h4', '기록 상태');
        add(section, 'p', '접속 상태: ' + stateText(accessLabels, event.state.access));
        add(section, 'p', '세션 상태: ' + stateText(sessionLabels, event.state.session));
        add(section, 'p', '기기 상태: ' + stateText(deviceLabels, event.state.device));
        if (Array.isArray(event.supportedActions) && event.supportedActions.length > 0) {
          add(section, 'h4', '미지원 조치');
          add(section, 'p', '조치 실행 연결은 준비 중입니다. 아직 지원하지 않는 조치이며 요청을 보내지 않습니다.');
          for (const action of event.supportedActions) {
            const button = add(section, 'button', action + ' 미지원');
            button.type = 'button';
            button.disabled = true;
          }
        }
        detail.replaceChildren(section);
      }

      function matches(select, value) {
        // 첫 옵션의 값은 all이며, 실제 앱 ID가 all이어도 별도 항목으로 선택할 수 있습니다.
        return select.selectedIndex === 0 || select.value === value;
      }
      function drawList() {
        const filtered = events.filter(event =>
          matches(kindFilter, event.kind) &&
          matches(appFilter, event.appId ?? '') &&
          matches(accessFilter, event.state.access));
        count.textContent = '표시 ' + filtered.length + '건 / 받은 기록 ' + events.length + '건';
        list.replaceChildren();
        detail.replaceChildren();
        if (filtered.length === 0) {
          add(list, 'li', '필터 조건에 맞는 기록이 없습니다');
          return;
        }
        for (const event of filtered) {
          const row = add(list, 'li');
          row.setAttribute('data-student-event-id', event.id);
          add(row, 'p', '사건 ID: ' + event.id + ' · 시각: ' + event.at);
          add(row, 'p', '종류: ' + stateText(kinds, event.kind) + ' · 업무 앱: ' + appText(event.appId));
          add(row, 'p', '접속 상태: ' + stateText(accessLabels, event.state.access));
          add(row, 'p', '요약: ' + event.summary);
          const button = add(row, 'button', event.id + ' 상세');
          button.type = 'button';
          button.addEventListener('click', () => showDetail(event));
        }
      }

      for (const select of [kindFilter, appFilter, accessFilter]) select.addEventListener('change', drawList);
      drawList();
      // 매 호출 새 DOM에 필터와 상세를 초기화하므로 제공 UI가 교체할 때 이전 기록이 남지 않습니다.
      return root;
    },
    renderStatus({ devices, sessions, notifications, diagnostics, mode }) {
      const root = document.createElement('div');
      function add(parent, tag, text) {
        const element = document.createElement(tag);
        if (text !== undefined) element.textContent = text;
        parent.append(element);
        return element;
      }

      // 전달된 메시지에도 명백한 인증 비밀 형태가 있으면 원문을 표시하지 않습니다.
      const secretLike = /(?:Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_ -]?key|authorization|password|passwd|secret|(?:access|refresh|auth)[_ -]?token|token|비밀번호|토큰|인증키)\s*[:=]\s*\S+|(?:sk-(?:proj-|ant-|svcacct-)?|sb_secret_|gh[pousr]_)[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b)/i;
      function safeText(value, fallback = '확인 불가') {
        if (typeof value !== 'string' || !value.trim()) return fallback;
        return secretLike.test(value) ? '민감정보가 포함되어 표시하지 않습니다' : value;
      }
      const deviceLabels = { compliant: '보안 기준 충족', noncompliant: '보안 기준 미충족', unknown: '확인 불가' };
      const sessionLabels = { active: '활성', expired: '만료', revoked: '철회됨', unknown: '확인 불가' };
      const modeLabels = { connected: '연결됨', demo: '예제 자료', disconnected: '연결 없음', unknown: '확인 불가' };
      function stateText(labels, code) {
        const known = Object.hasOwn(labels, code);
        return (known ? labels[code] : '확인 불가') + '(' + (known ? code : 'unknown') + ')';
      }
      function showFailure(section, name, error, retry) {
        const timeout = /timeout/i.test(error?.code ?? '') || /시간\s*초과|시간이 초과/.test(error?.message ?? '');
        add(section, 'p', name + ' 조회 실패: ' +
          (timeout ? '시간 초과 · ' : '') + safeText(error?.message, '오류 내용 확인 불가'));
        if (error?.code === 'CONTRACT_MISMATCH') add(section, 'p', '응답 형식 확인 불가');
        add(section, 'p', retry);
      }

      if (Object.hasOwn(modeLabels, mode)) add(root, 'p', '데이터 모드: ' + modeLabels[mode]);
      const retry = '다시 시도는 위쪽 다시 불러오기 버튼을 직접 누르세요.';
      function showList(title, input, scope, empty, text) {
        const section = add(root, 'section');
        add(section, 'h3', title);
        add(section, 'p', scope);
        if (Object.hasOwn(modeLabels, input.mode)) add(section, 'p', '데이터 모드: ' + modeLabels[input.mode]);
        if (input.status === 'loading') add(section, 'p', '불러오는 중');
        else if (input.status === 'error') showFailure(section, title, input.error, retry);
        else if (input.status === 'ok' && Array.isArray(input.data)) {
          if (input.data.length === 0) add(section, 'p', empty);
          else {
            const list = add(section, 'ul');
            for (const row of input.data) add(list, 'li', text(row));
          }
        } else {
          add(section, 'p', title + ' 확인 불가');
          add(section, 'p', retry);
        }
      }
      showList('등록 기기', devices, '본인에게 등록된 기기(최대 100개)', '등록된 기기가 없습니다',
        device => safeText(device.label) + ' (ID: ' + safeText(device.id) + ') — ' + stateText(deviceLabels, device.status));
      showList('현재 세션', sessions, '현재 검증된 연결 한 개만 표시합니다. 과거 세션 전체 목록이 아닙니다.', '현재 연결이 없습니다',
        session => 'ID: ' + safeText(session.id) + ' — ' + stateText(sessionLabels, session.status));

      const notices = add(root, 'section');
      add(notices, 'h3', '알림');
      if (!Array.isArray(notifications)) add(notices, 'p', '알림 확인 불가');
      else if (notifications.length === 0) add(notices, 'p', '주의할 알림이 없습니다');
      else {
        const list = add(notices, 'ul');
        for (const notice of notifications) {
          add(list, 'li', '자료(resource): ' + safeText(notice.resource) +
            ' · 코드(code): ' + safeText(notice.code) + ' · 메시지: ' + safeText(notice.message));
        }
      }

      const diag = add(root, 'section');
      add(diag, 'h3', '진단 정보');
      if (Object.hasOwn(modeLabels, diagnostics.mode)) add(diag, 'p', '데이터 모드: ' + modeLabels[diagnostics.mode]);
      let copyText = '';
      if (diagnostics.status === 'idle') add(diag, 'p', '제공 화면의 도움정보 불러오기 버튼을 직접 누르세요.');
      else if (diagnostics.status === 'loading') add(diag, 'p', '진단 정보를 불러오는 중');
      else if (diagnostics.status === 'error') {
        showFailure(diag, '진단 정보', diagnostics.error, '다시 시도는 제공 화면의 도움정보 불러오기 버튼을 직접 누르세요.');
      } else if (diagnostics.status === 'ok') {
        const data = diagnostics.data;
        // 전체 응답을 직렬화하지 않고 허용된 여섯 개 필드만 구성합니다.
        function safeField(value, pattern) {
          return typeof value === 'string' && pattern.test(value) && !secretLike.test(value) ? value : '확인 불가';
        }
        const idPattern = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;
        const timePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
        const fields = [
          ['requestId', safeField(data?.requestId, idPattern)],
          ['component', safeField(data?.component, idPattern)],
          ['version', safeField(data?.version, idPattern)],
          ['checkedAt', safeField(data?.checkedAt, timePattern)],
          ['engine.mode', safeField(data?.engine?.mode, /^(connected|demo|disconnected|unknown)$/)],
          ['engine.code', safeField(data?.engine?.code, idPattern)],
        ];
        if (fields.every(([, value]) => value === '확인 불가')) {
          add(diag, 'p', '표시할 진단 정보가 없습니다. 확인 불가 상태입니다.');
        } else {
          copyText = fields.map(([name, value]) => name + ': ' + value).join('\n');
          add(diag, 'pre', copyText);
        }
      } else add(diag, 'p', '진단 정보 확인 불가');

      add(diag, 'p', '도움 요청에 사용할 안전한 진단 정보만 복사합니다. 자동으로 전송하지 않습니다.');
      const copy = add(diag, 'button', '도움정보 복사');
      copy.type = 'button';
      copy.disabled = !copyText;
      const result = add(diag, 'p', '');
      result.setAttribute('role', 'status');
      copy.addEventListener('click', async () => {
        if (!copyText || copy.disabled) return;
        try {
          await navigator.clipboard.writeText(copyText);
          result.textContent = '도움정보를 클립보드에 복사했습니다.';
        } catch {
          result.textContent = '클립보드 복사 실패: 위 진단 정보를 직접 선택해 Ctrl+C로 복사하세요.';
        }
      });
      // 제공 UI가 새 입력으로 학생 영역을 교체하므로 이전 조회 오류나 복사 정보가 남지 않습니다.
      return root;
    },
    renderVulnerabilities({ status, mode, data, error }) {
      // 제공 화면이 검증한 최신 조회 결과를 표시합니다. 학생 코드에서는 외부 조회나 재요청을 하지 않습니다.
      const root = document.createElement('div');
      function add(parent, tag, text) {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        parent.append(node);
        return node;
      }
      const secret = /(?:Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_ -]?key|authorization|password|token|비밀번호|토큰)\s*[:=]\s*\S+|(?:sk-(?:proj-|ant-|svcacct-)?|sb_secret_|gh[pousr]_|github_pat_)[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b)/i;
      const safeText = value => typeof value === 'string' && value.trim().length > 0
        && !secret.test(value) && !/[\u0000-\u001f\u007f]/.test(value);
      const modeLabels = { demo: '예제 자료', disconnected: '연결 없음', unknown: '확인 불가' };
      if (Object.hasOwn(modeLabels, mode)) add(root, 'p', '데이터 모드: ' + modeLabels[mode]);
      if (status === 'idle') {
        add(root, 'p', '아직 조회 전(idle). 제공 화면의 「설치 패키지 조회」를 누르세요.');
        return root;
      }
      if (status === 'loading') {
        add(root, 'p', '설치 패키지와 취약점 정보 조회 중(loading)');
        return root;
      }
      if (status === 'error') {
        add(root, 'p', '조회 실패(error): ' + (safeText(error?.message) ? error.message : '조회 결과를 확인할 수 없습니다.'));
        if (safeText(error?.code) && /^[A-Z][A-Z0-9_]{0,63}$/.test(error.code)) add(root, 'p', '오류 코드: ' + error.code);
        add(root, 'p', '이전 조회 결과는 현재 결과가 아닙니다. 필요하면 제공 화면에서 「설치 패키지 조회」를 직접 다시 누르세요.');
        return root;
      }

      const scanLabels = {
        complete: '모두 조회(complete)',
        partial: '일부 조회 실패(partial). 이미 확인한 취약점은 유지하며 전체 조회 결과는 확인할 수 없습니다.',
        not_checked: '아직 조회 안 함(not_checked). 승인된 공개 조회 대상이 없습니다.',
        not_configured: '조회 준비 미완료(not_configured). 조회 대상 프로젝트 설정이 필요합니다.',
        unverifiable: 'lock 파일 확인 불가(unverifiable). 설치 목록을 확인할 수 없습니다.',
      };
      if (status !== 'ok' || !Object.hasOwn(scanLabels, data?.status) || !Array.isArray(data.packages)) {
        add(root, 'p', '조회 결과 확인 불가: 응답 형식이 맞지 않습니다. 필요하면 직접 다시 조회하세요.');
        return root;
      }
      add(root, 'p', scanLabels[data.status]);
      if (Number.isSafeInteger(data.lockfileVersion)) add(root, 'p', '잠금 파일 버전(lockfileVersion): ' + data.lockfileVersion);
      if (safeText(data.lockfileHash)) add(root, 'p', '잠금 파일 해시(lockfileHash): ' + data.lockfileHash);
      if (safeText(data.checkedAt)) add(root, 'p', '전체 조회 시각(checkedAt): ' + data.checkedAt);
      if (data.lockfileVersion != null) add(root, 'p', '설치 목록 원천: package-lock.json과 설치된 node_modules의 메타데이터 대조 결과');
      if (['not_checked', 'not_configured', 'unverifiable'].includes(data.status)) {
        add(root, 'p', '조회하지 못한 자료로 취약점 유무를 판단할 수 없습니다.');
        return root;
      }
      if (data.packages.length === 0) {
        add(root, 'p', '표시할 패키지 조회 결과가 없습니다. 전체 안전성을 보장하는 결과가 아닙니다.');
        return root;
      }

      const packageLabels = {
        known_vulnerabilities: '알려진 항목 있음(known_vulnerabilities)',
        none_found: '조회 범위에서 알려진 항목 없음(none_found)',
        unverifiable: '조회 확인 불가(unverifiable)',
      };
      // 실제 설치 버전만 표시하며 ^, ~, *, 범위 문자열은 설치 버전으로 사용하지 않습니다.
      const exactVersion = value => safeText(value) && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.test(value)
        && !value.split('+')[0].split('-').slice(1).join('-').split('.').some(part => /^0\d+$/.test(part));
      const table = add(root, 'table');
      const header = add(add(table, 'thead'), 'tr');
      for (const label of ['패키지', '설치 버전', '조회 상태', '출처', '패키지 조회 시각', '취약점 ID 및 수정 시각']) {
        add(header, 'th', label).setAttribute('scope', 'col');
      }
      const body = add(table, 'tbody');
      for (const pkg of data.packages) {
        if (!safeText(pkg?.name) || !exactVersion(pkg.version)) {
          add(root, 'p', '패키지 이름 또는 정확한 설치 버전 확인 불가: 해당 행을 표시하지 않습니다.');
          continue;
        }
        const row = add(body, 'tr');
        row.setAttribute('data-student-package-name', pkg.name);
        row.setAttribute('data-student-package-version', pkg.version);
        add(row, 'td', pkg.name);
        add(row, 'td', pkg.version);
        const findings = Array.isArray(pkg.vulnerabilities) ? pkg.vulnerabilities : [];
        let packageStatus = Object.hasOwn(packageLabels, pkg.status) ? packageLabels[pkg.status] : packageLabels.unverifiable;
        if (!Array.isArray(pkg.vulnerabilities) || (pkg.status === 'none_found' && findings.length > 0)
          || (pkg.status === 'known_vulnerabilities' && findings.length === 0)) {
          packageStatus = packageLabels.unverifiable;
        }
        if (pkg.status === 'unverifiable' && findings.length > 0) {
          packageStatus = '일부 확인·전체 조회 확인 불가(unverifiable)';
        }
        add(row, 'td', packageStatus);
        add(row, 'td', safeText(pkg.source) ? pkg.source : '출처 확인 불가');
        add(row, 'td', safeText(pkg.checkedAt) ? pkg.checkedAt : '조회 시각 확인 불가');
        const cell = add(row, 'td');
        if (findings.length > 0) {
          const list = add(cell, 'ul');
          for (const finding of findings) {
            add(list, 'li', (safeText(finding?.id) ? finding.id : 'ID 확인 불가') + ' — 수정 시각(modified): '
              + (safeText(finding?.modified) ? finding.modified : '확인 불가'));
          }
        } else if (pkg.status === 'none_found' && Array.isArray(pkg.vulnerabilities)) {
          cell.textContent = '조회 범위에서 알려진 항목 없음';
        } else {
          cell.textContent = '확인된 취약점 ID 없음 · 결과 확인 불가';
        }
      }
      add(root, 'p', 'OSV의 알려진 취약점 조회 범위와 조회 시점에 한정된 결과입니다. 알려진 항목이 없다는 것이 패키지 또는 앱 전체가 안전하다는 보장은 아닙니다.');
      // 매 호출마다 현재 입력으로 새 DOM을 반환하므로 이전 해시·버전·취약점 표가 남지 않습니다.
      return root;
    },
    renderAiConnection({ status, mode, data, error, checkedAt, explanationAccepted }) {
      const root = document.createElement('div');
      function add(text) {
        const line = document.createElement('p');
        line.textContent = text;
        root.append(line);
      }
      const modes = { demo: '예제 자료 · 실제 게이트 연결 아님', disconnected: '연결 없음', unknown: '확인 불가' };
      if (Object.hasOwn(modes, mode)) add('데이터 모드: ' + modes[mode]);
      const manual = '다시 점검하려면 사용자가 현재 API 연결 점검 버튼을 직접 누르세요. 자동으로 재요청하지 않습니다.';
      if (status === 'idle') {
        add('AI 연결 점검 전');
        add(manual);
      } else if (status === 'loading') {
        add('AI 연결 점검 중');
        add('점검을 중단하려면 제공 화면의 취소 버튼을 누르세요.');
      } else if (status === 'ok' && data?.transportChecked === true &&
        ['test', 'verified'].includes(data.audienceAuthorization) &&
        Number.isInteger(data.modelCount) && data.modelCount >= 0 && data.modelCount <= 10000 &&
        typeof checkedAt === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(checkedAt) &&
        Number.isFinite(Date.parse(checkedAt))) {
        add(data.audienceAuthorization === 'test'
          ? '시험 연결 점검(test) · 실제 앱 권한 확인이 아닙니다.'
          : '앱 권한 확인 후 점검(verified) · 해당 시각 기준 권한과 모델 응답 확인');
        add('AI 연결 점검 확인(transportChecked: true)');
        add('응답 모델 수(modelCount): ' + data.modelCount);
        add('점검 시각(checkedAt): ' + checkedAt);
        if (data.modelCount === 0) add('사용 가능한 모델이 없습니다. 담당자에게 모델 허용 설정을 확인하세요.');
        // 연결 점검과 사건 설명은 별도의 요청·결과이며 이 입력의 설명 수락 여부는 false입니다.
        add('연결만 점검했습니다. 사건 설명은 아직 실행하지 않았습니다. 보안 기록에서 별도로 요청하세요.');
        add(manual);
      } else {
        const failure = safeAiError(error);
        add('AI 연결 점검 실패 · ' + failure.code + ': ' + failure.message);
        const code = failure.code;
        if (['ON_AI_PROVISIONING_PENDING', 'ON_AI_AUTHORIZATION_CHANGED', 'AI_REQUEST_UNVERIFIED', 'NATIVE_HOST_DISABLED', 'SUBJECT_SCOPE_UNVERIFIED'].includes(code)) {
          add('권한 준비 중 또는 확인 불가: 운영 측 계정 연결과 앱 권한을 담당자에게 확인하세요.');
        } else if (['ON_AI_LOGIN_REQUIRED', 'ON_AI_LOGIN_EXPIRED', 'ON_AI_LOGIN_REJECTED', 'WB_CLCO_AUTH_REQUIRED', 'WB_CLCO_ACCESS_BLOCKED'].includes(code)) {
          add('인증 또는 접근 제한: 계정 연결을 다시 확인하고 담당자에게 이용 권한을 확인하세요.');
        } else if (['WB_CLCO_COHORT_BUDGET_EXHAUSTED', 'WB_CLCO_LIMIT_REACHED'].includes(code)) {
          add('반 사용량 또는 이용 한도: 담당자에게 확인하세요.');
        } else if (code === 'WB_CLCO_SESSION_CLOSED') {
          add('현재 이용 시간이 아닙니다. 이용 시간을 확인하세요.');
        } else if (['WB_CLCO_RATE_LIMITED', 'WB_CLCO_TIMEOUT', 'REQUEST_TIMEOUT', 'ENGINE_TIMEOUT', 'TIMEOUT', 'ON_AI_LOGIN_TIMEOUT', 'ON_AI_LOGIN_UNAVAILABLE', 'NETWORK_ERROR'].includes(code)) {
          add('요청 제한·시간 초과·네트워크 문제: 잠시 뒤 직접 다시 점검하세요.');
        } else if (['WB_CLCO_CANCELLED', 'CANCELLED', 'REQUEST_CANCELLED'].includes(code)) {
          add('점검 취소됨. 이전 결과는 현재 결과가 아닙니다.');
        } else if (['MODEL_NOT_CONFIGURED', 'ON_AI_MODEL_LIST_EMPTY'].includes(code)) {
          add('사용 가능한 모델이 없습니다. 담당자에게 모델 허용 설정을 확인하세요.');
        } else {
          add('현재 AI 연결 결과를 확인할 수 없습니다. 담당자에게 확인하세요.');
        }
        add(manual);
      }
      // 매번 새 DOM을 반환하여 이전 점검 값과 오류를 현재 결과에 섞지 않습니다.
      return root;
    },
    renderExplanation({ event, explanation, checkedAt }) {
      // 호출마다 새 DOM을 생성하고, 제공 화면은 이전 DOM을 교체합니다.
      const root = document.createElement('div');
      function add(text, tag = 'p') {
        const line = document.createElement(tag);
        line.textContent = text;
        root.append(line);
      }
      function fail(reason, error) {
        const failure = safeAiError(error);
        add('AI 설명 실패 또는 확인 불가: ' + failure.code + ' — ' + failure.message);
        if (reason) add(reason);
        add('사용할 수 없는 설명입니다. 보안 기록은 그대로 유지됩니다.');
        return root;
      }

      // 입력 검증 실패 시 제공 화면이 event를 null로 전달할 수 있으므로 오류가 우선입니다.
      if (explanation?.status === 'error') {
        const code = explanation.error?.code;
        const reason = code === 'ON_AI_INVALID_INPUT'
          ? '사건의 근거 또는 규칙 부족·입력 오류로 설명할 수 없습니다.'
          : code === 'ON_AI_INVALID_OUTPUT'
            ? '현재 사건의 근거 불일치, 지원하지 않는 조치 또는 실행되었다는 응답 등은 사용할 수 없습니다.'
            : '';
        return fail(reason, explanation.error);
      }
      if (!event) {
        add('보안 기록에서 기록을 먼저 고르세요.');
        return root;
      }
      if (explanation?.status === 'loading') {
        add('AI 사건 설명을 요청하는 중');
        return root;
      }
      if (explanation?.status === 'idle') {
        add('사건 설명 요청 전. 보안 기록에서 AI 설명을 요청하세요.');
        return root;
      }
      if (explanation?.status !== 'ok') return fail('설명 결과를 확인할 수 없습니다.', explanation?.error);

      // 제공 화면도 결과를 검증하지만, 학생 화면에서도 현재 기록과 근거를 대조합니다.
      const secret = /(?:Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_ -]?key|authorization|password|token|비밀번호|토큰)\s*[:=]\s*\S+|(?:sk-(?:proj-|ant-|svcacct-)?|sb_secret_|gh[pousr]_|github_pat_)[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b)/i;
      const safeText = value => typeof value === 'string' && value.trim().length > 0
        && !secret.test(value) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
      const safeId = value => safeText(value) && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(value)
        && !/^(?:sk-|sb_secret_|gh[pousr]_|github_pat_|eyJ)/i.test(value);
      const validRows = rows => Array.isArray(rows) && rows.length > 0
        && rows.every(row => safeId(row?.id) && safeText(row.text))
        && new Set(rows.map(row => row.id)).size === rows.length;
      const invalidInput = { code: 'ON_AI_INVALID_INPUT' };
      const invalidOutput = { code: 'ON_AI_INVALID_OUTPUT' };
      if (!safeId(event.id) || !validRows(event.evidence) || !validRows(event.rules)) {
        return fail('현재 사건의 근거 또는 규칙 부족·입력 오류로 설명할 수 없습니다.', invalidInput);
      }
      const x = explanation.data;
      const evidenceById = new Map(event.evidence.map(row => [row.id, row.text]));
      const validRefs = ids => Array.isArray(ids) && ids.length > 0
        && new Set(ids).size === ids.length && ids.every(id => evidenceById.has(id));
      if (!validRefs(x?.evidenceIds) || x.evidenceIds.length !== evidenceById.size) {
        return fail('근거가 맞지 않습니다. 현재 사건의 근거 ID가 누락되었거나 일치하지 않아 설명을 사용할 수 없습니다.', invalidOutput);
      }
      if (x.executed !== false || x.requiresHumanConfirmation !== true) {
        return fail('이미 실행했다고 답했거나 사람 확인이 필요한 미실행 상태를 확인할 수 없는 설명은 사용할 수 없습니다.', invalidOutput);
      }
      if (!safeText(x.summary) || !Array.isArray(event.supportedActions)
        || !Array.isArray(x.proposals) || !x.proposals.every(proposal =>
          safeId(proposal?.action) && event.supportedActions.includes(proposal.action)
          && safeText(proposal.reason) && validRefs(proposal.evidenceIds))) {
        return fail('설명 또는 조치 제안의 형식·근거·지원 여부가 맞지 않습니다.', invalidOutput);
      }

      // 성공 표식은 모든 검증을 마친 설명에만 붙입니다.
      root.setAttribute('data-student-explanation-event', event.id);
      add('AI 설명(참고용)', 'h3');
      if (explanation.mode === 'demo') add('예제 자료 · 실제 게이트 설명 아님');
      add('사건 ID: ' + event.id);
      add(x.summary);
      add('AI 요약은 해석입니다. 사실 판단은 기록의 근거와 연동 시스템의 상태를 기준으로 하세요.');

      add('인용한 근거', 'h4');
      for (const id of x.evidenceIds) add(id + ' — ' + evidenceById.get(id));
      add('현재 규칙', 'h4');
      for (const rule of event.rules) add(rule.id + ' — ' + rule.text);

      add('확인 불가 상태', 'h4');
      const stateFields = [['access', '접속'], ['session', '세션'], ['device', '기기']];
      const unknownStates = stateFields.filter(([key]) => event.state?.[key] === 'unknown');
      if (unknownStates.length === 0) add('없음');
      for (const [, label] of unknownStates) add(label + ': 확인 불가(unknown)');

      add('조치 제안', 'h4');
      if (x.proposals.length === 0) {
        add(event.supportedActions.length === 0
          ? '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상).'
          : 'AI가 제안한 조치가 없습니다.');
      } else {
        for (const proposal of x.proposals) {
          add(proposal.action + ' — ' + proposal.reason);
          add('제안 근거 ID: ' + proposal.evidenceIds.join(', '));
          add('사람 확인이 필요하며 아직 실행되지 않았습니다.');
        }
      }
      add('AI 설명 또는 제안만으로 보안 조치가 실행되지 않습니다. 현재 미실행 상태입니다.');
      return root;
    },
    renderAction({ status, event, actionId, target, receipt, observation, message, confirmationExpiresAt, error }) {
      // 제공 화면에서 검증되어 전달된 현재 상태만 표시합니다. 요청·확인 티켓·실행 버튼은 다루지 않습니다.
      const root = document.createElement('div');
      function add(text) {
        const p = document.createElement('p');
        p.textContent = text;
        root.append(p);
      }
      const secret = /(?:Bearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[_ -]?key|authorization|password|token|비밀번호|토큰)\s*[:=]\s*\S+|(?:sk-(?:proj-|ant-|svcacct-)?|sb_secret_|gh[pousr]_|github_pat_|ac-on-)[A-Za-z0-9_-]{8,}|\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b)/i;
      const safeText = value => typeof value === 'string' && value.trim().length > 0
        && !secret.test(value) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
      const safeId = value => safeText(value) && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,159}$/.test(value)
        && !/^(?:sk-|sb_secret_|gh[pousr]_|github_pat_|eyJ|ac-on-)/i.test(value);
      const safeTime = value => safeText(value) && Number.isFinite(Date.parse(value));
      const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
      const labels = {
        idle: '아직 미실행(idle)',
        loading: '조치 준비 또는 연동 시스템 결과 조회 중(loading). 결과는 아직 확인되지 않았습니다.',
        prepared: '준비됨·미실행(prepared). 아직 사람 확인이 필요합니다.',
        executing: '서버에 전달 중(executing). 결과는 아직 확인되지 않았습니다.',
        pending: '서버 접수·처리 중(pending). 접수 응답(ACK)은 실제 효과가 아닙니다. 결과는 아직 확인되지 않았습니다.',
        denied: '연동 시스템 거절(denied)',
        failed: '연동 시스템 처리 실패(failed)',
        unknown: '결과 불명(unknown). 성공이나 효과 없음으로 판단하지 마세요.',
        expired: '확인 기한 지남(expired). 제공 화면에서 조치를 다시 준비하세요.',
        error: '요청 처리 안 됨(error)',
      };
      const recheck = '조치를 다시 집행하지 말고 제공 화면의 「원천 결과만 재조회」(연동 시스템 결과만 재조회)로 결과만 확인하세요.';

      // 초기화 또는 취소 후 이전 대상·요청·관측 정보는 표시하지 않습니다.
      if (status === 'idle') {
        add(labels.idle);
        add('AI 제안만으로 조치가 실행되지 않습니다. 지원 조치가 없는 사건은 조치 준비 버튼이 없는 것이 정상입니다.');
        add('조치 화면 취소는 이미 서버에 전달된 조치의 효과를 되돌리지 않습니다.');
        return root;
      }

      // 서버 영수증이 현재 사건·조치와 다르면 현재 요청의 결과로 해석하지 않습니다.
      const mismatched = receipt != null && (
        (receipt.eventId != null && receipt.eventId !== event?.id) ||
        (receipt.actionId != null && receipt.actionId !== actionId)
      );
      const observed = status === 'succeeded' && !mismatched && receipt?.superseded !== true
        && observation?.effectApplied === true && safeTime(observation.observedAt) && safeId(receipt?.receiptId);
      const displayStatus = mismatched || receipt?.superseded === true ||
        (status === 'succeeded' && !observed) || (status !== 'succeeded' && !Object.hasOwn(labels, status))
        ? 'unknown' : status;

      if (displayStatus === 'succeeded') {
        add('효과 확인(succeeded)');
        add('관측 시각: ' + observation.observedAt);
        add('effectApplied: true');
      } else {
        add(labels[displayStatus]);
      }
      if (displayStatus === 'unknown') {
        if (mismatched) add('현재 사건·조치와 영수증 정보가 일치하지 않습니다.');
        else if (receipt?.superseded === true) add('이전 조회는 최신 결과를 대신하지 않습니다(superseded).');
        else if (status === 'succeeded') add('서버 상태(succeeded)와 실제 효과 관측 또는 영수증을 함께 확인할 수 없습니다.');
        add(recheck);
      }

      // 현재 입력에서 받은 공개 식별자만 표시하고, 다른 사건의 영수증은 연결하지 않습니다.
      if (safeId(event?.id)) {
        root.setAttribute('data-student-action-event', event.id);
        add('사건 ID: ' + event.id);
      }
      if (Array.isArray(event?.evidence)) {
        const ids = event.evidence.map(row => row?.id).filter(safeId);
        if (ids.length) add('근거 ID: ' + ids.join(', '));
      }
      if (safeId(actionId)) add('조치 ID(actionId): ' + actionId);
      if (safeId(target?.id)) add('실제 대상 ID(target.id): ' + target.id);
      if (positiveInteger(target?.generation)) add('대상 세대(generation): ' + target.generation);
      if (!mismatched && receipt) {
        if (safeId(receipt.requestId)) {
          root.setAttribute('data-student-action-request', receipt.requestId);
          add('요청 ID(requestId): ' + receipt.requestId);
        }
        if (safeId(receipt.receiptId)) add('영수증 ID(receiptId): ' + receipt.receiptId);
        if (positiveInteger(receipt.version)) add('결과 버전(version): ' + receipt.version);
        if (receipt.replayed === true) add('기존 요청의 응답(replayed: true)입니다. 새 집행을 뜻하지 않습니다.');
      }
      if (displayStatus === 'prepared') {
        if (safeTime(confirmationExpiresAt)) add('사람 확인 기한(confirmationExpiresAt): ' + confirmationExpiresAt);
        else add('사람 확인 기한: 확인 불가');
        add('실제 대상과 확인 기한을 검토한 뒤 제공 화면의 「대상과 조치를 확인했으며 집행합니다」 버튼으로 사람이 직접 확인해야 합니다.');
      }
      if (['denied', 'failed', 'error', 'expired', 'unknown'].includes(displayStatus)) {
        if (safeText(message) && ['denied', 'failed'].includes(displayStatus)) add('서버 안내: ' + message);
        if (safeText(error?.code) && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code)) add('오류 코드: ' + error.code);
        if (safeText(error?.message)) add('오류 메시지: ' + error.message);
        else if (displayStatus === 'error') add('오류 원인 확인 불가');
      }
      if (displayStatus === 'pending') add('현재 결과 확인은 제공 화면의 「원천 결과만 재조회」를 사용하세요.');
      return root;
    },
  };
}
