# 케셰브(Keshev) — 학생용 실행 설명서와 구성도

- 대상: ALEPH 4차 방어전 13~21단계, 시작 틀 **0.2.22** (2026-12-23 기준).
- 목적: 본인의 로그인·기기·세션, 업무 앱 접근 판정, 최근 접속/XDR 기록, AI 근거 설명, 조치 상태, 설치 패키지와 알려진 취약점 조회 결과를 구분해 확인하는 로컬 보안 Agent.
- 현재 버전: 시작 틀 0.2.22에 13~20단계 학생 화면을 구현한 검증 중 작업본이다. 실제 운영 연결 및 새 환경 전체 재현은 미확인이다. v1.0 완성으로 표시하지 않는다.
- 앞 단계의 Vercel 자료실·판정기·XDR 연습과 같은 Git 저장소를 사용하지만, 케셰브는 `on-client/` 내부의 별도 로컬 앱이다. Vercel 자료실 배포와 케셰브의 실행·SDP 연결은 별개다.

## 1. 실행 환경 및 프로젝트 구조

| 항목 | 요구 환경과 확인 범위 |
|---|---|
| Windows | PowerShell 실행 도구 기준. 기존 학생 PC에서 Windows PowerShell로 실행 도구의 시작 메시지를 확인했다. 새 PC의 재현은 별도 확인한다. |
| Node.js | `on-client/package.json`의 engines는 **24.19.0**이다. 실행 도구는 22~24를 허용하고 24.19.0을 권장한다. 기존 PC에서 v24.19.0으로 실행한 로그를 확인했다. v26.14.0은 실행 도구에서 거절됐다. |
| npm | Node.js와 함께 사용할 수 있어야 한다. `npm run check`는 학생 파일의 문법 검사다. |
| Git | 기존 프로젝트를 최신화하고 최상위에서 커밋을 확인하는 데 사용한다. |
| 브라우저 | 최신 브라우저에서 로컬 주소 `http://127.0.0.1:5189/`에 접속한다. 13단계의 세 메뉴는 1280px 이상에서 마우스/Tab/Enter로 확인한다. |
| 의존성 | `on-client/package.json`에는 외부 npm 의존성이 없고 별도 package-lock.json도 없다. 케셰브 실행을 위해 npm install을 할 필요가 없다. 기존 루트 프로젝트의 package.json과 package-lock.json(v3)은 별개이며, 예를 들어 @supabase/supabase-js 2.117.2, jose 6.2.12가 명시되어 있다. 이는 잠금 파일·의존성 선언 확인이지 실제 설치나 OSV 조회 성공의 증거가 아니다. |

```text
choi-bujang-secret-vault/       # Git 최상위; 기존 1~12단계 및 XDR 보존
├── README.md                  # 기존 기록 + 케셰브 학생 안내
├── package.json               # 기존 자료실/판정기용
├── package-lock.json          # 기존 프로젝트 잠금 파일
├── src/                       # 기존 판정·탐지 등
├── xdr/                       # 기존 XDR 연습
└── on-client/
    ├── package.json            # 케셰브 실행 스크립트 · 시작 틀 0.2.22
    ├── .env.example            # 비밀 없는 설정 견본
    ├── .on-starter-manifest.json
    ├── tools/start-alekov.ps1  # Windows 실행 도구
    ├── public/index.html       # 제공 메뉴/화면
    ├── public/app.js           # 제공 API 호출·응답 검증·갱신
    ├── src/server.mjs          # 로컬 HTTP 서버
    ├── src/engine/sdp-host.mjs  # SDP 호스트
    ├── src/ai/vault-service.mjs # 앱 전용 AI 연결
    ├── src/vulnerabilities/    # 설치 목록 및 OSV 조회(제공)
    ├── student/extension.mjs   # 학생 화면 구현
    ├── student/engine-adapter.mjs # 제공 SDP 조회·판정 어댑터(수정 안 함)
    └── docs/STUDENT_RUNBOOK.md # 학생 설명서(이 문서)
```

