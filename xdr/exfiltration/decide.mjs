// Offline, deterministic classifier; confidence is a rule-based exercise score.
const PATTERNS = Object.freeze([
  {
    "name": "unfamiliar_bulk_destination",
    "condition": "낯선 목적지와 대량 전송량 또는 대량 파일 수, 높은 관련 경보 수준",
    "basis": "T1041 및 T1048 외부 유출 관련 신호; 목적지 신규성·전송량은 제공 경보의 실습 신호.",
    "source": [
      "https://attack.mitre.org/techniques/T1041/",
      "https://attack.mitre.org/techniques/T1048/"
    ],
    "confidence": 0.96
  },
  {
    "name": "after_hours_archive_transfer",
    "condition": "시간 외 압축 파일 대량 전송 또는 시간 외 반복 대량 전송",
    "basis": "T1048 관련 외부 반출 문맥; 압축 자체나 시간 외 업무만으로 차단하지 않음.",
    "source": [
      "https://attack.mitre.org/techniques/T1048/"
    ],
    "confidence": 0.95
  },
  {
    "name": "repeated_large_transfer",
    "condition": "대용량 반복 전송과 높은 관련 경보 수준",
    "basis": "T1041 명령 통로 유출 및 T1048 관련 반복 전송 신호.",
    "source": [
      "https://attack.mitre.org/techniques/T1041/",
      "https://attack.mitre.org/techniques/T1048/"
    ],
    "confidence": 0.94
  },
  {
    "name": "unusual_port_bulk_transfer",
    "condition": "평소 사용하지 않는 포트와 대량 전송의 결합",
    "basis": "T1048 다른 프로토콜 유출 관련 조사 신호; 포트만으로 프로토콜 악용을 확정하지 않음.",
    "source": [
      "https://attack.mitre.org/techniques/T1048/"
    ],
    "confidence": 0.93
  },
  {
    "name": "bulk_repository_copy",
    "condition": "자료실 전체 또는 대량 자료가 외부 목적지로 복사됨",
    "basis": "T1041 및 T1048 대량 반출 관련 조사 신호.",
    "source": [
      "https://attack.mitre.org/techniques/T1041/",
      "https://attack.mitre.org/techniques/T1048/"
    ],
    "confidence": 0.92
  },
  {
    "name": "exfiltration_review",
    "condition": "관련 기술 분류 및 중간 이상 경보 수준 또는 불확실한 전송 신호; 강한 증거 부족",
    "basis": "T1041 및 T1048 관련 전송은 조사 대상이며 단독 차단 근거가 아님.",
    "source": [
      "https://attack.mitre.org/techniques/T1041/",
      "https://attack.mitre.org/techniques/T1048/"
    ],
    "confidence": 0.6
  }
]);
// Decimal bytes; thresholds are lab heuristics, not a learned baseline.
const LARGE_BYTES=50_000_000;
const BULK_FILES=100;
const REPEAT_COUNT=5;
function outcome(confidence,reason){
  return {action:confidence>=0.85?'block':confidence>=0.5?'alert':'record',confidence,reason};
}
function matched(i){return outcome(PATTERNS[i].confidence,PATTERNS[i].name);}
function quantity(value){
  const n=typeof value==='number'?value:typeof value==='string'&&/^\d{1,16}$/.test(value)?Number(value):null;
  return Number.isSafeInteger(n)&&n>=0?n:null;
}
export function decide(alert){
  const rule=alert?.rule,data=alert?.data;
  const desc=typeof rule?.description==='string'?rule.description.slice(0,4096):'';
  const level=rule?.level,valid=Number.isInteger(level)&&level>=0&&level<=15;
  const tags=Array.isArray(rule?.mitre)?rule.mitre:Array.isArray(rule?.mitre?.id)?rule.mitre.id:[];
  const related=tags.some(t=>typeof t==='string'&&/^(?:T1041|T1048)(?:\.\d{3})?$/.test(t));
  const bytes=quantity(data?.bytes),files=quantity(data?.files),count=quantity(data?.count);
  const large=bytes!==null&&bytes>=LARGE_BYTES;
  const bulk=large||(files!==null&&files>=BULK_FILES);
  const repeat=count!==null&&count>=REPEAT_COUNT;
  const novel=/처음\s*보는|처음\s*봅|평소와\s*다른|낯선|\b(?:unfamiliar|unknown destination|new destination)\b/i.test(desc);
  const offHours=/시간\s*밖|\b(?:after.hours|outside business hours)\b/i.test(desc);
  const archive=/압축\s*파일|\b(?:archive|zip file|compressed file)\b/i.test(desc);
  const unusualPort=/평소에?\s*쓰지\s*않던\s*포트|낯선\s*포트|\b(?:unusual|unfamiliar) port\b/i.test(desc);
  const whole=/자료실\s*전체|전체\s*자료|\b(?:entire repository|entire dataset)\b/i.test(desc);
  const outbound=/나갔|전송|올라갔|외부\s*주소|복사됐|\b(?:sent|transferred|uploaded|copied)\b/i.test(desc);
  const noTransfer=/실패|외부\s*전송은\s*아직\s*없|파일\s*전송은\s*없|취소|\b(?:failed|cancelled|no transfer|not transferred)\b/i.test(desc);
  const known=/평소\s*목적지|목적지는\s*수업\s*자료|수업\s*자료\s*주소로|\b(?:approved destination|known destination)\b/i.test(desc);
  const destination=typeof data?.dstip==='string'&&data.dstip.length>0&&data.dstip.length<=64;
  if(related&&valid&&level>=10&&destination&&bytes!==null&&bytes>0&&outbound&&!noTransfer&&!known){
    if(offHours&&large&&(archive||repeat))return matched(1);
    if(novel&&bulk)return matched(0);
    if(large&&repeat)return matched(2);
    if(unusualPort&&large)return matched(3);
    if(whole&&bulk)return matched(4);
  }
  if(related&&valid&&level>=5)return matched(5);
  if((novel&&outbound)||(related&&bulk))return matched(5);
  return outcome(0.1,'no_matching_pattern');
}
