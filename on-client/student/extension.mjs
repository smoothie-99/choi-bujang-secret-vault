// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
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
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