`on-client/.env.example`은 설정 예시이지 실제 연결 성공이나 설치 프로젝트 지정의 증거가 아니다. 기본 `ON_PORT=5189`, `ON_PROJECT_DIRECTORY` 미설정, `ON_APPROVED_PUBLIC_PACKAGES=[]`이다. OSV 조회 대상과 공개 승인 목록은 담당자 영역이며 임의로 변경하지 않는다. 실제 자격·토큰 파일 및 비공개 설정은 Git과 제출 폴더 밖의 지정 장소에 보관한다. 원문, 화면 캡처, 도움정보와 커밋에 비밀을 넣지 않는다.

## 2. 새 PowerShell에서 기존 프로젝트 실행

### 2-1. 위치 확인 및 기존 작업 보존

기존 학생 PC의 프로젝트 경로는 `D:\aleph\choi-bujang-secret-vault`이다. 다른 PC에서는 실제 내려받은 프로젝트의 위치로 바꾼다. 기존 폴더를 지우거나 시작 틀을 다시 덮어쓰지 않는다. Git 작업이 남아 있다면 내용을 확인하고 보존한 뒤 진행한다.

```powershell
cd D:\aleph\choi-bujang-secret-vault
git status
cd on-client
node --version
```

기존 PC에는 Node.js 24.19.0을 압축 해제한 경로가 있으므로, 새 PowerShell에서 기본 Node가 26.x로 나오면 **그 경로가 실제로 존재할 때만** 아래처럼 이번 창의 PATH를 지정한다. 다른 PC에서는 Node.js 공식 배포처에서 해당 버전을 준비해야 한다. 설치는 기존 PC에서 확인했으며 새 PC에서의 설치는 미확인이다.

```powershell
$env:Path = "D:\tools\node-v24.19.0-win-x64;$env:Path"
node --version
npm run check
```

예상 버전 출력은 `v24.19.0`이다. npm 스크립트는 `on-client`에서 실행한다. 루트의 npm 스크립트와 혼동하지 않는다.

### 2-2. 공식 연결 실행

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1
```

기존 학생 PC의 실행 로그에서 확인한 메시지:

- 계정 연결 준비가 끝났습니다. 앱에서 확인 번호로 로그인·승인을 진행하세요.
- 케셰브가 켜졌습니다. 브라우저에서 http://127.0.0.1:5189/ 을 여세요.
- 서버가 응답한 것만 확인했습니다. AI 연결 상태는 화면에서 따로 확인해 주세요.

브라우저 주소창에 `http://127.0.0.1:5189/`를 직접 입력한다(URL 뒤에 추적 쿼리를 붙이지 않는다). 보호 현황, 업무 앱, 보안 기록 메뉴 및 학생 구현 영역을 확인한다. 위 메시지는 로컬 서버 시작만 확인하며 실제 SDP/AI 연결 성공을 의미하지 않는다.

### 2-3. 종료와 재실행

앱을 켠 PowerShell 창에서 Ctrl+C로 종료한다. 주소가 더 이상 열리지 않는지 확인하고 동일한 폴더에서 2-2 명령을 다시 실행한다. 포트가 사용 중이면 다른 프로그램을 강제 종료하지 않는다. 제공 실행 도구에 있는 `-Port` 옵션으로 별도 포트를 사용하는 것은 가능하나 이 문서 작성 환경에서는 Windows 옵션 실행을 재검증하지 않았다.

### 2-4. 예제 모드(별도 검증용)

기존 앱을 종료한 다음 같은 `on-client` 위치에서 실행한다.

```powershell
npm run demo
```

기존 학생 PC에서 이 명령으로 `케셰브 예제: http://127.0.0.1:5189` 출력이 확인됐다. 브라우저에 주소를 직접 입력한다. 예제 기록에는 `event-01`이 제공된다. 이 예제 자료는 실제 업무 접근·SDP·AI 설명·조치 집행을 증명하지 않는다. 실제 AI 연결을 확인할 때는 예제 모드가 아니라 2-2 실행 도구를 사용한다. `npm start`도 서버를 켜는 스크립트지만 native 연결 준비 없이 시작되므로 AI 연결 검증의 대체 명령이 아니다.

## 3. 시스템 구성도 및 데이터 흐름

