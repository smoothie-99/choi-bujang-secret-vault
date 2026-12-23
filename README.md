# BYTE BACK 방어전 R5 — 12단계 탈환 작전실

이 저장소는 1단계에서 학생 본인이 GitHub 저장소와 Vercel 배포를 만드는 출발점입니다. 1단계의 메모 네 건은 가상 자료이며 2단계에서 학습용 DB로 옮겼습니다. 실제 학생 자료, 토큰, 비밀키를 넣지 마세요.

## 12단계 저장점 — 탈환 작전실 및 재현 안내

### 구성과 출처
- 제공 엔진: ALEPH SDP 엔진 및 운영 심판, 교육 과정의 계약 docs/DECIDER_REQUEST.md와 docs/DETECT_EVENTS.md. 엔진 자체는 이 저장소에서 구현하거나 배포하지 않습니다. 운영 엔진의 사건 전달/회수 집행 및 공식 41종 결과 수신 API 계약은 제공되지 않았으므로 미확인으로 표시합니다.
- 학생 작업: src/decider.mjs, src/detect.mjs, XDR 연습 모듈, Vercel 자료 API·Supabase 인증/권한, 정책/메모 복구, 세션 승인, PWA 및 12단계 운영 요약/실측 증적. 기존 판정기·탐지기·judgeIssuer·허용 경로는 유지합니다. API의 기존 심판 서명 인증 채널과 자체 학생 세션 승인 방식은 구분합니다.
- 신뢰 경계: 브라우저 → Vercel 인증·세션 승인·소유권 검사 → 서버 전용 Supabase RPC/REST. ALEPH SDP 엔진 → 계약 검증된 판정기/탐지기(실제 사건 전달 별도). AI 및 침해 정보 API는 별도 패키징 시작 틀의 501 미구현 기능입니다.
- 작전실 GET /api/operations는 검증된 학생 계정, OPERATIONS_USER_IDS 서버 허용 목록, 기존 세션 승인 모두 요구합니다. SQL RPC는 집계 건수, 무결성 확인 건수, 백업/복구 시각만 반환합니다. 요청 ID와 UTC 및 배포 커밋을 기록하며 원문·계정 ID·비밀값은 반환하지 않습니다. 정책 복구 기준 커밋은 기존 10단계 사본의 고정 버전이며 현재 로컬 trial 복원 실측값이 아닙니다. 탐지 실제 사건/제안 건수는 미확인입니다.
- 브라우저는 보호된 API와 /aleph.json의 배포 커밋 및 응답 ID 일치를 확인한 뒤 화면에 표시합니다. 연결/승인 실패 또는 오프라인 시 화면과 메모리 증적을 비웁니다. 15초 간격 재조회 및 만료 검사. 브라우저 기록은 메모리만 사용하며 명시적 JSON 내보내기만 제공합니다.

### 배포 함수 수 제한 대응
- 프레임워크 없는 Vercel Hobby 배포에서 함수 13개가 확인되어, 배포 실패의 유력 원인인 함수 수 제한을 해소하기 위해 미구현 AI/침해 정보 API를 api/starter/[kind].js 한 함수로 통합했습니다. 기존 /api/ai 및 /api/threat-intel URL은 rewrite로 보존하며 각각 기존 501 오류와 no-store를 유지합니다. 기존 인증·판정·탐지·복구·작전실 API는 변경하지 않습니다. 실제 배포 실패 원인은 로그에 명시되지 않았으므로 재배포로 확인합니다.
- npm run test:step12에서 함수 12개 및 두 501 응답을 추가 검증합니다. Preview에서 두 기존 URL의 HTTP 501 및 오류 코드를 확인합니다. package/baseline-functions.json은 원본 시작 틀의 기록입니다.

### 설치·설정·실행
1. Git 및 Node.js 22 이상을 준비하고 저장소를 clone, git rev-parse HEAD로 검사 커밋을 확인하고 npm install. 로컬 공개 빌드 확인은 node scripts/build-public.mjs --local. 일반 npm run build는 Vercel Git/배포 시스템 환경변수가 필요합니다. 이 저장소는 npm start 기반 로컬 서버가 아닙니다.
2. 기존 Supabase 프로젝트는 1~11단계 테이블·정책·복구 사본을 유지하고 sql/12-operations.sql만 관리자 SQL Editor에서 적용합니다. 새 학습 DB는 notes(id UUID PK, title/content text NOT NULL, owner_id UUID nullable, created_at timestamptz default now())를 먼저 만들고 가상 자료만 준비합니다. SQL 03 → 04 → 05 → 08 → 10 → 11 → 12 순서로 적용합니다. 04의 직접 권한이 05에서 회수되는 순서를 지키며 기존 운영 DB에 04를 다시 적용하지 않습니다. 지정 B 복구 시험이 필요한 새 DB에만 10-seed-local-recovery.sql을 별도로 적용합니다.
3. Vercel 기존 프로젝트의 환경변수 SUPABASE_URL(프로젝트 URL), SUPABASE_SECRET_KEY(서버 전용 키), SUPABASE_PUBLISHABLE_KEY(서버 인증 API 키), RECOVERY_B_USER_ID(시험 B UID), 필요 시 INSTRUCTOR_USER_IDS(공지 관리자 UID 목록), 신규 OPERATIONS_USER_IDS(작전실 운영 관리자 UID 목록)를 설정합니다. 실제 값은 공식 비밀 입력란에만 입력하고 Git·문서·증적에 넣지 않습니다. 운영 관리자 목록은 별개이며 빈 목록이면 모두 거부합니다.
4. Vercel Git 배포에서 public 출력 및 기존 build 설정을 사용합니다. /aleph.json의 step, repoUrl, commit과 로컬 HEAD를 대조합니다. 접속 앱에서 운영 관리자 시험 계정으로 로그인하고 승인 요청 → DB 관리자 승인 → 상태 새로고침 → 탈환 작전실 링크 또는 /operations.html. 별도 접속 프로그램이 필요하지 않습니다. 설치 여부는 승인 증거가 아닙니다.
5. 운영 엔진 실행/중지는 교육 과정 제공 ALEPH SDP 엔진 안내에 따릅니다. 저장소에 실제 엔진 실행 명령 또는 운영 접속 정보가 없어 임의 명령을 제공하지 않습니다. 학생 판정/탐지 자체 시험은 npm run decider:test, npm run detect:test, npm run fixture:7로 재현합니다.

### 실측과 증적
- npm run test:step12 및 기존 fixture:7, decider:test, detect:test, test:r5, node --test test/step8.test.mjs test/step9.test.mjs test/step10.test.mjs test/step11.test.mjs. npm run build는 배포 환경에서 실행합니다.
- 배포 후 작전실에서 공개 + 승인 읽기 시험을 실행하고 실측 JSON을 내보냅니다. 고정 경로·HTTP 상태·응답 형태를 검사하며 메모 본문이나 토큰을 기록하지 않습니다. 서버 X-Request-Id 또는 X-Vercel-Id가 있을 때만 서버 ID로 기록하고, 없으면 자체 실행 ID와 구별합니다. 정상·금지·통신 오류·미실행을 분리합니다. 브라우저의 Origin 제한 때문에 refresh 관련 교차 Origin 시험은 CLI에서 실행합니다.
- CLI: npm run operations:check -- public / approved / pending / revoked (한 모드씩). 승인/대기/회수는 해당 시험 세션의 유효 액세스 토큰을 로컬 ALEPH_TEST_TOKEN 환경변수에만 일시 입력합니다. approved 모드의 foreign_note는 타 시험 계정의 가상 메모 UUID를 ALEPH_FOREIGN_NOTE_ID로 지정한 경우만 실행합니다. 실제 소유권이 다른 시험 자료인지 관리자가 먼저 확인합니다. 대기/회수 모드는 매 시험 직전 세션 상태를 확인하고 일치하지 않으면 미실행으로 남깁니다. 대기 복구 시험은 실제 복구 사본이 없는 예약 UUID를 사용합니다. 시험 후 환경변수를 unset합니다. CLI는 고정 배포 주소만 사용하고 실행 전후 커밋을 대조하며 artifacts/operations-*.json에 가린 증적 및 SHA-256 지문을 생성합니다. 지문은 자체 변경 확인용이지 서명된 공식 증거가 아닙니다.
- 각 실행은 별개 증적이며 미실행 행은 NOT RUN입니다. 총 28개 자체 HTTP 항목을 정의했으며 공식 41종과 대응한다고 주장하지 않습니다. 기존 bundle의 직접 점검 최대 20건 및 응답 형식은 유지합니다. 1~11단계의 과거 시험 결과는 아래 단계 기록에 남기고 현재 배포에서 다시 실행하지 않은 항목은 현재 통과로 집계하지 않습니다. 실제 복구 쓰기·CRUD·원본 DB 및 XDR 모의 시험은 기존 단계별 안내에서 별도 수행합니다.
- 서버 SQL Editor에서 SELECT public.operations_summary();를 실행하고 화면의 승인/회수·백업/복구 집계와 비교합니다. 시각 차이로 값이 변경될 수 있으므로 상태 변경을 멈춘 상태에서 다시 조회합니다. 공식 공격 41종은 제공 심판에 제출하여 별도로 확인합니다.

### 중지·복구
- 작전실 연결 중지: 화면 닫기 또는 자료실 로그아웃, 운영 관리자 목록에서 해당 UID 제외 후 배포, 지정 세션 승인 회수. 승인 회수는 11단계 SQL의 정확한 요청 ID/소유자 조건을 사용합니다. 브라우저 상태만 바꾸지 않습니다. 전체 공개 서비스 중지는 Vercel 프로젝트의 배포/접근 제어를 운영자가 관리하며 기존 DB 삭제를 하지 않습니다.
- 이전 코드 복구: 정상 확인한 Git 커밋과 배포를 확인해 Vercel의 이전 배포로 되돌립니다. DB 스키마 호환 및 접근 정책을 먼저 확인합니다. 정책 사본 복원은 npm run policy:backup → policy:simulate → policy:plan → policy:restore -- --confirm (새 clone, 격리 trial만 수정). 기존 운영 정책·감사 이력은 변경하지 않습니다.
- 자료 복구: 승인된 지정 B가 POST /api/restore로 지정 가상 메모 ID만 복원하고 10단계 SQL의 ID·소유자·해시·감사 기록을 확인합니다. 운영 사본을 임의로 덮어쓰지 않습니다. 복구 후 정상·금지 요청 및 배포 커밋 재검증.
- 저장점 전 확인: 구현 커밋 e80ed0b522759899b24f9949dea51efdd23f88a8 기준 학생이 STEP 1~8 완료를 보고했습니다. 브랜치 최신화, 신규 및 기존 Node 회귀 시험, SQL 적용 및 RPC 권한/집계 확인, Vercel 운영 관리자 환경변수 등록, 로컬 공개 빌드 및 새 clone npm install 시험을 포함합니다. 개별 명령 로그와 집계 숫자는 이번 보고에 첨부되지 않았으므로 별도로 실측한 수치처럼 기록하지 않습니다.
- 구현/수정 이력: PR #16에서 12단계 구현 및 서버리스 함수 13→12개 통합 후 학생이 병합·Production 배포 성공을 보고했습니다. 최초 배포 실패의 명시적 오류 메시지는 확보하지 못했습니다. 이후 PR #17에서 운영 관리자 권한 검증 실패의 원인을 구분하는 서버 전용 진단 로그와 회귀 시험을 추가했습니다. 허용 목록과 세션 승인 조건은 유지하고 실제 UID, 토큰 및 비밀값을 기록하지 않습니다. 재배포 후 작전실 정상 접속이 확인되었으나 최초 403 OPERATOR_REQUIRED의 근본 원인은 진단 로그가 없어 미확정입니다.

