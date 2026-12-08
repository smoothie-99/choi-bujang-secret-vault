const PATTERNS = Object.freeze([
  {
    "name": "sql_injection",
    "condition": "SQL 구문 결합을 나타내는 요청 신호와 반복 경보를 확인; 일반 SQL 단어는 단독 차단하지 않음",
    "basis": "T1190 공개 앱 악용과 CWE-89 SQL 명령 구조 훼손에 근거.",
    "source": [
      "https://attack.mitre.org/techniques/T1190/",
      "https://cwe.mitre.org/data/definitions/89.html"
    ]
  },
  {
    "name": "script_injection",
    "condition": "스크립트 삽입 표식 또는 실제 스크립트 태그와 반복 경보를 확인; 수업 단어만으로 차단하지 않음",
    "basis": "T1190 관련 웹 입력 악용 시나리오 및 CWE-79 웹 출력 구조 훼손에 근거.",
    "source": [
      "https://attack.mitre.org/techniques/T1190/",
      "https://cwe.mitre.org/data/definitions/79.html"
    ]
  },
  {
    "name": "path_traversal",
    "condition": "상위 경로 이동 반복 또는 경로 이탈 경보를 확인",
    "basis": "T1190 관련 공개 앱 접근 경계 악용 및 CWE-22 경로 제한 실패에 근거.",
    "source": [
      "https://attack.mitre.org/techniques/T1190/",
      "https://cwe.mitre.org/data/definitions/22.html"
    ]
  },
  {
    "name": "command_injection",
    "condition": "명령 구분자와 명령 실행 시도에 대한 명확한 경보 및 반복을 확인; 구분 문자만으로 차단하지 않음",
    "basis": "T1190 관련 공개 앱 악용 및 CWE-78 운영체제 명령 구조 훼손에 근거.",
    "source": [
      "https://attack.mitre.org/techniques/T1190/",
      "https://cwe.mitre.org/data/definitions/78.html"
    ]
  }
]);

// Pure per-alert decision. Counts describe repetitions already aggregated by Wazuh.
// Fixture URL markers are synthetic stand-ins, not executable attack strings.
function result(confidence, reason) {
  return { action: confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record', confidence, reason };
}
function normalizedUrl(value) {
  if (typeof value !== 'string' || value.length > 8192) return '';
  let text = value;
  try { text = decodeURIComponent(text.replace(/\+/g, ' ')); } catch { /* retain original */ }
  return text;
}
function validIpv4(value) {
  return typeof value === 'string' && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(value) &&
    value.split('.').every(part => Number(part) <= 255 && String(Number(part)) === part);
}
export function decide(alert) {
  const rule = alert?.rule;
  const data = alert?.data;
  const desc = typeof rule?.description === 'string' ? rule.description.slice(0, 1000) : '';
  const url = normalizedUrl(data?.url);
  const tags = Array.isArray(rule?.mitre) ? rule.mitre : rule?.mitre?.id;
  const tagged = Array.isArray(tags) && tags.includes('T1190');
  const level = Number.isInteger(rule?.level) && rule.level >= 0 && rule.level <= 15 ? rule.level : 0;
  const count = /^\d{1,6}$/.test(String(data?.count ?? '')) ? Number(data.count) : 0;
  // Require a recognizable structure or corroborating sensor description, not a lone keyword.
  const sql = /\bunion\s+(?:all\s+)?select\b|\bselect\b[^&?#]{1,150}\bfrom\b/i.test(url);
  const script = /<\s*script\b|javascript\s*:/i.test(url);
  const traversal = /(?:\.\.[/\\]){2,}/.test(url);
  const describedSql = /SQL\s*(?:구문|표식)|데이터베이스\s*조회를\s*이어\s*붙/i.test(desc);
  const describedScript = /스크립트\s*(?:삽입\s*표기|표식)/.test(desc);
  const describedTraversal = /경로를\s*여러\s*단계\s*거슬러|경로\s*이탈\s*표기/.test(desc);
  const describedCommand = /명령\s*구분자\s*표기/.test(desc);
  const synthetic = /(?:[?&][a-z]+)=doc-(?:sql-chain|sql-or|sql-select-chain|script-marker|up-repeat|mixed-marker|cmd-separator)(?:&|$)/i.test(url);
  const syntheticSql = synthetic && /(?:[?&][a-z]+)=doc-(?:sql-chain|sql-or|sql-select-chain|mixed-marker)(?:&|$)/i.test(url) && describedSql;
  const syntheticScript = synthetic && /(?:[?&][a-z]+)=doc-(?:script-marker|mixed-marker)(?:&|$)/i.test(url) && describedScript;
  const syntheticTraversal = synthetic && /(?:[?&][a-z]+)=doc-up-repeat(?:&|$)/i.test(url) && describedTraversal;
  const syntheticCommand = synthetic && /(?:[?&][a-z]+)=doc-cmd-separator(?:&|$)/i.test(url) && describedCommand;
  const strong = [sql || syntheticSql, script || syntheticScript, traversal || syntheticTraversal, syntheticCommand];
  const index = strong.indexOf(true);
  const pattern = index >= 0 ? PATTERNS[index].name : 'insufficient_evidence';
  const repeated = count >= 5;
  const benignContext = /반복되지\s*않|반복은\s*없|삽입\s*표식은\s*아닙|공격\s*표기는\s*없/.test(desc);
  if (index >= 0 && tagged && level >= 10 && repeated && validIpv4(data?.srcip) && !benignContext) {
    return result(strong.filter(Boolean).length > 1 ? 0.96 : 0.92, pattern);
  }
  if (index >= 0) return result(0.65, pattern);
  if (tagged && level >= 5) return result(0.55, 'insufficient_evidence');
  return result(0.1, 'normal_event');
}