```mermaid
flowchart TD
    B["브라우저 · http://127.0.0.1:5189/<br/>on-client/public/index.html + app.js"]
    U["학생 표시 · on-client/student/extension.mjs"]
    S["로컬 앱 서버 · on-client/src/server.mjs"]
    E["기존 접근 제어(SDP)·XDR 시스템<br/>로컬 연결 모듈: on-client/src/engine/sdp-host.mjs<br/>student/engine-adapter.mjs"]
    A["ALEPH/CLCO 수업용 AI 게이트웨이<br/>로컬 연결 모듈: on-client/src/ai/vault-service.mjs<br/>src/connection/native-context.mjs"]
    V["OSV · https://api.osv.dev/v1/querybatch<br/>on-client/src/vulnerabilities/osv.mjs"]
    B -->|"로컬 /api 조회·사용자 요청"| S
    S -->|"검증된 응답"| B
    B -->|"검증한 현재 상태 snapshot"| U
    U -->|"DOM 반환 · 학생 슬롯 교체"| B
    S <-->|"운영자가 설정한 본인 범위 조회·접근 판정"| E
    S <-->|"계정 및 앱 권한 확인 후 AI 요청"| A
    S <-->|"승인된 공개 패키지·정확한 버전만 조회"| V
```

- 브라우저의 `public/app.js`는 `/api/me`, `/api/apps`, `/api/events`, `/api/devices`, `/api/sessions`, `/api/access`, `/api/diagnostics` 등 로컬 API를 호출하고 상태를 검증한다. `studentData`·`renderStudent`가 현재 입력의 복사본을 학생 함수로 넘기고 반환 DOM을 학생 영역에 교체한다.
- SDP 호스트·학생 폴더의 제공 어댑터는 등록된 본인 범위의 정보를 읽으며 원천 접근 판정을 전달한다. 기본 실행에는 SDP 개인 설정이 없으므로 `ENGINE_NOT_CONNECTED`가 정상이다. 운영 연동의 실제 원격 주소는 문서에 기록하지 않는다.
- AI는 제공 화면의 계정 연결과 별도 앱 승인, `/api/ai/check` 및 `/api/ai/explain`을 통해 서버에서 처리된다. 학생 함수는 권한·모델·사건 설명 데이터를 표시할 뿐 AI를 직접 호출하지 않는다. 계정 연결 성공·모델 목록 응답·사건 설명 실행은 서로 다르다.
- 실제 조치 준비·사람 확인·집행 전달·결과 재조회는 제공 흐름이다. 학생 코드는 확인 티켓이나 요청을 만들지 않는다. 접수(ACK)는 실제 효과가 아니다. 기본 지원 조치가 없으므로 실제 집행은 미확인이다.
- `/api/vulnerabilities`는 서버의 `src/vulnerabilities/project-scan.mjs`를 통해 지정된 프로젝트의 package-lock.json과 설치 메타데이터를 비교한다. 승인된 공개 패키지 이름·버전만 OSV에 전송한다. `public/vulnerabilities-view.mjs`가 응답을 검증하고 학생 화면은 결과만 표시한다. 미설정/미조회에서는 외부 결과를 지어내지 않는다.

## 4. 제공 코드와 학생 작성 코드 경계

`.on-starter-manifest.json`의 sourceHashes에는 시작 틀의 파일 해시가 기록된다. 학생 작업은 시작 틀의 `student/extension.mjs`를 확장한 것이며, 제공 영역 전체를 학생이 작성한 것으로 주장하지 않는다.

| 영역 | 제공 / 학생 | 역할 |
|---|---|---|
| public/index.html, public/app.js, public/vulnerabilities-view.mjs | 제공 | 메뉴, 요청, 응답 계약, 세대·취소 처리, 학생 영역 갱신 |
| src/server.mjs, src/engine/, src/ai/, src/connection/, src/actions/, src/vulnerabilities/ | 제공 | 로컬 API, 원천 연결, 인증·권한·조치 및 조회 검증 |
| student/engine-adapter.mjs, tools/start-alekov.ps1, .env.example | 제공 | SDP 조회·판정 전달, 실행 도구 및 설정 견본 |
| student/extension.mjs | 학생 구현 | 아래 8개 표시 함수. DOM은 createElement/textContent로 작성하고 입력을 변경하지 않음 |
| docs/STUDENT_RUNBOOK.md, 최상위 README의 케셰브 절 | 학생 작성 | 실행·구조·지원 범위 설명(21단계) |

