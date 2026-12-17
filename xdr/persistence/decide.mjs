// Pure offline classifier; scores are exercise heuristics.
const PATTERNS = Object.freeze([
  {
    "name": "unsigned_service_change",
    "condition": "서명 없는 서비스 등록 또는 변경과 임시 실행 파일 또는 반복 등록",
    "basis": "T1543 시스템 프로세스 생성·변경",
    "source": [
      "https://attack.mitre.org/techniques/T1543/"
    ],
    "confidence": 0.96
  },
  {
    "name": "unfamiliar_scheduled_task",
    "condition": "낯선 예약 작업 또는 시작 프로그램과 예약 작업의 동일 임시 실행 파일 참조",
    "basis": "T1053 예약 작업 악용",
    "source": [
      "https://attack.mitre.org/techniques/T1053/"
    ],
    "confidence": 0.94
  },
  {
    "name": "unexpected_startup_change",
    "condition": "기준 목록에 없는 시작 폴더 실행 파일 추가",
    "basis": "T1547.001 시작 폴더 자동 실행",
    "source": [
      "https://attack.mitre.org/techniques/T1547/001/"
    ],
    "confidence": 0.92
  },
  {
    "name": "unexpected_service_registration",
    "condition": "기준 목록에 없는 서비스 등록과 임시 실행 파일",
    "basis": "T1543 서비스 기반 지속성",
    "source": [
      "https://attack.mitre.org/techniques/T1543/"
    ],
    "confidence": 0.91
  },
  {
    "name": "persistence_review",
    "condition": "관련 기술 분류 및 중간 이상 경보 수준; 강한 증거 부족",
    "basis": "T1543 및 T1053 관련 변경은 조사 대상이며 단독 차단 근거가 아님",
    "source": [
      "https://attack.mitre.org/techniques/T1543/"
    ],
    "confidence": 0.6
  }
]);
function outcome(confidence,reason){
  return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};
}
function matchPattern(i){return outcome(PATTERNS[i].confidence,PATTERNS[i].name);}
export function decide(alert){
  const rule=alert?.rule,data=alert?.data;
  const desc=typeof rule?.description==='string'?rule.description.slice(0,4096):'';
  const path=typeof data?.path==='string'?data.path.slice(0,4096).replace(/\\/g,'/'):'';
  const level=rule?.level;
  const tags=Array.isArray(rule?.mitre)?rule.mitre:Array.isArray(rule?.mitre?.id)?rule.mitre.id:[];
  const has=t=>tags.some(v=>typeof v==='string'&&(v===t||v.startsWith(t+'.')));
  const service=has('T1543'),task=has('T1053'),startup=has('T1547')||service;
  const validLevel=Number.isInteger(level)&&level>=0&&level<=15;
  const high=validLevel&&level>=10;
  const executable=/\.(?:exe|dll|cmd|bat|ps1|vbs|js|scr|com|lnk)$/i.test(path);
  const temp=executable&&/(?:^|\/)(?:temp|tmp)(?:\/|$)/i.test(path);
  const startupPath=executable&&/(?:^|\/)startup(?:\/|$)/i.test(path);
  const unsigned=/서명\s*없는|서명(?:이|은)?\s*없습니다|\bunsigned\b|signature\s+(?:missing|absent)/i.test(desc)||data?.signed===false;
  const unknown=/평소\s*목록에\s*없는|처음\s*보는|낯선|임의\s*문자열|\b(?:unfamiliar|unexpected|unknown|random)\b/i.test(desc);
  const mutation=/등록|새\s*서비스|바뀌|변경|추가|생성|\b(?:created|registered|modified|changed|new)\b/i.test(desc);
  const serviceMention=/서비스|\bservice\b/i.test(desc);
  const taskMention=/예약\s*작업|\bscheduled\s+task\b/i.test(desc);
  const startMention=/시작\s*(?:폴더|프로그램|항목)|\bstartup\b/i.test(desc);
  const count=typeof data?.count==='number'?data.count:typeof data?.count==='string'&&/^\d{1,6}$/.test(data.count)?Number(data.count):0;
  const noChange=/등록은\s*없|변경\s*없|읽기만|설명만|실행\s*파일은\s*그대로|\b(?:read.only|unchanged|no (?:service|change))\b/i.test(desc);
  const confirmedNormal=/서명된\s*채|평소\s*시각에\s*그대로|기존\s*예약\s*작업이.*마쳤|\b(?:verified signed|approved unchanged)\b/i.test(desc);
  if(confirmedNormal&&validLevel&&level<5)return outcome(0.1,'no_matching_pattern');
  if(high&&!noChange){
    if(service&&serviceMention&&unsigned&&mutation&&(temp||count>=3))return matchPattern(0);
    if(task&&taskMention&&temp&&(unknown||(startMention&&service)))return matchPattern(1);
    if(startup&&startMention&&startupPath&&unknown&&mutation)return matchPattern(2);
    if(service&&serviceMention&&unknown&&mutation&&temp)return matchPattern(3);
  }
  if((service||task||startup)&&validLevel&&level>=5)return matchPattern(4);
  if(unsigned&&(serviceMention||taskMention)||unknown&&(startMention||serviceMention||taskMention))return matchPattern(4);
  return outcome(0.1,'no_matching_pattern');
}
