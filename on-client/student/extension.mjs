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
    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