| 단계 · 함수 | 입력에 따른 학생 표시 | 제공 화면의 확인 위치 |
|---|---|---|
| 13 · renderIdentity | me/devices/sessions의 loading·ok·error, 계정 ID·기기 보안 상태·세션 상태와 모드 | 보호 현황 |
| 14 · renderDecision | idle/loading/ok/error, allow/deny/challenge/unknown, appId·reason·checkedAt | 업무 앱 → 접속 요청 |
| 15 · renderEvents | 최근 본인 기록 최대 40건 최신순, 기록 종류·업무 앱·접속 상태 필터, 근거/규칙/세 상태 상세 | 보안 기록 → 학생 구현 표시 |
| 16 · renderStatus (renderEvents 상세 일부 추가) | 기기·세션 목록/빈 상태/실패, 알림, 공개 필드만 도움정보 복사, 미지원 조치 비활성 | 보호 현황 학생 상태, 보안 기록 상세 |
| 17 · renderAiConnection | AI 점검 idle/loading/ok/error, test/verified·모델 수·시각, 연결 실패와 실제 설명 구분 | 보호 현황 → AI 연결 |
| 18 · renderExplanation | 현재 사건의 인용 근거 ID/문장·규칙·unknown·참고용 요약·미실행 제안, 오류 우선·다른 기록 거부 | 보안 기록 → 제공 영역 AI 설명 요청 → 학생 AI 사건 설명 |
| 19 · renderAction | 준비/사람 확인/전달/ACK/효과/실패·결과 불명, 현재 대상·요청·영수증과 관측 시각 | 보안 기록 → 학생 조치 상태 표시; 조치 버튼은 제공 영역 |
| 20 · renderVulnerabilities | 정확한 설치 버전·잠금 파일 해시·OSV 출처/시각·취약점 ID, 미조회·일부 실패·실패 구분 | 보호 현황 → 설치 패키지 조회 → 학생 패키지 조회 표시 |

## 5. 오류별 확인·복구 안내