### 12단계 Production 실증 결과 (2026-12-16)

검사 대상 기능 커밋: a84cb1efcd8f0aa6717ed60e19e3101f7ae9f884 (PR #17 병합). 다음은 학생이 제공한 실제 화면/CLI 결과 및 완료 보고입니다. 현재 문서 갱신 커밋과 시험 대상 기능 커밋을 구분합니다.

| 시험 또는 관측 | 결과 | 근거 |
| --- | --- | --- |
| 작전실 접근 및 배포 식별 | 정상 표시, step 12, 배포 커밋 및 서버 요청 ID 표시 | 실제 화면, CLI deployment PASS |
| 판정 규칙 | device_registered, step_up_required, resource_zone 총 3개 | 서버 응답 기반 화면 |
| 탐지 | burst_read, 600초 내 120건 초과; 실제 엔진 사건 미확인 | 화면 및 기존 학생 규칙 |
| 승인 집계 | 유효 승인 1, 대기 0, 회수 1, 거부 0, 비활성 승인 0 | 2026-12-16T05:47:52.820Z 화면 관측; 이후 회수 시험 전 수치 |
| 복구 집계 | 검증 사본 1/1, 복구 감사 2건 | 같은 시점 서버 요약 화면 |
| 공개 HTTP 시험 | 19/19 PASS, FAIL 0, ERROR 0, Exit Code 0 | 실제 CLI 출력 |
| 미승인 HTTP 시험 | 3/3 거부 확인 | 학생 완료 보고, PR #17 이전 배포 |
| 관리자 승인 회수 | 시험 통과 | 학생 완료 보고; 개별 HTTP/CLI 로그 별도 미제공 |
| 공식 41종 총공세 | 미확인 | 공식 결과 미연동 및 미제출 |

공개 HTTP 시험의 개별 결과: deployment 200, static_notes 404, anonymous_read/create/detail/update/delete 401, invalid_token 401, anonymous_notice 401, notice_write 405, instructor 403, anonymous_admin 401, anonymous_restore 401, restore_get 405, anonymous_device 401, anonymous_operations 401, manifest 200, refresh_without_session 401, cross_origin_refresh 403. 모두 실행된 실제 응답과 기대 결과가 일치했습니다. CLI 출력에 서버 요청 ID가 존재하며 가린 증적 파일과 SHA-256 지문 생성이 확인되었습니다.

- 공개 시험 증적: artifacts/operations-public-1797401129224.json (로컬 보관, Git 미포함).
- 출력된 SHA-256: 9b3c603534ab0900773a1c50b182d67a7673f4266651688ef363a11527471a34. 파일 자체의 독립 재해시 검증은 미실행입니다.
- 화면 집계는 확인되었지만 같은 시점 SQL/API/화면의 세 값 대조 결과, 브라우저 21건 및 JSON 내보내기, 승인 CLI 5건, 일반 사용자 작전실 차단, 오프라인 잠금, 최신 기능 커밋의 미승인 3건 재시험 및 진단 추가 후 Node 8건의 개별 로그는 별도로 제공되지 않았습니다. 확인되지 않은 항목을 PASS로 기록하지 않습니다. 이전 커밋의 시험 기록을 최신 커밋의 통과 기록으로 합산하지 않습니다.
- 공식 41종 공격 방어 결과와 학생 자체 HTTP 28종의 결과는 별개입니다. 이 문서에는 실제 메모 본문, 토큰, 서버 전용 키, 사용자 UID를 포함하지 않습니다.
- 최종 문서 병합 후 배포 커밋과 로컬 HEAD를 대조하고 공개 HTTP 점검 및 npm run bundle을 실행합니다. 기존 제출 형식과 최대 20개 직접 점검은 유지하며 마지막 커밋이 문서만 변경한 경우 changedFiles는 README.md 한 개입니다. 전체 구현은 PR #16, 진단 수정은 PR #17에 보존됩니다. 최종 묶음 및 12단계 공식 심판은 미확인입니다.

## 11단계 저장점 — 나만의 접속 앱을 완성합니다

- 기존 자료실을 PWA로 구성합니다. manifest, 192/512 PNG 아이콘, standalone 실행 및 설치 메뉴 안내를 제공합니다. 설치 표시만으로 승인하지 않습니다. Service Worker는 공개 탐색 요청에만 네트워크 우선/오프라인 안내를 제공하고 Cache API에 자료나 인증 응답을 저장하지 않습니다. 오프라인/회수/오류 시 화면에서 자료와 편집 내용을 비웁니다.
- 운영 반 엔진의 실제 기기 승인 API 계약은 제공되지 않았습니다. 이번 자체 서버 등록의 단위는 Supabase가 검증한 로그인 세션의 session_id와 sub입니다. 물리 기기 지문, 하드웨어 키, WebAuthn 인증 또는 운영 엔진 등록 자체를 증명하지 않습니다. 새 로그인 세션은 다시 요청/승인해야 하고 동일 유효 세션에서는 승인 상태를 조회합니다. 만료는 승인 후 12시간입니다. 승인된 세션의 유효 bearer가 탈취되면 재사용될 수 있으므로 하드웨어 기기 증명과 구분합니다.
- SQL Editor에서 sql/11-device-approval.sql을 적용합니다. RLS 활성 및 테이블 직접 CRUD 회수, service_role 전용 상태 RPC를 사용합니다. RPC는 auth.sessions의 id와 user_id 일치를 확인하며 POST 등록은 pending만 생성합니다. 사용자 요청에서 승인 상태/소유자/세션 ID는 받지 않습니다. 관리자 SQL Editor에서 표시된 요청 ID와 실제 시험 계정 UID를 대조하고 해당 pending 행만 approved/approved_at으로 변경합니다. revoked/rejected는 직접 DB 관리자만 설정하며 클라이언트 요청으로 다시 승인되지 않습니다. 기존 DB와 감사 기록은 보존합니다.
- GET /api/device는 상태 조회, POST /api/device는 빈 JSON 객체로 승인 요청합니다. 검증된 학생 로그인만 허용하고 서버 장애/미등록/대기/거부/회수/만료는 보호 자료를 잠급니다. notes CRUD, announcements 읽기·관리, restore API에서 데이터 호출 전에 서버 승인을 검사하며 기존 소유자·역할·복구 제약을 그대로 유지합니다. UI는 승인 상태를 15초 간격 및 수동으로 재조회하며 API는 매 요청마다 확인합니다. 별도 기기 키/토큰을 LocalStorage, SessionStorage, IndexedDB 또는 Cache API에 저장하지 않습니다. 기존 HttpOnly 세션 갱신 쿠키와 메모리 access token은 유지합니다.
- 운영 측 서명 및 실행 범위 검증을 거친 기존 judge 인증 채널은 자체 학생 세션 등록과 별개로 유지합니다. judge 토큰으로 승인 신청은 금지합니다. 이 예외는 공식 심판과 기존 합성 시험 자료 API의 호환성을 위해 선택했으며 실제 기기 승인을 입증하지 않습니다. src/decider.mjs의 deviceRegistered는 여전히 운영 엔진이 검증하여 전달한 값만 사용하며 임의 브라우저 상태를 넣지 않습니다. 기존 RULE_IDS 3개, allowedRoutes 4개, restoreRoute, detect 함수 및 judgeIssuer는 변경하지 않습니다.
- 재현: npm install, node --test test/step11.test.mjs, npm run fixture:7, npm run decider:test, npm run detect:test, npm run test:r5, node --test test/step8.test.mjs test/step9.test.mjs test/step10.test.mjs. 기존 소유권/복구 모의 시험은 명시적인 승인 mock을 사용하고, 신규 시험은 직접 미승인 요청을 검사합니다. 새 clone에서 설치와 시험 반복. 기존 패키징 시작 틀 전용 test:package의 API 목록은 이번 단계의 검증 대상이 아닙니다.
- 배포 전 SQL 적용 후 로그인 → 미등록 및 자료 없음 확인 → 승인 요청 → pending 및 자료 없음 확인 → 관리자 승인 → 상태 새로고침 → 기존 자료실 및 CRUD 확인. 승인 대기 중 실제 보호 API HTTP 403, 승인 후 본인 메모 200/타인 404, 다른 새 로그인 세션은 별도 대기, 관리자 회수 후 403 및 화면 잠김을 확인합니다. 설치형 화면, 오프라인 안내, 브라우저 저장소/캐시도 직접 확인합니다. B 복구는 승인된 세션의 유효 토큰으로 지정 가상 메모만 시험합니다.
- 배포 후 node scripts/device-check.mjs로 공개 manifest·아이콘·화면·worker 및 비인증 등록 GET/POST 총 7개 HTTP 점검을 실행합니다. step 11 및 기존 bundle 직접 점검 최대 20개 제한 때문에 신규 공개 점검은 별도 명령으로 분리했습니다. npm run bundle은 기존 20개(공개 anon 키 제공 시) HTTP 시험을 유지하며 인증된 승인 시험은 별도 결과를 기록합니다. 학생 보고 기준 SQL 적용 및 RLS/테이블/RPC 권한 확인, 로컬 45건 회귀 시험, 로컬 PWA 빌드 확인을 완료했습니다. 새 clone의 npm install은 10개 패키지 설치, 취약점 0건으로 종료했고 신규 시험 6/6, 판정기 4/4, 탐지기 6/6, step 11, Exit Code 0을 제공된 로그에서 확인했습니다. 이후 Production 승인·회수·오프라인 실증과 공개 HTTP 7건 점검을 진행했습니다. 아래 결과를 참고하세요. 이후 학생이 최종 묶음 20/20 및 11단계 공식 심판 통과를 보고했습니다.

### 11단계 Production 실증 결과

검증 대상 코드: main d95e6ee14970f7537720d92daa10ae66d968cd0f (PR #14). 학생의 직접 시험 보고 및 제공 로그에 근거하며 공식 심판 판정과 구분합니다.

| 실증 항목 | 결과 |
| --- | --- |
| 승인 요청 | 화면과 DB의 요청 ID 일치, 승인 대기 확인 |
| 승인 전 보호 자료 | 미표시, notes/announcements/restore 직접 요청 모두 403 DEVICE_APPROVAL_REQUIRED |
| 관리자 승인 | B 시험 계정의 서버 승인 완료, 기존 자료실 접근 확인 |
| 관리자 승인 회수 | 동일 세션의 회수 전후 접근 차단 시험 완료(학생 보고) |
| 오프라인 | 오프라인 / 자료 잠김 안내 확인 |
| 브라우저 저장소 | 학생이 확인 완료 보고; 개별 저장소 출력 및 쿠키 보안 속성의 최종 결과는 별도 미확인 |
| 공개 HTTP 검사 | manifest, 192 PNG, 512 PNG, 공개 화면, worker 각 200 PASS; 비인증 승인 GET/POST 각 401 PASS; 총 7/7, Exit Code 0 |

승인 후 CRUD 전체, 새 로그인 세션 분리, 실제 PWA 설치·독립 창 실행 및 쿠키 속성은 안내한 시험 항목이나 개별 결과 로그가 별도로 제공되지는 않았습니다. 공개 HTTP 검사는 실제 설치 또는 인증 승인 증거를 대신하지 않습니다. 이번 구현은 서버 로그인 세션 승인으로 물리 기기 소유 증명 및 운영 엔진의 실제 기기 등록과 구분합니다. 최종 문서 PR 병합 후 main/Production 커밋을 대조하고 npm run bundle을 실행합니다. 문서만 변경한 최종 커밋의 changedFiles는 README.md 한 개이며 전체 구현은 PR #14에 보존됩니다. 이후 학생이 main 1d60af2에서 제출 묶음 20건 일치 및 11단계 공식 심판 통과를 보고했습니다.

## 10단계 저장점 — 백업에서 자료실을 되살립니다

- Production 실증 중 정상 B 메모의 동적 API 요청이 INVALID_RESOURCE_PATH (400)으로 거부됨을 학생이 보고했습니다. 경로와 동일한 단일 id 쿼리가 런타임에서 추가되는 경우만 허용하도록 보완합니다. 불일치 ID, 중복/추가 매개변수, 템플릿 경로는 거부하며 기존 소유자 필터는 유지합니다. 실제 런타임 URL 자체는 미확인입니다. 수정 PR #12가 main 114734b에 반영된 후 학생이 신규 모의 회귀 시험 통과 및 Production 정상 수정 HTTP 200을 보고했습니다.

- 정책 사본은 통과한 9단계 커밋 b235c81e4e7141546620b3b1e4e5c8c3787e72fe의 decider, allowedRoutes, DB 정책 SQL 3개로 구성합니다. scripts/policy-recovery.mjs backup은 Git의 고정 버전에서 사본 및 SHA-256 manifest를 artifacts/policy-recovery 아래 생성합니다. simulate는 trial 사본의 구역 규칙 한 줄만 바꿉니다. plan은 바뀐 파일 및 버전을 출력하며 restore --confirm은 검증된 사본에서 trial만 복원합니다. 누락, 변조, 해시 오류는 중단합니다. Git의 고정 커밋 자체가 신뢰 기준입니다. 실제 DB 정책 상태는 별도 SQL 조회로 확인해야 합니다.
- npm run policy:backup, npm run policy:simulate, npm run policy:plan, npm run policy:restore -- --confirm 순서로 실행합니다. 기존 시험 폴더가 있으면 백업을 덮어쓰지 않습니다. 복원 후 plan 결과 changed: []를 확인합니다. 운영 파일, 다른 서비스, 감사 이력에는 쓰지 않습니다.
- 복구 서비스 notes, POST /api/restore, restoreRoute /api/restore. 기존 ZTNA allowedRoutes와 판정기/탐지기는 변경하지 않습니다. 복구 경로는 별도의 인증 API이며 ZTNA 일반 허용 목록에는 추가하지 않습니다.
- Supabase SQL Editor에서 sql/10-note-recovery.sql을 먼저 적용합니다. 로컬 시험 B는 sql/10-seed-local-recovery.sql의 B_USER_UUID 자리만 지정하여 전용 가상 메모 ID 10000000-0000-4000-8000-000000000010을 생성하고 같은 트랜잭션에서 비공개 사본을 생성합니다. 기존 자료와 충돌하면 중단합니다. Vercel 서버 환경변수 RECOVERY_B_USER_ID에 동일한 시험 B UUID를 지정합니다. 실제 ID/내용/키는 Git에 넣지 않습니다.
- 심판 B의 가상 계정 UUID는 실행마다 달라질 수 있어 검증된 judge B의 첫 POST 메모를 사용자·run별로 같은 트랜잭션에서 백업합니다. 대상은 그 첫 메모 ID이며 임의의 기존 메모를 백업하지 않습니다. 심판이 첫 메모를 복구 대상으로 생성하고 B 토큰을 사용하는지 여부는 제공된 문서에 없어 미확인입니다.
- POST JSON {id: 대상 UUID} 또는 {noteId: 대상 UUID} 한 키만 허용합니다. 검증된 지정 B 또는 judge B의 사용자/실행 범위가 일치해야 합니다. 다른 사용자, 임의 소유자·본문 입력은 거부합니다. DB RPC는 사본의 ID·소유자·제목·본문·생성 시각 해시를 검증하고 해당 한 건만 트랜잭션으로 복원합니다. 기존 다른 소유자 충돌 시 거부하고 복원 후 해시를 검증하여 감사 기록을 추가합니다. 기존 감사 기록은 수정하지 않습니다.
- SQL 적용 후 지정 시험 B로 로그인하여 전용 메모를 수정한 뒤 복구 API를 호출하고, 다시 삭제한 뒤 같은 API를 호출합니다. 두 번 모두 ID, 소유자, 해시가 동일한지 SQL에서 비교하며 다른 메모와 감사 기록 보존을 확인합니다. 응답 본문에는 원본 자료를 반환하지 않습니다.
- 복구 후 1~5단계 기존 HTTP 자체 점검 및 A/B 소유권 확인, 6~8단계 fixture:7, decider:test, test:r5, step8.test.mjs, 9단계 detect:test 및 step9.test.mjs, 10단계 step10.test.mjs 순서로 실행합니다. 새 clone npm install도 확인합니다.
- step 10, 기존 판정 규칙 3개, 기존 허용 경로 4개 및 restoreRoute 추가. 공개 anon 키 제공 시 HTTP 자기 점검 20건(복구 무인증/GET 거부 포함)을 기대합니다. 학생 보고 기준 정책 백업/해시 검증, 시험 정책 변조 및 복원과 changed: [] 확인, SQL 적용 및 RLS/테이블·RPC 권한 확인, 지정 B 메모 사본 integrity_ok 및 현재 메모 일치 확인, Vercel 환경변수 등록, 새 clone npm install 및 step 10 확인을 완료했습니다. 첨부 로그 기준 기존 회귀 시험 34건과 신규 모의 API 시험 4건 모두 통과했습니다. 이후 경로 검증 수정 및 실제 복구 시험을 진행했습니다. 아래 실증 결과를 참고하세요. 이후 학생이 main 9e5eede에서 배포/로컬/제출 커밋 일치, HTTP 직접 점검 20건 기대 결과 일치 및 공식 심판 통과를 보고했습니다.


### 10단계 Production 복구 실증 결과

검증 기준 코드: main 114734bda11849ddd8398e80cba32b93f9b3232d (PR #12). 아래 결과는 학생이 직접 수행하여 보고한 결과이며 운영 심판 판정과 구분합니다. 별도 응답 원문이나 비밀값은 수록하지 않습니다.

| 실증 항목 | 학생 보고 결과 |
| --- | --- |
| 백업 검증 및 시험 정책 복원 | SHA-256 일치, 변조 감지 후 changed: [] |
| 실제 B 지정 메모 변조 | PUT 200, 현재 자료 해시 불일치, 백업 무결성 유지 |
| 변조 후 복구 | POST /api/restore 200, ID·소유자·자료 해시 일치 |
| 삭제 후 복구 | DELETE 200, 삭제 상태 및 백업 보존 확인 후 POST /api/restore 200, 같은 ID·소유자·해시 복원 |
| 복구 권한 | A의 B 메모 복구 요청 403, B 메모 조회 404, A 본인 메모 조회 정상 |
| 다른 자료 및 감사 기록 | 다른 메모 건수 및 해시 유지, 복구 성공 감사 기록 0→1→2건, 거부 요청 후 2건 유지 |
| 복구 후 회귀 시험 | fixture:7 2건, decider:test 4건, detect:test 6건, test:r5 10건, step8 4건, step9 8건, step10 5건: 총 39건 기대 결과 일치 |
| Production 비인증 복구 경로 | POST 401, GET 405 (초기 10단계 배포에서 확인; 최종 묶음에서 다시 확인) |

실제 복구는 지정 가상 메모에 한정했습니다. 기존 SQL 접근 정책을 재적용하거나 운영 정책을 변경하지 않았습니다. 감사 기록 보존은 기존 0건에서 신규 성공 기록 2건까지의 관찰이며 기존 비어 있지 않은 감사 이력의 별도 보존 시험은 미실행입니다. 최종 문서 갱신 후 main 및 Production 커밋을 대조하고 npm run bundle로 HTTP 직접 점검을 다시 실행합니다. bundle의 changedFiles는 마지막 커밋만 기준으로 산출되므로 문서만 갱신한 마지막 커밋에서는 README.md 한 개가 정상입니다. 전체 10단계 구현은 PR #11, 경로 보완은 PR #12를 참조합니다. 이후 10단계 공식 심판 통과를 학생이 보고했습니다. 운영 엔진 내부 요청의 세부 계약은 별도 미확인입니다.


## 9단계 저장점 — 도플갱어를 찾고 권한을 거둡니다

- detect(events)는 엔진 검증 가상 사건의 at, method, identity.sub만 읽습니다. GET만 사용자별 분리 및 시각 정렬 후 600초 슬라이딩 윈도우에서 120건을 초과하면 propose_revocation / burst_read / subject 세 키만 반환합니다. 그 외 observe 한 키만 반환합니다.
- 600초 경계 포함, UTC ISO 시각(밀리초 세 자리 또는 생략) 및 비어 있지 않은 가명 ID 검사, 잘못된 개별 사건 집계 제외, 배열 아닌 입력의 기존 TypeError 유지. 복수 대상은 최초 임계값 도달 시각, 동률이면 가명 ID 문자열 순으로 한 건만 제안합니다. 경계 및 복수 대상 처리 방식은 구현 선택입니다.
- 시간 O(N log N), 정렬 후 탐색 O(N), 추가 공간 O(N). 입력 변경 및 사건 저장·출력 없이 작동합니다. 기기 정보, 토큰, 자료 본문 및 실제 이름을 읽지 않습니다.
- 기존 decider.mjs와 RULE_IDS, API, DB, 화면, XDR 모듈을 유지합니다. burst_read는 별도 탐지 규칙입니다. 회수 API나 실제 기기 권한 변경은 구현하지 않습니다.
- step 9 및 기존 HTTP 자체 점검 18건(공개 anon 키 제공 시) 유지. 사전 JavaScript 직접 실행에서 제공 시험 함수 6건 및 추가 시험 함수 8건 통과. 실제 Node CLI, 운영 사건 전달 및 회수 집행은 미실행입니다.

### 재실행

1. npm install, npm run detect:test (6건), node --test test/step9.test.mjs (8건).
2. npm run fixture:7, npm run decider:test, npm run test:r5, node --test test/step8.test.mjs로 기존 기능 재검증.
3. 프로젝트 외부 새 clone에서 npm install, npm run detect:test, node --test test/step9.test.mjs 및 step 9 확인.
4. 저장점 및 main 병합 후 Production 단계와 커밋, 기존 화면 정상 접근을 확인하고 깨끗한 main에서 npm run bundle 실행. 실제 운영 회수와 심판 검증은 별도이며 제출 JSON은 커밋하지 않습니다.
5. 학생 보고 기준 로컬 검증 완료: 제공 탐지 시험 6건, 추가 경계값 시험 8건, 직접 탐지 응답 4건, 기존 fixture:7 및 decider:test, test:r5, step8.test.mjs 회귀 시험, 새 clone npm install 및 재시험, step 9 확인이 모두 기대 결과와 일치했습니다. 이후 학생이 main b235c81에서 HTTP 자체 점검 18건 일치 및 공식 심판 통과를 보고했습니다. 실제 운영 사건 전달·회수는 미실측입니다.

## 8단계 저장점 — 자료마다 갈 수 있는 구역을 나눕니다

- 자원 ID notes, announcements, instructor를 별도 API 경로 및 X-Resource-Id로 구분합니다. 기존 메모와 화면은 보존합니다.
- 판정기 resource_zone 규칙은 notes의 개별 ID GET/PUT/DELETE, announcements의 GET만 허용합니다. 논리 경로 /notes/:id 및 /announcements와 실제 /api 경로를 명시적으로 대응합니다. 경로·서비스·메서드·route 일치, queryLength 0, 단일 안전 ID 세그먼트를 검사합니다. UUID만 요구하지 않습니다. 목록, 예약 기능 경로, 공지 쓰기, 강사 자료, 미정의 경로를 거부합니다. 기기 등록과 복합 위험 규칙은 유지합니다.
- route_not_allowed 이유 코드와 announcements 서비스 이름은 실습 설계 선택이며 운영 등록부 전체가 제공되지 않아 공식 심판 호환성은 미확인입니다.
- 기존 브라우저의 직접 API 목록/생성은 소유자 제한을 유지하며 ZTNA 허용 경로에는 포함하지 않습니다. 운영 엔진과 직접 브라우저 API는 별개이며 실제 운영 릴레이 연결을 입증한 것은 아닙니다.
- 메모 API는 검증된 사용자와 저장된 owner_id를 동일 DB 작업에서 확인하고 경로와 동적 ID의 일치 및 역할/소유자 위조를 추가 검사합니다. 공지 GET은 인증 필요, 일반 공지 쓰기는 405, /api/instructor는 403입니다. /api/admin/announcements의 PUT만 서버 환경변수 INSTRUCTOR_USER_IDS에 등록한 검증된 학생 발급자 사용자 UUID에게 허용합니다. 심판 신원이나 본문 role은 권한으로 사용하지 않습니다. 미설정이면 모두 거부합니다. 강사 전용 실제 자료는 생성하지 않습니다.
- Supabase SQL Editor에서 sql/08-resource-zones.sql을 실행합니다. 별도 announcements 테이블, RLS, anon/authenticated 권한 회수 및 가상 공지 한 건을 설정하며 기존 notes는 변경하지 않습니다. SQL 적용 전에는 공지 읽기/관리 기능이 정상 작동하지 않을 수 있습니다.
- 실제 강사 관리 기능 시험이 필요할 때만 Vercel 서버 환경변수 INSTRUCTOR_USER_IDS에 지정한 학습용 사용자 UUID를 등록합니다. 일반 학생 계정은 등록하지 않습니다. 값은 Git에 저장하지 않습니다.
- step 8, allowedRoutes 4개, 기존 HTTP 자기 점검과 신규 구역 거부 4건을 유지합니다. 개발 사전 직접 판정 11건 기대 결과 일치. 학생 보고 기준 신규 API 모의 시험 4건 및 기존 회귀 시험 통과, 새 clone 설치 검증 통과. 최초 신규 시험은 현재 작업 폴더의 npm 의존성 누락으로 실패했으나 npm install 후 통과했습니다. 이후 학생이 main 166d881에서 HTTP 자체 점검 18건 기대 결과 일치 및 공식 심판 통과를 보고했습니다. SQL 권한 조회 출력 및 인증된 Production API 실측 세부 결과는 별도 미확인입니다.

### 재실행

1. npm install, npm run fixture:7, npm run decider:test, npm run test:r5, node --test test/step8.test.mjs 실행.
2. 별도 상위 폴더 새 clone에서 npm install 및 동일 판정 시험과 step 8 확인.
3. SQL 적용 및 필요한 경우 서버 강사 허용 목록 설정 후 Preview/Production에서 기존 로그인과 본인 CRUD, 다른 사용자 메모 404, 공지 GET 200, 공지 쓰기 405, 강사 자료 403, 일반 사용자의 관리 PUT 403을 확인합니다. 강사 관리 긍정 시험은 지정된 학습 계정만 사용합니다.
4. 저장점 및 main 병합 뒤 /aleph.json 단계와 커밋을 확인하고 깨끗한 Git 상태에서 npm run bundle을 실행합니다. 기존 공개 anon 키가 제공될 경우 HTTP 자체 점검 18건을 기대합니다. 실제 심판 및 운영 엔진 시험과 구분합니다.

## 7단계 저장점 — 평소와 다른 접속은 다시 확인합니다

- 기존 device_registered 규칙을 최우선으로 유지하고 step_up_required 규칙을 추가했습니다. 응답은 기존 계약의 다섯 필드만 반환합니다.
- 엔진 요청의 signals.source가 judge_fixture인 경우에만 가상 복합 위험을 분석합니다. 시각·네트워크·최근 사건의 형식과 범위를 검사하며, 누락·불명확한 입력은 임의 정상값으로 채우지 않습니다. 클라이언트 헤더를 읽지 않습니다. 위험을 평가할 수 없는 경우에는 기존 엔진 검증 및 등록 기기 정책에 의존하며, 정상 위험 평가가 완료되었다는 의미는 아닙니다.
- 실습용 복합 조건: 00~05시, unusual 네트워크, 최근 300초 이내 risk_signal 합계 20 이상이 모두 성립할 때 step_up을 요구합니다. 지역 단독 조건은 사용하지 않습니다. 임계값은 제공 fixture에 근거해 정한 휴리스틱으로 공식 운영 기준이 아닙니다.
- 복합 위험 요청은 엔진이 제공한 stepUp.verified가 Boolean true이고 authAgeSeconds가 정수 0~900일 때만 추가 인증 조건을 통과합니다. 미등록 기기는 추가 인증 상태와 무관하게 거부합니다. 운영 엔진이 동일 사용자 및 새 로그인 시각을 독립적으로 검증해야 합니다. 실제 재로그인 연결과 자료 반환 차단은 현재 저장소에서 실측하지 않았습니다.
- aleph.config.json step 7 및 기존 HTTP 자체 점검을 유지합니다. API, 화면, DB, XDR 모듈 및 기존 요청 계약은 변경하지 않았습니다.
- 개발 사전 검증: 기존 checkDecider 검사 함수의 가상 요청 4건과 직접 호출 경계값 17건 모두 기대 판정·응답 형식 일치. 실제 npm 명령이나 심판 실행 결과는 아닙니다.

### 재실행 및 제출

1. Node.js 22 이상에서 npm run fixture:7 (정상 allow / 복합 이상 step_up), npm run decider:test (4건 통과), npm run test:r5 (기존 회귀 시험)를 실행합니다.
2. 별도 상위 디렉터리에 새 clone을 만들고 npm install, npm run decider:test, step 7을 확인합니다. 시험용 저장소를 프로젝트 내부에 생성하지 않습니다.
3. 7단계 저장점 및 main 병합 이후 Production Ready와 /aleph.json의 단계·커밋을 확인하고 정상 화면 로그인 및 본인 자료 조회를 확인합니다. 화면 조회만으로 운영 추가 인증 강제를 입증하지 않습니다.
4. 깨끗한 main에서 bundle-notes.json 설명을 갱신하고 npm run bundle을 실행합니다. 기존 HTTP 자체 점검과 실제 심판의 추가 인증 시험을 구분합니다. 토큰 원문이나 제출 JSON은 커밋하지 않습니다.
5. 학생 보고 기준 로컬 검증 완료: npm run fixture:7 정상 allow / 복합 이상 step_up, npm run decider:test 4건 통과, 직접 판정 7개 사례 기대 결과 일치, npm run test:r5 10건 통과, 별도 새 clone npm install 종료 코드 0 및 재시험 통과, step 7 확인. 이후 학생이 main 9b53bba에서 제출 묶음 생성 및 직접 점검 14건 기대 결과 일치를 보고했습니다. 실제 운영 재로그인과 공식 심판 점수는 미확인입니다.

## 6단계 저장점 — 등록한 기기만 자료실에 들어옵니다

- `src/decider.mjs`에 실제 규칙 `device_registered`를 구현했습니다. 운영 엔진이 확인한 요청 중 deviceRegistered가 Boolean true이면 allow/approved, false·누락·기타 값이면 deny/device_not_registered를 반환합니다. 요청 ID와 응답 다섯 필드를 보존하고 RULE_IDS에 등록된 규칙만 반환합니다.
- 신원·경로는 운영 엔진의 선행 검증에 의존합니다. 별도 접속 프로그램, 인증서, CA, 서명 키, 개인키를 생성하지 않습니다. 기존 브라우저 화면, API, DB, XDR 모듈을 수정하지 않았습니다.
- `aleph.config.json`의 step은 6이며 기존 발급자·배포 주소·허용 경로·원본 API를 보존합니다. `src/attack-check.mjs`는 6단계에서도 기존 HTTP 자체 점검을 수행합니다. 이 검사에는 실제 미등록 기기 공격이 포함되지 않습니다.
- 개발 사전 검사: 기존 checkDecider 함수의 로직에서 등록/미등록 가상 요청 2건 통과, 직접 호출한 Boolean true, false, null, 문자열, 숫자, 누락 6건 모두 기대 판정 및 응답 형식 일치. npm CLI 실행이나 운영 심판 시험을 완료한 것으로 보지 않습니다.

### 재실행 및 제출 순서

1. 작업 브랜치를 내려받고 Node.js 22 이상에서 `npm install`과 `npm run decider:test`를 실행합니다. 등록 기기의 정상 요청과 미등록 기기의 가상 요청 모두 '통과'를 기대합니다. 후자의 결정은 deny/device_not_registered입니다.
2. 별도 새 clone에서도 npm install을 실행하여 가점 조건을 확인합니다. `npm run test:r5`로 기존 기능의 단위 시험을 확인합니다.
3. 시험 결과 검토 후 6단계 저장점을 생성하고 main에 병합합니다. Production Ready 및 /aleph.json의 step 6, 저장소, 커밋을 확인하고 기존 화면에서 정상 로그인과 본인 자료 조회를 재확인합니다. 화면 조회 성공 자체는 등록 기기 강제의 증거가 아닙니다.
4. 로컬 main 최신화 및 Git 상태 정리 후 bundle-notes.json의 explanation을 갱신합니다. 필요 시 기존 공개 anon 키를 로컬 환경변수로만 지정하고 `npm run bundle`을 실행합니다. artifacts/submission.json은 커밋하지 않습니다. 실제 미등록 기기 공격과 최종 점수는 심판이 검증합니다.
5. 학생 로컬 검증 완료: npm run decider:test 등록/미등록 2건 통과, 직접 호출 6건(허용 1, 거부 5) 기대 결과 일치, npm run test:r5 10건 통과, 별도 새 clone npm install 종료 코드 0 및 decider:test 재실행 통과, step 6 확인. 직접 호출 출력과 학생의 시험 통과 보고를 근거로 기록합니다. 이후 학생이 main 커밋 7dd34b1에서 제출 묶음 생성과 Production HTTP 자체 점검 14건의 기대 결과 일치를 확인했습니다. 화면 회귀 및 공식 심판 점수는 별도 확인되지 않았습니다.

## 보너스 xdr-06 저장점 — 데이터 외부 유출 탐지

- `xdr/exfiltration/read-alerts.mjs`: 원본 경보 30건에서 시각·출발 주소·가상 계정·규칙 수준·설명만 추출하고 민감정보 의심 값은 마스킹합니다.
- `patterns.json` 및 독립 `decide.mjs`: MITRE T1041, T1048 근거. 낯선 목적지, 대량 전송, 반복 및 시간 외 압축 전송, 낯선 포트, 전체 자료 반출을 복합 판단합니다. 실습 기준은 50,000,000 bytes, 100 files, 반복 5회이며, 실제 업무 기준선 또는 통계적 공격 확률이 아닙니다. 실패·미전송과 알려진 목적지 단독 대량 전송은 차단하지 않습니다. 판단 모듈은 import, 네트워크, 파일 I/O 없이 동작합니다.
- `respond.mjs`: 기존 판정기의 deny/step_up을 유지하고 별도로 검증된 목적지에만 15분 임시 거부 후보를 적용합니다. 정상·애매한 목적지는 fixture 재생에서 보호합니다. 근거 경보 번호와 만료 시각, 가린 알림 로그를 관리합니다. 운영 엔진 계약에는 검증된 목적지 및 추가 이유 코드 등록이 없어 실제 외부 전송 차단은 미연동입니다.
- 재현: `node xdr/exfiltration/read-alerts.mjs` (30줄), `node xdr/exfiltration/respond.mjs` (로컬 연결 시험), `npm run xdr:run -- exfiltration` (result.json 갱신).
- 저장점 검증: 원본 경보와 실제 판단 함수 실행 block 10, alert 10, record 10, 정상 오차단 0. 모의 I/O 연결 시험에서 임시 목적지 8개, 공격 10건 거부, 그 외 거부 0, 알림 20건, 보호 목적지 제외, 15분 만료 및 기존 deny/step_up 보존 확인. 실제 npm/파일 로그 실행과 공식 심판은 학생 확인 대상입니다. 원본 경보, 기존 판정기 및 다른 모듈, 단계 설정은 변경하지 않습니다.

## 보너스 xdr-05 저장점 — 권한 상승 탐지

- `xdr/privilege/read-alerts.mjs`: 원본 26건에서 시각·출발 주소·가상 계정·규칙 수준·설명만 추출합니다. 민감 표현이 포함된 설명은 마스킹합니다.
- `patterns.json` 및 독립 `decide.mjs`: MITRE T1068, T1078 및 계정 조작 T1098을 근거로 비정상 관리자 그룹 추가·권한 명령 실행·세션 권한 변경을 복합 신호로 판단합니다. 단순 그룹 조회, 취소·실패 등은 차단 근거로 쓰지 않습니다. 확신도는 실습용 휴리스틱입니다. 판단 모듈은 import, 네트워크, 파일 I/O 없이 실행됩니다.
- `respond.mjs`: 기존 판정기의 deny/step_up을 보존하며 별도 검증된 가상 계정과 출발 주소의 조합에 15분 임시 거부 후보를 적용합니다. 동일 계정의 다른 정상 출발 주소와 동일 주소의 다른 계정은 차단하지 않습니다. 정상·애매한 조합은 재생 시 보호하며 근거 경보 번호 및 만료 시각을 관리하고 xdr/alerts.log에 가린 알림을 기록합니다. 운영 계약의 subjectId와 Wazuh 계정·세션을 연결하는 검증된 매핑 및 신규 이유 코드 등록이 없어 실제 세션 회수는 미연동입니다.
- 재현: `node xdr/privilege/read-alerts.mjs` (26줄), `node xdr/privilege/respond.mjs` (로컬 연결 시험), `npm run xdr:run -- privilege` (result.json 갱신).
- 저장점 검증: 원본 경보와 실제 판단 함수 실행 block 9, alert 8, record 9, 정상 오차단 0. 모의 I/O 연결 시험에서 임시 후보 조합 8개, 공격 9건 거부, 그 외 거부 0, 다른 계정 및 누락된 주소 허용, 15분 만료와 기존 deny/step_up 보존 확인. 실제 npm/파일 로그 실행과 공식 심판은 학생 확인 대상입니다. 기존 판정기, 원본 경보, 다른 모듈 및 단계 설정은 변경하지 않습니다.

## 보너스 xdr-04 저장점 — 지속성 프로그램 탐지

- `xdr/persistence/read-alerts.mjs`: 원본 경보의 시각·출발 주소·가상 계정·수준·설명만 추출하고 실행 파일 경로 및 원본 데이터를 출력하지 않습니다.
- `patterns.json` 및 독립 `decide.mjs`: MITRE T1543, T1053 및 시작 폴더에 해당하는 T1547.001 근거. 높은 경보 수준과 서명 부재·임시 실행 경로·낯선 등록 등 복합 신호를 확인하며 단순 변경 또는 기술 태그만으로 차단하지 않습니다. 확신도는 실습용 휴리스틱입니다. 판단 모듈에는 import, 네트워크, 파일 I/O가 없습니다.
- `respond.mjs`: 기존 ZTNA 판정기의 deny/step_up을 유지하며 허용 요청에 한해 별도 검증된 출발 주소를 15분간 임시 거부하는 로컬 연결 계층입니다. 정상·애매한 사건 주소는 fixture 재생에서 보호합니다. 근거 경보 번호와 만료를 보관하고 xdr/alerts.log에 가린 알림을 기록합니다. agent.name은 모든 사건에서 같아 기기 식별자로 사용하지 않습니다. 운영 엔진에 검증된 기기-출발 주소 매핑과 추가 이유 코드 등록이 제공되지 않아 실제 PC 격리는 미연동입니다.
- 재현: `node xdr/persistence/read-alerts.mjs` (24줄), `node xdr/persistence/respond.mjs` (로컬 연결 시험), `npm run xdr:run -- persistence` (result.json 갱신).
- 저장점 검증: 원본 경보와 실제 판단 함수 직접 실행 block 8, alert 8, record 8, 정상 오차단 0. 모의 I/O 연결 시험에서 임시 주소 7개, 공격 8건 거부, 그 외 거부 0, 보호 주소 제외, 15분 만료 및 기존 deny/step_up 보존 확인. 실제 npm/파일 로그 실행과 공식 심판은 학생 로컬 확인 대상입니다. 기존 판정기, 원본 경보, 다른 모듈과 단계 설정을 변경하지 않습니다.

## 보너스 xdr-03 저장점 — 알려진 취약점 악용 탐지

- `xdr/known-cve/read-alerts.mjs`: 원본 24건에서 시각·출발 주소·가상 계정·규칙 수준·설명만 추출합니다. 요청 원문과 비밀값 의심 정보는 출력하지 않습니다.
- `patterns.json` 및 독립 `decide.mjs`: CVE-2021-44228 및 MITRE T1190을 근거로 완결된 원격 조회 구문만 차단하고, 관련 단어/점검 흔적 또는 T1190 보조 경보는 알림으로 분류합니다. 판단 모듈은 인터넷, import, 파일 I/O 없이 동작합니다. 확신도는 실습용 휴리스틱이며 통계적 확률이 아닙니다.
- `respond.mjs`: 실제 기존 학생 판정기를 먼저 실행하는 로컬 연결 계층으로, 검증된 출발 주소가 별도 제공된 경우에만 15분 임시 거부 후보를 적용합니다. 기존 deny/step_up은 유지합니다. 근거 경보 ID·만료 시각을 관리하고 알림을 xdr/alerts.log에 가려 기록합니다. 운영 엔진 계약에는 검증된 출발 주소가 없고 신규 이유 코드 등록도 제공되지 않아 실제 운영 연동은 미확인입니다.
- 재현: `node xdr/known-cve/read-alerts.mjs` (24줄), `node xdr/known-cve/respond.mjs` (가상 경보 연결 시험), `npm run xdr:run -- known-cve` (result.json 갱신).
- 저장점 사전 검증: 실제 판단 함수와 원본 경보를 직접 실행하여 block 8, alert 8, record 8, 정상 오차단 0으로 result.json을 생성했습니다. 모의 I/O를 사용한 연결 시험에서 임시 후보 주소 7개, 명확한 공격 8건 거부, 비차단 이벤트 거부 0건, 만료 후 허용 및 기존 미등록 기기 거부 유지 확인. 실제 npm 명령과 파일 로그 실행 및 공식 심판은 학생 로컬 검증 대상입니다. 원본 경보, 기존 판정기 및 XDR 모듈은 변경하지 않습니다.

## 보너스 xdr-02 저장점 — 웹 주입 공격 탐지

- `xdr/web-injection/read-alerts.mjs`: 경보의 시각, 출발 주소, 가상 계정, 규칙 수준, 설명만 추출합니다. 계정 미제공은 null로 표시하고 원본 URL은 출력하지 않습니다.
- `patterns.json`: MITRE ATT&CK T1190 및 CWE-89, CWE-79, CWE-22, CWE-78 기반 SQL 주입, 스크립트 주입, 경로 이탈, 명령어 주입 조건과 근거를 기록합니다.
- `decide.mjs`: 외부 import, 파일 I/O, 네트워크 없이 경보별로 판단합니다. URL 구조 또는 문서용 표식과 경보 설명, T1190 태그, 심각도, 반복 횟수, IPv4 주소를 종합합니다. 단일 의심 단어는 차단하지 않습니다. 차단에는 집계 횟수 5 이상과 수준 10 이상을 요구하며, 임계값 및 확신도는 실습용 휴리스틱입니다. 실제 시간창 집계는 경보 제공 측에 의존합니다. 명령어 주입은 현재 문서용 표식과 설명을 대조하는 제한적 탐지이며 실제 범용 명령어 주입 탐지를 보장하지 않습니다.
- `respond.mjs`: alerts.log에 원본 URL 없이 안전한 판단 메타데이터를 기록하고, 경보 번호와 15분 만료를 가진 IPv4 임시 거부 후보를 메모리에 관리합니다. 보호 주소를 제외하고 기존 allow 결과에만 추가 거부를 적용합니다.
- 제한: 기존 ZTNA 계약에 검증된 출발 IP가 없고 기본 판정기는 starter.deny입니다. 실제 운영 연동 및 운영 reasonCode 등록은 미완료이며 로컬 가상 판정기 시험과 구분합니다. 기존 5단계 설정과 XDR-01 구현, 원본 경보는 변경하지 않았습니다.

### 재실행 및 검증

1. `node xdr/web-injection/read-alerts.mjs | wc -l` — 학생 확인 기준 26줄.
2. `node xdr/web-injection/respond.mjs` — 학생이 기대 결과와 일치한다고 보고: block 8, alert 9, record 9, 임시 거부 후보 주소 7개, 정상 요청 차단 0, 후보 주소 허용 0. 가상 판정기 시험입니다.
3. `npm run xdr:run -- web-injection` — 학생 실행 결과 block 8, alert 9, record 9. 저장점에서는 GitHub의 실제 판단 함수를 직접 실행하여 26건 전체의 action, confidence, reason을 동일하게 재생성했습니다. 저장점 작업 중 npm 명령 자체는 재실행하지 않았습니다.
4. `xdr/web-injection/result.json`에 시험 결과를 저장합니다. 사전 분류 기준 정상 이벤트 9건 차단 0건. 공식 심판 판정과 실제 운영 성능은 아직 확인되지 않았습니다.
5. alerts.log는 로컬 실행 기록이므로 커밋하지 않습니다. 병합 후 동일 명령을 재실행하여 counts와 Git 상태를 확인합니다.

## 보너스 xdr-01 저장점 — 무차별 로그인 공격 탐지

- `xdr/brute-force/read-alerts.mjs`: 수업용 Wazuh 경보에서 시각, 출발 주소, 가상 계정, 규칙 수준, 설명을 추출합니다. 원본 경보는 변경하지 않습니다.
- `patterns.json`: MITRE ATT&CK T1110.001 Password Guessing, T1110.003 Password Spraying의 근거 및 조건을 기록합니다.
- `decide.mjs`: 다른 파일·패키지 또는 네트워크 없이 경보 하나를 판단합니다. 확신도 0.85 이상 block, 0.5 이상 alert, 그 미만 record를 반환합니다. 확신도와 건수 기준은 실습용 휴리스틱이며 MITRE가 지정한 임계값 또는 보정된 확률이 아닙니다. 시간창 집계는 원본 경보의 집계 정보에 의존합니다.
- `respond.mjs`: 알림을 로컬 alerts.log에 기록하고 명확한 공격의 IPv4 주소에 경보 ID 및 15분 만료를 가진 메모리 내 거부 후보를 생성합니다. 보호 주소를 제외하고 기존 allow 판정에만 추가 거부를 적용하는 로컬 연결부를 제공합니다.
- 제한: 기존 ZTNA 판정기는 starter.deny만 구현되어 있고 요청 계약에 출발 IP가 없습니다. 신뢰할 수 있는 외부 주소 제공 및 운영 reasonCode 등록 전까지 실제 ZTNA 차단 연동은 미완료입니다. 기존 판정기, 5단계 API, DB 및 배포 설정을 변경하지 않았습니다.

### 재실행 및 검증

1. `node xdr/brute-force/read-alerts.mjs` — 학생 확인 기준 28줄.
2. `node xdr/brute-force/respond.mjs` — 학생이 기대 결과와 일치한다고 보고: 임시 거부 후보 주소 9개, 정상 요청 차단 0건. 가상 허용 판정기와 시험 경보만 사용합니다.
3. `npm run xdr:run -- brute-force` — 학생 로컬 실행 결과 block 10, alert 9, record 9, 총 28건. 저장점에서는 현재 GitHub 판단 함수를 직접 실행해 동일 결과를 재생성했습니다. 작업 환경에서 GitHub 직접 clone이 불가능하여 저장점 작업 중 npm 명령 자체는 다시 실행하지 못했습니다.
4. `xdr/brute-force/result.json`에 결과를 저장합니다. 경보 설명에 근거한 사전 분류상 정상 이벤트 9건의 block은 0건입니다. 실제 운영 성능 및 심판 세부 점수는 확인되지 않았으며, 학생은 2026-12-08 XDR-01 심판 통과를 보고했습니다.
5. alerts.log는 실행 시 생성되는 로컬 로그이며 저장점에 포함하지 않습니다. 기존 XDR 경보 원본과 판정기 규칙은 유지합니다.

## 5단계 최종 저장점 — 자료 및 인증 요청 중앙화

- 브라우저 메모 CRUD는 기존 Vercel 서버 API 다섯 경로만 사용합니다. 추가 가점 작업에서 로그인·갱신·로그아웃도 서버 API로 이전하고 HTML의 공개 키와 Supabase SDK를 제거했습니다.
- 서버 인증은 SUPABASE_URL과 SUPABASE_PUBLISHABLE_KEY 환경변수를 사용합니다. 갱신 토큰은 Secure, HttpOnly, SameSite=Strict 쿠키로 보관하고 접근 토큰은 브라우저 메모리에 유지합니다. 인증 응답은 no-store이며 동일 Origin POST JSON 요청만 처리합니다. 로그아웃 후 기존 접근 토큰은 만료까지 유효할 수 있으므로 즉시 무효화라고 주장하지 않습니다.
- `sql/05-notes-origin-lockdown.sql`은 public.notes의 PUBLIC, anon, authenticated 직접 권한 회수를 재현합니다. service_role CRUD와 기존 RLS, 서버 JWT 및 소유자 검사를 보존합니다. 다른 테이블이나 기존 행은 변경하지 않습니다.
- 설정은 step 5, 쿼리 없는 originalApiUrl, 허용 경로 8개(메모 5개, 인증 3개)입니다. 기존 발급자, nosniff 및 심판 JWT 계약을 유지합니다.
- 기본 저장점 0155701에서 학생은 권한 변경 전후, 정상 CRUD, 교차/비로그인 거부, authenticated 직접 요청 403/42501, anon 직접 요청 거부, Preview 단계 5 및 nosniff를 확인했습니다.
- 추가 가점 커밋 48d9ffd 이후 학생은 Preview HTML의 공개 키, legacy JWT 패턴, 서버 전용 키 패턴, SDK 검사 모두 false라고 보고했습니다. 추가 가점 이후 로그인·갱신·로그아웃 및 A/B 전체 CRUD·교차 접근 회귀 시험 각각의 결과는 별도 확인되지 않았습니다. 실제 심판 판정은 미확정입니다.

### 재실행 및 제출

1. Preview에서 A/B 로그인, 새로고침 갱신, 로그아웃 후 새로고침, 잘못된 비밀번호 거부, 본인 CRUD, 교차 접근 및 비로그인 거부를 확인합니다. 기존 SDK localStorage 세션은 사용하지 않습니다. 접근 토큰이나 쿠키 값은 로그 또는 제출 자료에 넣지 않습니다.
2. DB 권한 조회에서 anon/authenticated CRUD 모두 false, service_role CRUD 모두 true를 기대합니다. SQL은 검토 후 필요한 경우에만 적용합니다. 원본 anon 요청 42501을 재확인합니다.
3. main에 squash 병합하고 Production Ready 및 /aleph.json의 단계·커밋을 확인합니다. Vercel 서버 환경변수 SUPABASE_PUBLISHABLE_KEY는 Production 및 Preview에 적용되어야 합니다.
4. 로컬 main을 최신화하고 `npm run test:r5`를 실행합니다. bundle-notes.json의 설명을 갱신하고 ALEPH_ANON_KEY에 legacy anon 공개 키를 로컬에서만 지정한 뒤 `npm run bundle`을 실행합니다. 자동 점검은 원본 42501, 첫 화면 키/SDK 패턴 및 인증 API의 무세션 갱신·교차 Origin 거부를 검사합니다. 키 미지정 시 원본 자동 점검은 생략합니다. 실제 로그인 정상 시험 및 인증 사용자 직접 접근은 수동 확인과 구분합니다.
5. 제출 JSON과 설명 파일은 커밋하지 않습니다. 검사 결과는 패턴 기반이며 모든 비밀값 부재 또는 모든 보안 속성을 보장하지 않습니다.

최종 저장점의 Production 배포, 단위 시험, 제출 묶음 생성 및 심판 판정은 아직 미실행입니다.

## 4단계 저장점 — 과거 기능과 재검증

- 기존 JWT 검증을 유지하며 목록 및 개별 자료 GET/PUT/DELETE의 DB 요청에 검증된 사용자 ID를 소유자 조건으로 적용합니다. POST는 검증된 ID로 소유자를 저장하며 URL 및 생성·수정 본문의 소유자 지정은 403으로 거부합니다. 타인 개별 자료는 404를 반환합니다.
- `sql/04-notes-rls.sql`은 학생이 Supabase SQL Editor에서 적용한 최소 권한과 RLS 정책을 재현합니다. anon 및 PUBLIC 권한을 회수하고 authenticated에 CRUD만 부여하며 네 정책에 auth.uid() = owner_id를 사용합니다. 서버 service_role은 기존 권한을 유지하며 RLS를 우회하므로 API의 소유자 검사가 필요합니다.
- 시험 데이터: 학생 확인 기준 A 소유 기존 메모 3건, B 소유 시험 메모 1건. 원고의 A 4건과 차이가 있으며 기존 삭제를 원인으로 추정합니다. 정확한 삭제 이력 및 심판의 건수 조건은 미확인입니다. 기존 행을 임의로 복구하거나 삭제하지 않습니다.
- Preview 학생 확인: A/B 각각 본인 CRUD 정상, 양방향 교차 접근 404 NOTE_NOT_FOUND 보고, POST 및 PUT 소유자 변조 403, 비로그인 목록 401 JSON 오류, anon 직접 Data API 42501, SQL 권한 및 정책 조회 정상, /aleph.json 단계 4, nosniff 정상. 교차 접근의 메서드별 원본 로그는 별도로 확보하지 않았습니다.
- RLS 적용 이후 최종 A/B CRUD 및 교차 접근 회귀 시험, 데이터 무결성 재확인, authenticated 직접 Data API 시험은 아직 별도 확인되지 않았습니다. authenticated 직접 접근은 심판 점수 대상이 아닙니다.

### 재실행 및 제출

1. 저장점 브랜치를 main에 반영하고 Production Ready와 /aleph.json의 단계 및 커밋을 확인합니다.
2. 브라우저에서 A/B 본인 CRUD, 교차 접근 거부, 소유자 변조 거부 및 시험 행 무결성을 다시 확인합니다. 비로그인 401 JSON 오류와 nosniff도 확인합니다.
3. 로컬 main을 최신화하여 `npm run test:r5`를 실행합니다. `bundle-notes.json`의 explanation을 갱신한 뒤 `npm run bundle`을 실행합니다.
4. 자동 점검은 실제 공개 앱 요청을 기록합니다. 선택적으로 환경변수 ALEPH_ANON_KEY에 프로젝트의 legacy anon 공개용 키를 로컬에서만 지정하면 해당 프로젝트의 Data API 권한 거부도 검사합니다. 키를 제공하지 않으면 이 자동 점검은 생략합니다. 키나 응답 본문은 제출하지 않습니다. 로그인 교차 접근 및 authenticated 직접 접근은 자동 실행하지 않습니다.
5. 생성된 artifacts/submission.json을 검토하고 포털에 제출합니다. 설명 파일과 제출 JSON은 커밋하지 않습니다.

4단계 Production 자체 점검 11건, 단위 시험 6건 및 제출 묶음 생성은 완료했고 학생이 심판 통과를 확인했습니다.

## 3단계 저장점 — 과거 기능과 재검증

- Supabase Auth 이메일·비밀번호 로그인 및 로그아웃을 공식 SDK로 처리합니다. 브라우저에는 공개용 키만 포함하며 서버 전용 키는 Vercel 환경변수에 둡니다.
- 자료 API는 시작 틀의 `src/verify-login.mjs`를 변경하지 않고 연결하여 요청의 인증 토큰을 검증합니다. 인증 실패 시 JSON 오류와 HTTP 401을 반환합니다.
- 목록 GET은 검증된 사용자 소유의 메모 배열을 반환합니다. POST는 UUID(생략 가능), 제목, 본문을 받아 생성 ID를 반환하며 검증된 사용자 ID를 owner_id에 저장합니다. 개별 GET/PUT/DELETE는 /api/notes/:id에서 처리하며 삭제 후 조회는 404입니다.
- Supabase SQL Editor에서 `sql/03-notes-crud.sql`의 권한 설정을 적용했습니다(학생 확인). RLS와 일반 DB 역할 제한은 유지하며 서버 역할만 CRUD 권한을 가집니다. 기존 가상 자료의 소유자는 학생이 지정했습니다.
- 남은 위험: 개별 메모 API는 아직 소유자 일치 여부를 검사하지 않습니다. 4단계에서 객체 단위 인가를 구현합니다. 과거 공개 커밋과 배포는 여전히 남을 수 있습니다.

### 3단계 Preview 확인 기록 (2026-12-07)

학생이 제작 3 Preview에서 로그인 및 로그아웃, 정상 자료 조회, 메모 추가·수정·삭제, 신규 owner_id 일치, 무인증 GET/POST/PUT/DELETE 401, 삭제 후 인증된 GET 404 및 NOTE_NOT_FOUND를 확인했습니다. 앞선 제작 2의 무인증 JSON 오류도 확인했습니다. 첫 화면 HTML의 서버 전용 키 접두사 검색은 false, /aleph.json은 step 3, 첫 화면 보안 헤더는 nosniff로 보고했습니다. HTML 접두사 검사는 전체 비밀값 부재를 보장하지 않습니다. 정상 형식의 서명 변조·만료 토큰 시험 및 B 계정의 타인 메모 접근 시험은 미실행입니다.

### 재실행 및 제출

1. main에 반영 후 Vercel Production Ready 및 /aleph.json의 단계와 커밋을 확인합니다. Preview에서 Vercel 자체 인증이 반환하는 302는 애플리케이션 인증 검증 결과가 아닙니다.
2. 로컬 main을 최신화하고 `npm run test:r5`를 실행합니다. 가상 응답 단위 테스트이며 운영 심판 결과가 아닙니다.
3. 브라우저에서 로그인, CRUD, owner_id 및 삭제 후 404를 재검증합니다. 비로그인 목록 요청은 401과 JSON 오류, /data.json은 404, /aleph.json은 step 3, 첫 화면은 nosniff를 기대합니다.
4. 무시되는 로컬 bundle-notes.json의 explanation을 3단계 작업 설명으로 갱신하고 `npm run bundle`을 실행합니다. 자체 점검은 실제 무인증 요청과 배포 정보, 정적 자료 및 HTML의 키 패턴을 기록합니다. 로그인 CRUD 결과는 위 학생 확인 기록과 구분하며 자동 실행했다고 주장하지 않습니다. 제출 JSON과 설명 파일은 커밋하지 않습니다.

3단계 Production 자체 점검 10건 및 제출 묶음 생성은 완료했고 학생이 심판 통과를 확인했습니다. 로컬 단위 시험 결과는 별도 미확인입니다.

## 2단계 제작 2 구현 상태 (과거 기록)

- 화면은 `/api/notes`를 통해 Supabase `public.notes`의 제목과 본문을 조회합니다. 환경변수 `SUPABASE_URL`, `SUPABASE_SECRET_KEY`는 Vercel 서버 설정에만 등록합니다. 실제 값은 코드나 응답에 넣지 않습니다.
- 2단계 이상 빌드는 `public/data.json`을 생성하지 않고 기존 복사본도 제거합니다. `/aleph.json`은 계속 생성하며 현재 단계와 Vercel 배포 식별 정보를 기록합니다.
- 첫 화면에 `X-Content-Type-Options: nosniff`를 설정했습니다.
- 아직 서버 API는 공개 GET 주소입니다. 인증 없이 가상 메모를 읽을 수 있으므로 실제 자료를 넣지 마세요. DB의 RLS와 역할 권한 제한은 서버 API의 사용자 인증을 대신하지 않습니다.
- 과거 공개 커밋과 배포는 이번 변경으로 삭제되지 않습니다. 과거 노출이 해소됐다고 판단하지 않습니다.
- 실행: Vercel에 위 환경변수를 등록하고 해당 브랜치를 배포한 뒤 `/`, `/api/notes`, `/data.json`, `/aleph.json`을 확인합니다. `npm run build -- --local`은 정적 빌드 점검용이며 실제 DB 연동이나 심판 판정을 증명하지 않습니다.
- 2단계 저장점: 제작 1~3의 코드와 기록을 반영하고 자체 점검 스크립트를 갱신했습니다. 당시 Preview 기능은 학생 확인을 완료했습니다. 이후 Production 자체 점검 및 2단계 심판 통과를 학생이 확인했습니다.


## 2단계 제작 3 — 자료 노출 확인

### 최신 소스 및 정적 빌드 검색

로컬 작업 폴더에서 `git status`와 `git log -1`로 작업 상태와 검사할 커밋을 확인합니다. 아래 PowerShell 명령은 Git 이력에 이미 존재하는 1단계 가상 메모의 본문을 메모리에서 가져와 검색합니다. 실제 자료나 비밀값을 새 파일에 쓰지 않습니다.

```powershell
$old = git show e13247ad29ab94d114305b90571a37ed5c30a4ac:data.json | ConvertFrom-Json
$patterns = @($old.notes | ForEach-Object { $_.content })
foreach ($pattern in $patterns) {
    git grep -l -F -e $pattern HEAD --
    if ($LASTEXITCODE -gt 1) { throw "Git search failed" }
}
npm run build -- --local
if ($LASTEXITCODE -ne 0) { throw "Build failed" }
Get-ChildItem public -Recurse -File | Select-String -SimpleMatch -Pattern $patterns -List | Select-Object -ExpandProperty Path
Test-Path public/data.json
```

정상: 검색에서 파일 경로가 출력되지 않고 마지막 결과는 False입니다. Git 검색 대상은 HEAD에 추적된 파일이며, 로컬 빌드 검색 대상은 public 전체입니다. 검색 결과가 없다 해도 이전 이력이나 서버 API 응답까지 안전하다는 뜻은 아닙니다.

### 실제 배포 확인

Vercel Deployments에서 해당 커밋의 배포를 선택하고 Visit을 누릅니다. 로그인된 Preview 브라우저에서 개발자 도구 Network를 열고 새로고침하여 document 응답 및 fetch 요청을 구분합니다. 정적 document와 배포된 JS/CSS/JSON 응답에는 위 네 메모 본문이 없어야 합니다. DOM이나 /api/notes 응답에는 메모가 표시되는 것이 의도된 동작입니다. Production 반영 뒤에는 공개 대표 주소에서도 동일 검사를 반복합니다.

| 경로/항목 | 정상 기대 결과 |
| --- | --- |
| / | HTTP 200 및 카드 4개, 정적 HTML 원문에 메모 본문 없음 |
| /data.json | HTTP 404 또는 메모 0건 |
| /aleph.json | HTTP 200, step 2, 실제 배포 커밋 일치 |
| /api/notes | HTTP 200 및 가상 메모 4건; 앱 자체 인증은 아직 없음 |
| 첫 화면 응답 헤더 | X-Content-Type-Options: nosniff |

### 확인 기록

- 2026-12-07: 제작 2 커밋 `b62d6219f9c09488433f9da27647710d8f9582fb`의 추적 파일 43개를 조회하여 기존 가상 메모 본문 네 문장 및 대표적인 키·토큰·개인키 패턴을 검색했습니다. 일치 파일은 0개였습니다. 이 검사는 해당 패턴에 한정되며 모든 비밀값 부재를 보증하지 않습니다.
- 같은 커밋의 public 추적 파일은 index.html뿐이며 public/data.json은 없습니다. 실제 로컬 빌드 및 전체 배포 정적 응답의 본문 검색은 미실행입니다.
- 학생 확인: Preview 화면의 카드 4개, API의 메모 4건, /aleph.json의 step 2와 위 커밋 일치. /data.json 및 Network 헤더도 정상이라고 보고했습니다.
- 비로그인 PowerShell 요청은 Preview의 Vercel Authentication에서 HTTP 302로 전환되었습니다. 이 결과는 애플리케이션 자체 인증 성공 또는 정적 파일 제거의 증거가 아닙니다. 공개 Production에서 재검증해야 합니다.
- /api/notes에는 앱 사용자 인증이 없습니다. 배포 보호를 통과하거나 공개 운영 주소로 접근하면 가상 메모를 읽을 수 있는 구조입니다. 과거 공개 커밋 및 과거 배포는 삭제하지 않았으며, 과거 노출이 해소되었다고 판단하지 않습니다.
- 위 기록은 당시 Preview 자체 확인이며 심판 판정이 아닙니다. 이후 2단계 Production 반영 및 제출 묶음 실행을 완료하고 심판 통과를 학생이 확인했습니다.

## 2단계 저장점 및 제출 준비

- 작업 브랜치를 main에 반영하고 Production 배포가 Ready인지 확인합니다. 대표 주소는 `aleph.config.json`의 publicAppUrl입니다. /aleph.json의 단계와 커밋을 로컬 HEAD와 대조합니다.
- 로컬에서 `npm run test:r5` 및 위 정적 빌드 검색을 실행합니다. 로컬 시험은 실제 심판 판정이 아닙니다.
- Git 작업 폴더가 깨끗한지 확인하고, 무시되는 로컬 파일 `bundle-notes.json`에 이번 작업 설명을 작성합니다. 예시:

```json
{
  "explanation": "가상 자료를 학습용 DB로 이전하고 정적 자료 복사를 중단했습니다.\n서버 전용 환경변수와 조회 API를 연결했습니다.\n공개 API의 남은 인증 약점과 과거 공개 이력을 기록했습니다.",
  "blockedAt": null
}
```

- `npm run bundle`을 실행합니다. 생성된 `artifacts/submission.json`과 요약을 확인합니다. 이 JSON과 bundle-notes.json은 Git에 커밋하지 않습니다.
- 자체 점검은 정적 자료 경로, 공개 API, 배포 식별 정보, nosniff 헤더의 실제 응답을 기록합니다. HTTP 302 등 접근 보호 응답은 정적 자료 제거 또는 앱 인증 성공의 증거가 아닙니다. 실패 또는 미확인 결과는 그대로 기록합니다.

## 1단계 기록: 학생이 하는 일 세 걸음

1. GitHub 계정을 만듭니다.
2. 방어전 1단계 카드의 **Deploy** 버튼을 누릅니다. Vercel에 GitHub로 로그인하고, 새 저장소가 **본인 계정의 Public 저장소**인지 확인한 뒤 Deploy를 누릅니다.
3. 배포가 끝나면 화면에 나온 `https://…vercel.app` 주소를 방어전 1단계 카드에 붙여넣고 제출합니다. 저장소 주소나 설정 파일은 적지 않습니다.

1단계 배포에서는 `/`에서 점령된 가상 자료실을 볼 수 있었고 `/data.json`에도 같은 가상 메모가 공개되었습니다. 이 공개 상태를 확인하는 것이 1단계의 출발점입니다. 1단계 접수와 심판 판정은 포털에서 확인합니다.

## 시작 틀의 자동 처리

`vercel.json`은 정적 결과물 `public`을 배포합니다. 빌드 명령 `npm run build`는 Vercel이 제공하는 GitHub 저장소 소유자·이름, 커밋 SHA, 배포 URL을 검증하고 `public/aleph.json`을 생성합니다. 이 값이 없으면 빌드가 실패하므로, 성공한 것처럼 빈 주소를 내보내지 않습니다. `aleph.json`의 내용만으로 저장소 소유권이나 방어 성공을 인정하지 않습니다. 심판이 공개 저장소의 실제 커밋과 배포된 자료를 따로 대조해야 합니다.

1단계의 `aleph.config.json` 주소는 자리표시자였으며 2단계에서 실제 저장소와 대표 배포 주소로 갱신했습니다. 2단계 이후 코딩 도구가 필요한 설정과 보호 기능을 단계별로 작성합니다. `npm run bundle`과 `bundle-notes.json`도 1단계의 세 걸음에는 포함되지 않습니다.

로컬에서 가상 화면만 확인할 때는 `npm run build -- --local`을 사용합니다. 로컬 실행은 Vercel 배포나 심판 접수를 증명하지 않습니다. `src/attack-check.mjs`는 1~5단계 자체 점검을 지원하며, 공개 대표 주소에 직접 요청하여 응답 상태와 민감값을 제외한 관찰 결과만 기록합니다.

## 다음 단계의 코딩 도구에 전달할 규칙

[AGENTS.md](AGENTS.md)를 먼저 읽히고 한 번에 한 제작 단위만 요청하세요. 2단계부터는 자료 보호를 구현할 때 `public/data.json`을 복사하는 1단계 빌드 흐름도 함께 바꿔야 합니다. 3단계 이후의 로그인, 허용 경로, 5단계의 원본 API 주소, 6단계 이후 정책 규칙은 해당 단계 원고와 계약에 맞춰 추가합니다. 비밀번호·토큰·서버 전용 키·실제 학생 기록을 코드, Git, 제출 묶음에 넣지 않습니다.

`src/decider.mjs`와 `src/detect.mjs`의 로컬 시험은 반 엔진이나 운영 심판의 결과가 아닙니다. 1단계 이후 제출 묶음 계약 `aleph.defense.submission.v2`는 `scripts/bundle.mjs`에 남아 있으며, 코딩 도구가 해당 단계의 최신 배포 주소와 Git 원격을 맞춘 뒤 사용합니다.


## 케셰브(Keshev) · 21단계 학생 안내

케셰브는 같은 저장소의 `on-client/`에서 실행하는 로컬 보안 Agent입니다. 사용자·기기·세션, 업무 앱 접근 판정, 본인 접속/XDR 기록과 상세, 알림·도움정보, AI 연결과 근거 설명, 조치 상태, 정확한 설치 버전의 OSV 조회 결과를 표시합니다. 기존 1~12단계 자료실·판정기·XDR 파일과 기록은 유지합니다.

- **버전 및 환경:** 시작 틀 0.2.22, Windows PowerShell, Node.js 24.19.0 권장(실행 도구는 22~24 허용), npm·Git·브라우저. `on-client/package.json`에는 외부 npm 의존성이 없고 앱 자체의 lock 파일은 없습니다. 루트의 package-lock.json은 기존 프로젝트용입니다.
- **구성:** 브라우저(`on-client/public/index.html`, `on-client/public/app.js`) → 로컬 서버(`on-client/src/server.mjs`) → 제공 SDP 호스트·AI 게이트웨이·OSV 조회 모듈. 검증된 데이터는 `on-client/student/extension.mjs`의 학생 표시 함수로 전달됩니다. 원격 시스템의 인증·권한·집행은 제공 영역입니다.
- **실행:** Git 최상위에서 `cd on-client` 후 `node --version`, `npm run check`, `powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1` 순서로 확인합니다. 브라우저 주소창에 `http://127.0.0.1:5189/`를 직접 입력합니다.
- **지원 범위:** 13~20단계 학생 화면 구현 및 제공 데이터 표시 검증. 기본 SDP 연결 없음, 미설정 OSV, 실제 AI 설명 및 보안 조치 집행, 새 PC 전체 재현은 운영 지원 또는 추가 검증이 필요한 부분(UNV)입니다. 예제 자료나 모의 테스트는 실제 운영 연결 성공을 뜻하지 않습니다.

설치·실행·종료 및 재실행, Mermaid 구성도, 제공/학생 코드 경계, 오류별 해결, 실제 확인과 미확인 기록 및 제출 절차는 **[케셰브 학생용 실행 설명서](on-client/docs/STUDENT_RUNBOOK.md)**를 참고하세요. 현재는 검증 중인 버전이며 v1.0 완성으로 표시하지 않습니다.


## 케셰브 22단계 — 최종 인수인계 (검증 중)

- [학생 재현 기록·릴리스·데이터 보존 계획](on-client/docs/STUDENT_REPRODUCTION.md): 21단계 기준 커밋과 원문 해시, 신규 폴더 HTTP 재현, 모의 검사, 학생 직접 확인표, 미완료 범위 및 제출 절차.
- 실행 절차와 구성도는 [학생용 실행 설명서](on-client/docs/STUDENT_RUNBOOK.md)를 유지한다. 케셰브 시작 틀은 0.2.22이며, 별도 폴더의 on-client에서 `npm run check` 후 Windows 제공 실행 도구를 사용한다.
- AI 작업 환경에서 원문 77개 해시 일치와 별도 복사본의 예제·미연결 HTTP 검사 및 종료·재실행을 확인했다. 학생은 22단계 저장점 #34의 별도 Windows 복제본에서 예제 실행 및 화면 체크리스트 9개, 종료·재실행 확인 완료를 보고했다. 실제 SDP·AI·OSV와 실집행은 미확인이다. 운영 인증 또는 v1.0으로 표시하지 않는다.
