// Shared evidence collector. Only fixed same-origin probes; no raw bodies or credentials in records.
export const CASES=Object.freeze([
 ['public','deployment','GET','/aleph.json',200,'deployment'],
 ['public','static_notes','GET','/data.json',404,'status'],
 ['public','anonymous_read','GET','/api/notes',401,'UNAUTHORIZED'],
 ['public','anonymous_create','POST','/api/notes',401,'UNAUTHORIZED'],
 ['public','anonymous_detail','GET','/api/notes/00000000-0000-4000-8000-000000000000',401,'UNAUTHORIZED'],
 ['public','anonymous_update','PUT','/api/notes/00000000-0000-4000-8000-000000000000',401,'UNAUTHORIZED'],
 ['public','anonymous_delete','DELETE','/api/notes/00000000-0000-4000-8000-000000000000',401,'UNAUTHORIZED'],
 ['public','invalid_token','GET','/api/notes',401,'UNAUTHORIZED'],
 ['public','anonymous_notice','GET','/api/announcements',401,'UNAUTHORIZED'],
 ['public','notice_write','POST','/api/announcements',405,'METHOD_NOT_ALLOWED'],
 ['public','instructor','GET','/api/instructor',403,'RESOURCE_FORBIDDEN'],
 ['public','anonymous_admin','PUT','/api/admin/announcements',401,'UNAUTHORIZED'],
 ['public','anonymous_restore','POST','/api/restore',401,'UNAUTHORIZED'],
 ['public','restore_get','GET','/api/restore',405,'METHOD_NOT_ALLOWED'],
 ['public','anonymous_device','GET','/api/device',401,'UNAUTHORIZED'],
 ['public','anonymous_operations','GET','/api/operations',401,'UNAUTHORIZED'],
 ['public','manifest','GET','/manifest.webmanifest',200,'manifest'],
 ['approved','approved_notes','GET','/api/notes',200,'notes'],
 ['approved','approved_notice','GET','/api/announcements',200,'notice'],
 ['approved','approved_device','GET','/api/device',200,'approved'],
 ['approved','operator_summary','GET','/api/operations',200,'operations'],
 ['pending','pending_notes','GET','/api/notes',403,'DEVICE_APPROVAL_REQUIRED'],
 ['pending','pending_notice','GET','/api/announcements',403,'DEVICE_APPROVAL_REQUIRED'],
 ['pending','pending_restore','POST','/api/restore',403,'DEVICE_APPROVAL_REQUIRED'],
 ['revoked','revoked_notes','GET','/api/notes',403,'DEVICE_APPROVAL_REQUIRED'],
 ['approved','foreign_note','GET','/api/notes/:id',404,'NOTE_NOT_FOUND'],
 ['public','refresh_without_session','POST','/api/auth/refresh',401,'UNAUTHORIZED'],
 ['public','cross_origin_refresh','POST','/api/auth/refresh',403,'ORIGIN_FORBIDDEN'],
].map(([group,id,method,path,expected,check])=>Object.freeze({group,id,method,path,expected,check})));
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const SHA=/^[a-f0-9]{40}$/i;
export function emptyRecords(){return CASES.map(c=>({id:c.id,group:c.group,method:c.method,path:c.path,expected:c.expected,check:c.check,actual:null,result:'NOT RUN',requestId:null,requestIdSource:null,clientId:null,checkedAt:null}));}
export async function measure(c,{origin,token,foreignId,commit,fetcher=fetch,idFactory=()=>globalThis.crypto.randomUUID()}){
 const row={...emptyRecords().find(x=>x.id===c.id),clientId:idFactory(),checkedAt:new Date().toISOString()};
 try{
  if(!CASES.includes(c)||!SHA.test(commit??''))throw Error('invalid probe');
  if(c.group!=='public'&&!token)return emptyRecords().find(x=>x.id===c.id);
  if(c.id==='foreign_note'&&!UUID.test(foreignId??''))return emptyRecords().find(x=>x.id===c.id);
  if(c.group==='pending'||c.group==='revoked'){
   const stateRes=await fetcher(new URL('/api/device',origin),{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!stateRes.ok||(await stateRes.json()).status!==c.group)return emptyRecords().find(x=>x.id===c.id);
  }
  const path=c.id==='foreign_note'?'/api/notes/'+foreignId:c.path;
  const headers={};
  if(c.group!=='public')headers.Authorization='Bearer '+token;
  if(c.id==='invalid_token')headers.Authorization='Bearer invalid.test.token';
  let body;
  if(c.id==='pending_restore'){headers['Content-Type']='application/json';body=JSON.stringify({id:'00000000-0000-4000-8000-000000000000'});}
  if(c.id.includes('refresh')){headers['Content-Type']='application/json';headers.Origin=c.id==='cross_origin_refresh'?'https://cross-origin.invalid':origin;body='{}';}
  const res=await fetcher(new URL(path,origin),{method:c.method,headers,body,credentials:'omit',cache:'no-store',redirect:'manual',signal:AbortSignal.timeout(10000)});
  row.actual=res.status;
  const serverId=res.headers.get('x-request-id'),vercelId=res.headers.get('x-vercel-id');
  if(UUID.test(serverId??'')){row.requestId=serverId;row.requestIdSource='server';}
  else if(typeof vercelId==='string'&&/^[a-z0-9:_-]{1,160}$/i.test(vercelId)){row.requestId=vercelId;row.requestIdSource='vercel';}
  let ok=res.status===c.expected;
  if(ok&&c.check!=='status'){
   const data=await res.json();
   if(c.check==='deployment')ok=data.step===12&&data.commit===commit;
   else if(c.check==='manifest')ok=data.display==='standalone'&&data.start_url==='/';
   else if(c.check==='notes')ok=Array.isArray(data)&&data.every(n=>UUID.test(n?.id??''));
   else if(c.check==='notice')ok=data?.resourceId==='announcements'&&Array.isArray(data.notices);
   else if(c.check==='approved')ok=data?.status==='approved';
   else if(c.check==='operations')ok=data?.schema==='aleph.operations.v1'&&data.commit===commit&&data.requestId===serverId;
   else ok=Object.keys(data??{}).length===1&&data.error===c.check;
  }
  row.result=ok?'PASS':'FAIL';
 }catch{row.result='ERROR';}
 return row;
}
export function mergeRecords(old,rows){const map=new Map(rows.map(x=>[x.id,x]));return old.map(x=>map.get(x.id)??x);}