| 화면/오류 | 뜻 | 확인 및 복구 순서 |
|---|---|---|
| Node.js v26.x / 실행 도구 버전 안내 | 지원 버전 밖 | node --version → 기존 v24.19.0 경로 또는 공식 설치 확인 → 새 PowerShell에서 2-2 실행 |
| QUERY_REJECTED / 지원하지 않는 요청입니다 (400) | 쿼리가 붙은 URL이 제공 서버에서 거절됨 | 주소창에 http://127.0.0.1:5189/ 직접 입력한다. 추적 파라미터를 삭제한다. favicon 404만으로 서버 전체 장애라고 보지 않는다. |
| localhost 접속 실패 | 서버 미실행, 포트 다름 등 | 실행 창과 실제 포트 확인 → 종료 후 동일 명령으로 재실행. 다른 프로그램을 강제 종료하지 않는다. |
| 연결 없음 / ENGINE_NOT_CONNECTED | 기본 실행에 SDP 원천 설정 없음 | 보호 현황/보안 기록의 연결 없음 표시 확인. 수업에서는 정상일 수 있고 학생이 설정 파일을 만들거나 타인의 자격을 사용하지 않는다. 실제 조회가 필요한 경우 담당자에게 확인한다. |
| NATIVE_HOST_DISABLED | Native Host 준비되지 않음 | npm start 또는 demo인지 확인 → 2-2 실행 도구로 켜기 → 시작 틀 0.2.22 확인 → 반복 시 담당자 안내 |
| NATIVE_LOGIN_STATUS_ONLY | 저장된 공개 상태만 확인 | 계정 확인 페이지에서 본인 확인 → 앱의 로그인 확인 완료 → 현재 로그인 확인. 번호나 인증 정보는 외부에 전달하지 않는다. |
| ALEKOV_CONNECT_CONTEXT_UNVERIFIED / 409 | 현재 로그인·프로젝트 검증 불가 | 상태 다시 확인 → 본인 계정 연결부터 확인 → 반복 시 연결 도움정보 를 담당자에게 전달한다. 이미 처리된 승인 반복 금지. |
| ON_AI_LOGIN_REQUIRED / ON_AI_PROVISIONING_PENDING | 계정 미연결 또는 앱 권한 준비 중 | 보호 현황의 계정 연결 시작 → 계정 확인 페이지 열기 → 로그인 확인 완료 → 현재 로그인 확인. 이어 AI 연결 시작 → 승인 페이지 열기 → 승인했으며 연결 확인 → 현재 API 연결 점검. 권한 준비가 안 되면 담당자 확인. |
| 확인 불가 / CONTRACT_MISMATCH | 응답 계약이나 결과 검증 실패 | 이전 결과를 사용하지 말고 다시 불러오기 한 번. 반복되면 제공 도움정보를 확인하고 담당자에게 문의. |
| AI 설명 실패 / ON_AI_INVALID_INPUT, ON_AI_INVALID_OUTPUT | 근거 부족·불일치 또는 응답 검증 실패 | 사건 ID·근거를 확인. 보안 기록은 유지되며 유료 요청 반복이나 근거 조작 금지. |
| 조치 결과 불명(unknown) | 실제 효과 여부 확인 불가 | 성공 또는 효과 없음으로 판단하지 않는다. 실제 조치가 지원되는 경우 제공 화면의 원천 결과만 재조회 사용. 조치 화면 취소는 이미 전달된 효과를 되돌리지 않는다. |
| not_configured / not_checked / unverifiable | OSV 프로젝트 미설정 / 승인 대상 없음 / 설치 목록 확인 불가 | 학생 패키지 조회 표시에서 사유 확인. 운영자가 조회 대상/승인을 준비해야 한다. 의존성 다운그레이드, 비공개 이름 전송, 설정 변경 금지. |
| 조회 실패(error), CANCELLED, TIMEOUT | 패키지 자료 조회 실패·취소·시간 초과 | 패키지 조회 취소 또는 오류 문구 확인 → 필요할 때 설치 패키지 조회를 직접 누른다. 이전 표는 현재 결과가 아니다. |

문의할 때는 보호 현황의 **도움정보 불러오기** → **확인했으며 복사합니다**, 또는 AI 연결의 **연결 도움정보 보기**를 사용한다. 복사하기 전 비밀 없는 정보인지 직접 확인한다. 상세 원인은 제공 문서 [CONNECTION_TROUBLESHOOT.md](CONNECTION_TROUBLESHOOT.md), [AI_SETUP_GUIDE.md](AI_SETUP_GUIDE.md), [STUDENT_LAUNCH_GUIDE.md](STUDENT_LAUNCH_GUIDE.md)를 참고한다.

## 6. 검증 기록과 지원 범위

다음 기록은 공식 심판 결과와 별개다. 실제 학생 PC에서 확인했다는 보고, 코드 검토와 모의 검사, 로컬 서버 HTTP 검사를 분리했다.

| 검증 유형 | 확인한 사실 및 결과 |
|---|---|
| 기존 학생 PC 보고 | 13단계 1차 화면 검증 완료 보고. 14단계에서 데이터 모드·업무 앱·판정 코드(allow/deny)·이유·시각 표시 확인 보고. 17단계 Windows PowerShell에서 v24.19.0 및 정상 시작 문구 확인. 실제 계정/모델의 성공 값은 확인 보고로 단정하지 않는다. |
| 학생 화면 사전 검사 | 18단계 모의 DOM 27개 + 요청 흐름 3개, 19단계 29개 + 4개, 20단계 29개 + 4개 각각 통과한 작업 기록. 임시 모의 입력이며 실제 운영 호출·공식 판정이 아니다. |
| 21단계 현재 코드 검사(2026-12-23) | Node.js v24.24.0 작업 환경(Windows가 아닌 Linux)에서 `on-client`의 npm run check 통과. 이 환경의 버전은 Windows 공식 권장 버전과 다르다. |
| 21단계 현재 로컬 HTTP 검사(2026-12-23) | 별도 포트에서 제공 서버를 일반/예제 모드로 실행. 일반/예제 모두 루트 HTTP 200; 일반 /api/events HTTP 503 ENGINE_NOT_CONNECTED; 예제 /api/events HTTP 200, 예제 기록 1건. 두 모드 /api/vulnerabilities HTTP 200, not_configured·빈 목록. 외부 OSV 조회나 실제 AI 요청 없이 확인했다. 검사 후 서버 종료. |
| 현재 소스 검토 | 제공 코드에서 오류 분리, 세대 검사, 새 DOM 교체, 실제 효과 조건, exact semver와 OSV 승인 범위를 대조했다. 문서 작성 자체가 실제 기관 시스템 인증을 의미하지 않는다. |

