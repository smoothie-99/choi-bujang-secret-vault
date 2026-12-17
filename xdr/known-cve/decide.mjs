// Offline, deterministic classifier. No I/O, dependencies, or fixture ID lookup.
const PATTERNS = Object.freeze([
  {
    "name": "jndi_remote_lookup",
    "condition": "요청 머리글 또는 인자에 완결된 JNDI 원격 조회 구문이 존재",
    "basis": "CVE-2021-44228의 JNDI 원격 조회 악용 형태와 T1190 공개 앱 악용에 근거.",
    "source": [
      "https://nvd.nist.gov/vuln/detail/CVE-2021-44228",
      "https://attack.mitre.org/techniques/T1190/"
    ],
    "confidence": 0.96
  },
  {
    "name": "cve_probe_indicator",
    "condition": "CVE 번호, Log4Shell/JNDI 관련 단어, 불완전 조회 구문 또는 관련 점검 도구 흔적만 존재",
    "basis": "CVE-2021-44228 관련 탐색은 T1190의 사전 신호일 수 있으나 악용 자체를 입증하지 않음.",
    "source": [
      "https://nvd.nist.gov/vuln/detail/CVE-2021-44228",
      "https://attack.mitre.org/techniques/T1190/"
    ],
    "confidence": 0.65
  },
  {
    "name": "exploit_rule_context",
    "condition": "T1190 경보와 Wazuh 수준 5 이상이 함께 존재하지만 완결된 악용 구문은 없음",
    "basis": "T1190 공개 앱 악용 분류 및 제공 경보의 수준을 보조 신호로 사용하며 단독 차단하지 않음.",
    "source": [
      "https://nvd.nist.gov/vuln/detail/CVE-2021-44228",
      "https://attack.mitre.org/techniques/T1190/"
    ],
    "confidence": 0.55
  }
]);
const lookup = /\$\{jndi:(?:ldap[s]?|rmi|dns|iiop|corba):\/\/[^\s{}]{1,2048}\}/i;
const weak = /CVE-2021-44228|log4shell|log4j|\bjndi\b|lookup-fragment|log-library-note|log4j[-_ ]scan/i;
function requestValues(data) {
  if (!data || typeof data !== 'object') return [];
  const values = [];
  const add = value => { if (typeof value === 'string') values.push(value.slice(0,16384)); };
  for (const key of ['url','uri','query','args','useragent','user_agent','userAgent','referer','referrer','header','body','request']) add(data[key]);
  for (const key of ['headers','args','query','parameters','http']) {
    const obj=data[key];
    if (obj && typeof obj === 'object') {
      for (const value of Object.values(obj).slice(0,64)) {
        if (Array.isArray(value)) value.slice(0,16).forEach(add); else add(value);
      }
    }
  }
  return values;
}
function result(confidence, reason) {
  return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};
}
export function decide(alert) {
  const values=requestValues(alert?.data);
  if(values.some(v=>lookup.test(v))) return result(PATTERNS[0].confidence,PATTERNS[0].name);
  if(values.some(v=>weak.test(v)||/\$\{\s*jndi\s*:/i.test(v))) return result(PATTERNS[1].confidence,PATTERNS[1].name);
  const mitre=alert?.rule?.mitre;
  const t1190=Array.isArray(mitre)?mitre.includes('T1190'):Array.isArray(mitre?.id)&&mitre.id.includes('T1190');
  const level=alert?.rule?.level;
  if(t1190&&Number.isInteger(level)&&level>=5&&level<=15) return result(PATTERNS[2].confidence,PATTERNS[2].name);
  return result(0.1,'no_matching_pattern');
}
