import {CASES,emptyRecords,measure,mergeRecords} from './evidence.mjs';
const $=id=>document.getElementById(id),set=(id,value)=>{$(id).textContent=value;};
let token=null,commit=null,records=emptyRecords(),epoch=0,busy=false,expiry=0;
function clear(){++epoch;token=null;commit=null;expiry=0;records=emptyRecords();$('protected').hidden=true;$('export').disabled=true;for(const id of ['commit','checked','request','rules-count','rules','events','detection','revoked','approval','recovery','restore','version','backup-time','official','totals'])set(id,'');$('rows').replaceChildren();}
function lock(message){clear();set('status',message);}
function draw(){
 const filter=$('filter').value;const table=$('rows');table.replaceChildren();
 for(const row of records.filter(r=>!filter||r.result===filter)){
  const tr=document.createElement('tr');for(const value of [row.id,row.method+' '+row.path,row.expected,row.actual??'—',row.result,row.requestId?row.requestId+' / '+row.requestIdSource:row.clientId?'서버 ID 없음 / 자체 '+row.clientId:'—',row.checkedAt??'—']){
   const td=document.createElement('td');td.textContent=String(value);tr.append(td);}
  tr.children[4].className=row.result.replace(' ','-');table.append(tr);
 }
 set('totals',['PASS','FAIL','ERROR','NOT RUN'].map(x=>x+' '+records.filter(r=>r.result===x).length).join(' · '));
}
async function get(path,t){return fetch(path,{headers:t?{Authorization:'Bearer '+t}:{},credentials:t?'omit':'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});}
async function summary(t){
 const res=await get('/api/operations',t);
 if(!res.ok)throw Error('작전실 API HTTP '+res.status);
 const d=await res.json();const id=await get('/aleph.json',null);const deployment=await id.json();
 if(!id.ok||deployment.step!==12||d.schema!=='aleph.operations.v1'||d.step!==12||!d.commit||d.commit!==deployment.commit||d.requestId!==res.headers.get('x-request-id'))throw Error('배포 또는 응답 식별 불일치');
 return d;
}
function show(d){
 commit=d.commit;set('commit','배포 '+d.commit);set('checked','확인 '+d.checkedAt);set('request','서버 요청 '+d.requestId);
 set('rules-count',d.policy.rules.length);set('rules',d.policy.rules.join(' · '));set('events',d.detection.liveEvents??'미확인');set('detection',d.detection.rule+' / '+d.detection.windowSeconds+'초 내 '+d.detection.thresholdExclusive+'건 초과 / 실제 엔진 사건 미연동');
 set('revoked',d.approvals.revoked);set('approval','유효 승인 '+d.approvals.approved+' · 대기 '+d.approvals.pending+' · 거부 '+d.approvals.rejected+' · 비활성 승인 '+d.approvals.inactive);
 set('recovery',d.recovery.verified+' / '+d.recovery.snapshots);set('restore','감사 기록 '+d.recovery.restores+'건 · 최근 복구 '+(d.recovery.latestRestoreAt??'없음'));
 set('version','검증 사본 기준 '+d.recoveryPolicy.referenceCommit);set('backup-time','최근 DB 백업 '+(d.recovery.latestBackupAt??'없음'));set('official','— / '+d.official.total);
 $('protected').hidden=false;set('status','서버 운영 요약 확인 완료 · 자료 내용 미표시');draw();
}
async function connect(){
 if(busy)return;busy=true;clear();const run=epoch;
 try{
  if(!navigator.onLine)throw Error('오프라인');
  const response=await fetch('/api/auth/refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('자료실에서 로그인하세요. HTTP '+response.status);
  const session=await response.json();const d=await summary(session.access_token);
  if(run!==epoch)return;token=session.access_token;expiry=session.expires_at*1000;show(d);
 }catch(e){if(run===epoch)lock(e.message);}finally{busy=false;}
}
$('connect').addEventListener('click',connect);$('filter').addEventListener('change',draw);
$('run').addEventListener('click',async()=>{
 if(!token||busy)return;busy=true;const run=epoch,t=token,version=commit;$('run').disabled=true;$('export').disabled=true;
 try{
  const output=[];
  for(const c of CASES.filter(c=>(c.group==='public'&&!c.id.includes('refresh'))||(c.group==='approved'&&c.id!=='foreign_note'))){
   const row=await measure(c,{origin:location.origin,token:t,commit:version});
   if(run!==epoch)return;output.push(row);
  }
  const d=await summary(t);if(run!==epoch)return;if(d.commit!==version)throw Error('배포 변경: 증적 폐기');
  records=mergeRecords(records,output);show(d);$('export').disabled=false;
 }catch(e){if(run===epoch)lock(e.message);}finally{busy=false;$('run').disabled=false;}
});
$('export').addEventListener('click',()=>{
 if(!token||!commit||$('protected').hidden||Date.now()>=expiry)return;
 const report={schema:'aleph.student.evidence.v1',commit,source:'direct_http_browser',checkedAt:new Date().toISOString(),official:{total:41,verified:0},records};
 const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='operations-evidence.json';a.click();URL.revokeObjectURL(url);
});
setInterval(async()=>{if(!token||busy)return;if(Date.now()>=expiry){lock('세션 만료: 다시 연결하세요.');return;}const run=epoch;try{const d=await summary(token);if(run===epoch){if(d.commit!==commit)lock('배포 변경: 다시 연결하세요.');else show(d);}}catch{if(run===epoch)lock('서버 승인 또는 연결 확인 실패');}},15000);
window.addEventListener('offline',()=>lock('오프라인 · 작전실 잠김'));window.addEventListener('pagehide',clear);window.addEventListener('pageshow',e=>{if(e.persisted)lock('서버 재확인이 필요합니다.');});
void connect();
