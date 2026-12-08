const PATTERNS = Object.freeze([
  {
    "name": "password_guessing",
    "condition": "T1110 계열 인증 실패, 출발 주소 및 계정, 반복 실패 건수와 경보 수준; 높은 빈도 또는 명시적 반복 대입 증거",
    "basis": "MITRE ATT&CK T1110.001: 반복적인 비밀번호 추측은 다수 인증 실패를 유발할 수 있다.",
    "source": "https://attack.mitre.org/techniques/T1110/001/"
  },
  {
    "name": "password_spraying",
    "condition": "T1110 계열 경보에서 동일 출발 주소의 다수 계정 대상 동일 비밀번호 또는 규칙적인 반복 실패 신호",
    "basis": "MITRE ATT&CK T1110.003: 하나 또는 소수의 비밀번호를 다수 계정에 시도하는 형태.",
    "source": "https://attack.mitre.org/techniques/T1110/003/"
  }
]);
// Thresholds are local exercise heuristics, not MITRE-prescribed values.
function result(confidence, reason) {
  return { action: confidence >= 0.85 ? 'block' : confidence >= 0.5 ? 'alert' : 'record', confidence, reason };
}
export function decide(alert) {
  const rule = alert?.rule;
  const data = alert?.data;
  const desc = typeof rule?.description === 'string' ? rule.description.slice(0, 1000) : '';
  const level = Number.isInteger(rule?.level) ? rule.level : 0;
  const tags = Array.isArray(rule?.mitre) ? rule.mitre : rule?.mitre?.id;
  const tagged = Array.isArray(tags) && tags.some(t => typeof t === 'string' && /^T1110(?:\.\d{3})?$/.test(t));
  const source = typeof data?.srcip === 'string' && data.srcip.trim().length > 0;
  const account = typeof data?.srcuser === 'string' && data.srcuser.trim().length > 0;
  const count = /^\d{1,6}$/.test(String(data?.count ?? '')) ? Number(data.count) : 0;
  const accounts = typeof data?.accounts === 'string' ? new Set(data.accounts.split(',').map(s=>s.trim()).filter(Boolean)).size : Array.isArray(data?.accounts) ? new Set(data.accounts.filter(s=>typeof s==='string'&&s.trim())).size : 0;
  const failure = /실패|failed|failure/i.test(desc);
  const spray = /같은\s*비밀번호|동일\s*비밀번호|같은\s*간격|password\s*spray/i.test(desc)
    && (/여러\s*계정|다른\s*계정|계정\s*\d+개|multiple\s+accounts/i.test(desc) || accounts >= 3);
  const iterative = /한\s*글자씩|계정\s*이름을\s*바꿔|password\s*guess/i.test(desc);
  const success = /뒤에\s*성공|뒤\s*성공|성공했습니다|성공하였습니다|successful|succeeded/i.test(desc);
  const noSuccess = /성공은\s*없|성공\s*없|no\s*success/i.test(desc);
  const pattern = PATTERNS[spray ? 1 : 0].name;
  if (!tagged && level <= 4 && count <= 1) return result(0.1, 'normal_event');
  if (!source || !account || !tagged) return result(failure && count >= 3 ? 0.5 : 0.2, pattern);
  if (success && !noSuccess) return result(count >= 3 ? 0.55 : 0.2, pattern);
  if (level >= 10 && spray && (accounts >= 3 || count >= 10)) return result(0.94, pattern);
  if (level >= 10 && failure && (count >= 30 || (iterative && count >= 20))) return result(0.92, pattern);
  if (failure || spray || (tagged && count >= 3)) return result(0.6, pattern);
  return result(0.2, 'insufficient_evidence');
}
