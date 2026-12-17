// Offline classifier; confidence is a rule-based exercise score.
const PATTERNS = Object.freeze([
  {
    "name": "unexpected_admin_membership",
    "condition": "관리자 그룹 추가·재가입과 높은 경보 수준 및 원격·반복·권한 사용 신호",
    "basis": "T1078 정상 계정 악용과 T1098 계정 조작의 권한 변경 신호.",
    "source": [
      "https://attack.mitre.org/techniques/T1078/",
      "https://attack.mitre.org/techniques/T1098/"
    ],
    "confidence": 0.95
  },
  {
    "name": "abnormal_privileged_execution",
    "condition": "관리자 명령 실행과 신규 권한·낯선 주소 및 시간·타 계정 권한 사용의 결합",
    "basis": "T1068 권한 상승 악용 및 T1078 계정 악용 관련 조사 신호; 명령 자체가 취약점 악용 증명은 아님.",
    "source": [
      "https://attack.mitre.org/techniques/T1068/",
      "https://attack.mitre.org/techniques/T1078/"
    ],
    "confidence": 0.94
  },
  {
    "name": "unexpected_session_elevation",
    "condition": "관리자 권한으로 세션 변경 및 낯선 주소 동시 관측",
    "basis": "T1068 관련 권한 상승 경보와 T1078 계정 사용 문맥.",
    "source": [
      "https://attack.mitre.org/techniques/T1068/",
      "https://attack.mitre.org/techniques/T1078/"
    ],
    "confidence": 0.92
  },
  {
    "name": "privilege_review",
    "condition": "관련 기술 분류와 중간 이상 경보 수준 또는 불확실한 권한 변경; 강한 증거 부족",
    "basis": "T1068 및 T1078 관련 경보는 조사 신호이며 단독으로 악용을 확정하지 않음.",
    "source": [
      "https://attack.mitre.org/techniques/T1068/",
      "https://attack.mitre.org/techniques/T1078/"
    ],
    "confidence": 0.6
  }
]);
function outcome(confidence,reason){
  return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};
}
function matched(i){return outcome(PATTERNS[i].confidence,PATTERNS[i].name);}
export function decide(alert){
  const rule=alert?.rule,data=alert?.data;
  const desc=typeof rule?.description==='string'?rule.description.slice(0,4096):'';
  const level=rule?.level,valid=Number.isInteger(level)&&level>=0&&level<=15;
  const tags=Array.isArray(rule?.mitre)?rule.mitre:Array.isArray(rule?.mitre?.id)?rule.mitre.id:[];
  const related=tags.some(t=>typeof t==='string'&&/^(?:T1068|T1078|T1098)(?:\.\d{3})?$/.test(t));
  const group=typeof data?.group==='string'?data.group.trim().toLowerCase():'';
  const adminGroup=/^(?:administrators|domain admins|enterprise admins|sudo|wheel|관리자)$/.test(group);
  const membership=/추가|들어가|들어왔|재가입|\b(?:added|joined|rejoined)\b/i.test(desc);
  const remote=/원격\s*주소|처음\s*보|처음\s*봅|낯선|\b(?:unfamiliar|new source|remote address)\b/i.test(desc);
  const offHours=/시간\s*밖|업무처럼\s*보이지|\b(?:after.hours|outside business hours)\b/i.test(desc);
  const command=/관리자\s*명령|권한\s*명령|명령\s*실행|\b(?:admin command|privileged command)\b/i.test(desc);
  const executed=/실행|\b(?:executed|ran)\b/i.test(desc);
  const recent=/방금\s*관리자|곧바로|다른\s*계정의\s*권한|그룹\s*추가와|\b(?:newly elevated|another account|immediately)\b/i.test(desc);
  const rejoined=/다시\s*관리자로|재가입|\brejoined\b/i.test(desc);
  const elevated=/관리자\s*권한으로\s*바뀌|세션.*권한.*상승|\bsession.*elevated\b/i.test(desc);
  const count=typeof data?.count==='number'?data.count:typeof data?.count==='string'&&/^\d{1,6}$/.test(data.count)?Number(data.count):0;
  const negative=/취소|실패|아닙니다|변경은\s*없|명령은\s*없|읽기만|설명만|\b(?:cancelled|canceled|failed|read.only|no change|not an admin)\b/i.test(desc);
  if(related&&valid&&level>=10&&!negative){
    if(adminGroup&&membership&&(remote||recent||rejoined||count>=3||(command&&executed)))return matched(0);
    if(command&&executed&&(recent||(remote&&offHours)))return matched(1);
    if(elevated&&remote)return matched(2);
  }
  if(related&&valid&&level>=5)return matched(3);
  if((adminGroup&&membership)||(command&&executed&&(remote||offHours||recent))||elevated)return matched(3);
  return outcome(0.1,'no_matching_pattern');
}
