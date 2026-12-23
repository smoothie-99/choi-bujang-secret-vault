# 케셰브(Keshev) — 22단계 최종 인수인계 및 재현 기록

## 1. 버전과 재현 기준

- 저장소: https://github.com/smoothie-99/choi-bujang-secret-vault
- 기준 브랜치: main
- 재현에 사용한 21단계 기준 커밋: `f3958492f07e5512bf22fc0f11a38f51293cf79c` (21단계 저장점 #33).
- 학생 구현 파일: `on-client/student/extension.mjs`, Git blob `306656672b85831e481d9994a828154005122cfc`.
- 시작 틀: **0.2.22** (on-client/package.json). 릴리스 상태: **검증 중**. v1.0 또는 운영 인증을 선언하지 않는다.
- 본 22단계 변경은 학생 인수인계 문서와 README 안내만 추가한다. 제공 서버, public/app.js, 인증 설정, 기존 1~21단계 기능 및 성취 기록은 변경하지 않는다.
- 제출 커밋은 문서 반영 후 Git에서 `git rev-parse HEAD`로 확인한다. 문서 안에 자기 자신의 커밋 해시를 미리 넣을 수 없으므로 위 기준 커밋과 구분한다. 재현 이후 실행 코드가 변경되면 그 커밋으로 검사를 다시 해야 한다. 문서만 변경된 경우에도 최종 제출 커밋과 실행 기준의 차이를 확인한다.

## 2. 이동 가능한 구성과 실행

21단계 [학생용 실행 설명서와 구성도](STUDENT_RUNBOOK.md)를 기준으로 한다. 최상위 README, 기존 src/·xdr/와 on-client 전체를 같은 Git 저장소로 보존한다. on-client의 package.json, .env.example, .on-starter-manifest.json, src/, public/, student/, tools/, vendor/, docs/가 필요하다. on-client는 외부 npm 의존성과 자체 lock 파일이 없어 별도의 npm install이 필요 없다. 최상위 package-lock.json은 기존 자료실 프로젝트용이며 케셰브 자체의 설치 명령과 혼동하지 않는다. 실제 OSV 조회 대상은 제공 서버 운영 설정에 따라 달라진다.

환경: Windows PowerShell 실행 도구, Node.js 24.19.0 권장(package.json engines), npm, Git, 브라우저. 다른 PC에서는 Git과 지원 버전 Node를 먼저 준비한다. 로컬 절대경로는 예시일 뿐 필수 경로가 아니다. 기존 학생 PC의 압축 설치 Node 경로는 존재하는 경우에만 현재 PowerShell PATH에 추가한다. 비밀이나 인증 파일을 새 폴더로 복사하지 않는다.

### 새 Git 폴더에서 재현 (학생 직접 수행)

원래 저장소 최상위 PowerShell에서 작업 상태를 먼저 확인한다. 미커밋 파일이 있으면 보존하고 해결하기 전에는 pull하지 않는다. main에 최종 문서가 반영됐는지 확인한 뒤 아래를 실행한다.

```powershell
git status --short
git branch --show-current
git log -1 --format="%H %s"
$commit = (git rev-parse HEAD).Trim()
$repo = "https://github.com/smoothie-99/choi-bujang-secret-vault.git"
$original = (Get-Location).Path
$new = Join-Path (Split-Path -Parent $original) ("keshev-repro-" + (Get-Date -Format yyyyMMdd-HHmmss))
if (Test-Path $new) { throw "새 폴더가 이미 존재합니다." }
git clone $repo $new
if ($LASTEXITCODE -ne 0) { throw "clone 실패: Git 인증 및 연결 확인" }
Set-Location $new
git switch --detach $commit
if ($LASTEXITCODE -ne 0 -or (git rev-parse HEAD).Trim() -ne $commit) { throw "커밋 불일치" }
git status --short
git rev-parse HEAD
Set-Location on-client
node --version
npm --version
npm run check
```

비공개 저장소라면 기존 GitHub 인증을 사용한다. 원격 clone이 어려우면 같은 기준 커밋을 가진 원본 폴더를 `git clone --no-local $original $new`로 복제할 수 있다(새 경로로, 기존 폴더 유지). 이 경우 원격 clone 성공이라고 적지 않는다. Node 버전이 맞지 않으면 21단계 설명서의 런타임 준비 후 다시 확인한다.

기존 서버와 포트가 충돌하지 않게 별도 번호 5190을 사용한다(실제 기존 사용 여부를 확인). 실행 도구의 `-Port`, `-Demo` 옵션은 제공 코드에서 확인했다.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-alekov.ps1 -Port 5190 -Demo
```

브라우저 주소창에 `http://127.0.0.1:5190/`을 직접 입력한다. 추적 쿼리를 붙이지 않는다. 보호 현황·업무 앱·보안 기록을 확인한다. 예제 데이터에서 앱 선택 → 접근 요청, 기록 필터·상세, 학생 도움정보 복사, 설치 패키지 조회를 확인한다. 실제 AI 요청 및 보안 조치 실행은 하지 않는다. 미지원 조치 버튼이 없으면 정상이다. 예제 데이터는 실계정 결과가 아니다.

실행 창에서 Ctrl+C로 종료한다. 브라우저 새로고침으로 응답이 없는지 확인한다. 동일 명령으로 재실행한 뒤 브라우저를 확인하고 종료한다. 실제 계정 연결 확인이 필요한 경우 공식 실행 도구에서 -Demo만 제외하고 별도로 실행한다. 운영자 설정이 없으면 SDP 연결 없음 등이 정상이며, AI 승인이나 유료 설명을 반복할 필요가 없다. 학생은 원천 시스템의 설정·집행 권한을 만들지 않는다.

## 3. AI 작업 환경의 신규 폴더 재현 기록

확인 시간: 2026-12-23 14:22:14~14:22:35 KST 기준 원문·HTTP 점검, 직후 모의 검사. Linux 작업 환경 Node v24.24.0, npm 11.21.3, Git 2.56.1. Windows 권장 Node 버전과 다르므로 Windows 공식 실행 도구 검증을 대체하지 않는다.

1. GitHub 기준 커밋 트리에서 on-client의 모든 파일 77개를 비교했다. 로컬 파일의 Git blob 해시 77/77 일치, 누락/추가 0개. 직접 원격 Git 조회는 TLS 인증서 검증 오류로 실패했다(인증서 검증을 끄지 않았다). 따라서 전체 Git clone 성공이 아니라 **해시가 일치한 on-client 원문을 별도 빈 임시 폴더로 복사한 재현**이다.
2. 새 폴더의 on-client에서 `npm run check` 실행, exit 0. 런타임 외부 의존성 설치 없음.
3. 비밀 설정이나 원본 사용자 인증을 옮기지 않고 별도 포트 5193에서 Node로 `src/server.mjs --demo` 실행 → HTTP 응답 검사 → 종료 → 일반 모드 `src/server.mjs` 실행 → 종료 → 다시 demo 실행 → 검사 및 종료. 각 종료 뒤 연결 불가 확인. 브라우저 화면 또는 Windows PowerShell 실행 도구 확인은 하지 않았다.
4. 로컬 HTTP 요청의 관찰 결과:

| 요청 | 예제(demo) | 일반(원천 미연결) |
|---|---|---|
| GET /, /student/extension.mjs | 200 / 200 | 200 / 200 |
| GET /api/me, /api/devices, /api/sessions | 200; 기기 1, 세션 1 | 각 503 ENGINE_NOT_CONNECTED |
| GET /api/apps | 200, 예제 앱 3개 | 503 ENGINE_NOT_CONNECTED |
| POST /api/access | 200, library의 예제 allow, 이유·시각 존재 | 실행하지 않음 |
| GET /api/events | 200, event-01 1건 | 503 ENGINE_NOT_CONNECTED |
| GET /api/diagnostics | 200 DEMO_ONLY | 200 ENGINE_NOT_CONNECTED |
| GET /api/vulnerabilities | 200 not_configured | 200 not_configured |

재실행한 demo에서 같은 관찰 결과를 얻었다. 요청은 로컬 예제 및 미연결 조회만 수행했다. 실제 외부 AI/OSV 호출, 실제 보안 조치 요청은 하지 않았다.

## 4. 단계별 누적 기능·현재 검증 범위

모든 아래 AI 검사 결과는 위에서 동일성을 확인한 기준 커밋의 복사본 또는 그 원문 검토에서 얻었다. 이전 커밋의 공식 판정을 현재 운영 성공 증거로 합산하지 않았다. 확인 시각은 위 2026-12-23 14:22 KST 작업 시간대이다. 모의 DOM은 간단한 객체로 document.createElement·이벤트 콜백을 흉내 낸 검사이며 브라우저 DOM 및 접근성 전체 검증이 아니다.

| 단계 | 현재 원문과 확인 근거 | 결과 / 미확인 |
|---|---|---|
| 13 identity | 예제 me/devices/sessions HTTP 200, 모의 정상 사용자 → 오류 교체 및 이전 이름 제거 | 모의 통과. 실제 계정, 키보드 및 새 Windows UI 미확인 |
| 14 decision | 예제 access allow+이유+시각 HTTP 200, 모의 deny·error 구분 | 예제/모의 통과. 실제 접근 판정 미확인 |
| 15 events | 예제 event-01 HTTP 200 및 모의 상세 속성·빈 목록·오류 구분 | 예제/모의 통과. 필터 상호작용 및 실제 XDR 원천 미확인 |
| 16 status | HTTP diagnostics 모드 분리, 모의 도움정보 복사 버튼과 미지원 비활성 버튼 | 모의 통과. 실제 클립보드·자동 재요청 네트워크 확인 미실행 |
| 17 AI connection | 모의 test 표시·설명 미실행 안내·idle 초기화 | 모의 통과. 실제 사용자 계정·앱 승인·모델 응답 및 취소 미확인 |
| 18 explanation | 모의 현재 근거 연결 성공 및 다른 근거 ID 거부·성공 속성 없음 | 모의 통과. 실제 AI 사건 설명 미실행 |
| 19 action | 모의 pending과 succeeded(효과 미확인) → 결과 불명 구분 | 모의 통과. 실제 집행·권한·원천 결과 재조회 UNV |
| 20 vulnerabilities | HTTP not_configured 양 모드, 모의 미설정과 조회 실패 구분 | 미조회 상태 표시 모의 통과. 실제 설치 버전/OSV 대조 미확인 |
| 21 runbook | 원문 77개 해시 일치, 실행 명령과 경로·8개 함수 대조, 신규 폴더 HTTP 실행/종료 | Linux 부분 재현. 새 Windows 공식 실행 도구와 브라우저 미확인 |

## 5. 학생 직접 확인 기록 (최종 제출 전에 실제 관찰값 기록)

AI의 위 재현과 다른 증거이다. 기존 PC에서 13단계 화면 및 14단계 판정·이유·시각 확인, 이전 Windows 실행 로그는 과거 기록으로만 보존([21단계 실행 설명서](STUDENT_RUNBOOK.md)). 최종 커밋 재현으로 재사용하지 않는다.

| 기록 항목 | 학생 직접 확인 결과 |
|---|---|
| 최종 재현 커밋 40자리 / 브랜치 | 미확인 — 문서 반영 후 git rev-parse HEAD |
| 새 폴더 / 확인 시각(KST) / OS / Node / npm | 미확인 |
| 원래 폴더와 Git 기록 보존 / clone 일치 및 clean | 미확인 |
| npm run check / 실행 도구 / 브라우저 시작 | 미확인 |
| 13 보호 현황, 14 예제 접근 판정, 15 필터·상세 | 미확인 |
| 16 상태·도움정보 복사(비밀 없음) | 미확인 |
| 17 AI 점검 표시, 18 사건 설명 기본 안내, 19 미지원 조치 상태 | 미확인; 실제 AI/조치 요청은 하지 않음 |
| 20 패키지 조회 상태, 21 설명서 대조 | 미확인 |
| Ctrl+C 종료 / 접속 불가 / 재실행 / 최종 종료 | 미확인 |
| 실제 SDP / AI / OSV / 19단계 실집행 | 미확인 또는 UNV; 연결 설정 및 운영 권한 필요 |

학생이 직접 확인한 시각·실제 결과·근거(비밀 제거한 화면 문구, 터미널 출력 등)를 위 표에 기록한다. 실패·미실행은 그대로 둔다. 운영 연결이 없을 때 예제 시연만으로 성공이라고 주장하지 않는다. 문서 기록을 커밋한 뒤 최종 제출본과 재현 기준 사이의 차이가 문서뿐인지 확인한다. 실행 파일, 설정 설명, 의존성 등이 변경되면 새 기준에서 다시 재현한다.

## 6. 데이터 보존·백업·복원 계획

- Git 기록, 학생 코드, 공개 가능한 가상 fixture, README와 학생 문서는 원본을 유지하고 승인된 비공개 원격에 커밋한다. 복구 전 git status 및 커밋을 확인한다. 사용자 개인 자료·운영 서비스 데이터는 Git clone으로 백업되는 것이 아니다.
- 새 폴더 clone은 코드 복원용이다. 인증 파일·환경 비밀·기기 키, 실제 메모, 실제 접속/XDR 로그, 서버 DB 및 개인 자료는 제출/공개 저장소에 넣거나 다른 PC에 그대로 복사하지 않는다. 제공 .env.example만 설정 견본으로 사용한다.
- 기존 자료실의 DB와 실제 접근/XDR·AI 시스템 데이터는 각각 원천 시스템이 관리한다. 학생 로컬 앱은 조회/표시를 담당하고 운영 로그 전체 또는 과거 세션 전체를 저장하지 않는다. DB 백업은 담당자/소유자가 권한과 정책에 따라 암호화된 별도 저장소에 수행한다. 복원은 승인된 테스트 환경에서 원천 담당자가 검증한다. 이 작업에서 실제 DB 백업/복원은 하지 않았다.
- 코드 복원: 제출 커밋을 새 폴더로 clone → 지원 런타임 준비 → check → 예제 시작·종료 재현 → 필요시 담당자 안내에 따른 새 공식 계정 연결. 원래 작업을 덮어쓰거나 Git 이력을 강제로 초기화하지 않는다.
- Windows native 계정 연결 상태나 원격 권한을 복제하지 않으며 원천 시스템의 이용 허가가 없으면 미확인이다. 원문 공개나 제출 전 비밀값 검사와 결과 검토를 하고 발견 시 담당자와 폐기/교체 절차를 진행한다. 원문 JSON은 프로젝트 외부에 만들고 공개하지 않는다.

## 7. 최종 제출 및 지원 범위

22단계 원문 검토 수료와 운영 인증은 다르다. 실제 조치 집행 연결은 미완료(UNV)이며 보안 Agent는 검증 중 버전으로 유지한다. 유료 AI 요청, 실제 보안 조치, 외부 OSV 실조회, Windows 새 환경 재현을 임의로 성공 처리하지 않았다.

최상위 Git 폴더에서 변경 내용을 확인하고 학생 문서를 커밋한다. 문서 반영 후 `git rev-parse HEAD`로 동일 제출 커밋을 확인하고, 재현 기준과의 차이는 `git diff --name-only <재현기준커밋> HEAD`로 확인한다. 21·22단계는 포털에 저장소 URL과 40자리 커밋을 직접 입력한다. 비공개 저장소라면 공식 원문 전달 도구를 프로젝트 외부에 준비하고 과제 화면의 실제 경로 및 --commit 값으로 JSON을 생성한다. 같은 단계에 같은 커밋의 JSON을 첨부한다. 생성 도구는 커밋 파일만 읽으며 실행 검증이나 업로드를 대신하지 않는다. 공식 제출은 학생이 직접 수행한다.