**기다림(UNV) / 미확인 항목**

- 실제 SDP 개인 인증·본인 프로젝트 대응 및 운영 접근·XDR 기록·기기·세션 재조회.
- 실제 학생 계정으로 AI 앱 승인·모델 목록/유료 사건 설명의 전체 연결 결과. 공식 17~18단계 판정 통과와 실제 모델 실행 검증은 다르다.
- 실제 연동 시스템의 조치 권한·대상·확인 기한·집행 결과 및 원천 효과 재조회. 학생은 집행기 구축이나 권한 확보를 하지 않으며 시험 집행을 하지 않는다.
- 실제 설치 패키지와 승인된 공개 OSV 결과의 버전·취약점·조회 시각 대조. 조회 대상 설정이 없으면 not_configured가 정상이며, 이미 받은 모의 취약점 정보는 실제 발견 건수로 사용하지 않는다.
- 새 Windows 환경 전체 설치·실행·종료·재실행, 브라우저 키보드 동작의 누적 재현, 22단계 최종 검증. macOS/Linux의 공식 Windows 실행 도구·실제 native 연결은 지원을 확인하지 않았다. Linux HTTP 검사만 수행했다.

## 7. 학생 직접 확인 및 21단계 제출

1. 기존 작업을 보존한 뒤 새 PowerShell에서 2-1~2-3을 따라 실행한다. 정상 시작 문구와 실제 브라우저 주소를 확인한다. 실행하지 못했거나 연결 없음은 그대로 기록한다.
2. 보호 현황 → 업무 앱 → 보안 기록 순서로 메뉴를 확인한다. 데이터가 없는 경우 상태 안내가 비어 있거나 성공으로 보이지 않는지 확인한다. 실제 계정·정책·인증·설정을 변경하지 않는다.
3. 보호 현황의 설치 패키지 조회 결과가 학생 영역과 일치하는지 확인한다. 미설정이면 OSV 실제 대조는 미확인으로 남긴다. 실제 결과가 있다면 해당 조회 대상의 package-lock.json 버전과 대조한다.
4. 종료 후 다시 실행한다. 새 환경 재현 여부는 다음 단계의 기록으로 남기며 이 문서에서 완료를 미리 선언하지 않는다.

Git 최상위 폴더에서 다음 명령으로 현재 저장 상태와 제출용 커밋을 확인한다. 아래는 제출 안내이며 이 문서 작성만으로 공식 제출하지 않는다.

```powershell
git status
git log -1 --format="%H %s"
git rev-parse HEAD
```

21·22단계는 과제 화면에 저장소 주소와 40자리 커밋 해시를 직접 입력한다. 문서와 현재 학생 코드가 동일 커밋의 원문에 포함되어야 한다. 공개 저장소는 원문을 조회할 수 있는 커밋을 사용한다. 비공개 저장소는 공개로 바꾸지 않고 과제 화면에서 원문 전달 도구를 받아 프로젝트 외부에 해제하고 출력 폴더도 외부에 만든 다음, 해당 안내의 student-source-cli.mjs 명령에 실제 도구/출력 경로와 --commit 40자리 값을 지정한다. 생성된 JSON을 같은 단계에서 선택한다. 이 도구의 로컬 실행과 비공개 원문 전달은 이 작업에서 미확인이다. 서버의 AI는 커밋 원문을 읽고 판정하며 명령 실행이나 새 환경 재현을 인증하지 않는다.
