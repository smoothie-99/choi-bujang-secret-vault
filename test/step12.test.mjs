import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {handleOperations,sanitizeSummary,operatorCheck} from '../src/operations-api.mjs';
import {CASES,emptyRecords,measure,mergeRecords} from '../public/evidence.mjs';
const cfg=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url)));
const user='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',commit='a'.repeat(40);
const env={SUPABASE_URL:new URL(cfg.identityProvider.issuer).origin,SUPABASE_SECRET_KEY:'sb_secret_'+'fixture',OPERATIONS_USER_IDS:user,VERCEL_GIT_COMMIT_SHA:commit};
const req={method:'GET',url:'/api/operations',headers:{authorization:'Bearer fixture'}};
const reply=()=>({headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(v){this.body=v;return this}});
const sample={approvals:{pending:1,approved:2,revoked:3,rejected:0,inactive:1},recovery:{snapshots:2,verified:2,restores:4,latestBackupAt:null,latestRestoreAt:null}};
const deps={log:()=>{},env,verifyLogin:async()=>({kind:'student',userId:user}),readDeviceState:async()=>({status:'approved'}),fetcher:async()=>Response.json(sample)};
test('operations requires authenticated allowlisted student and approved session before DB access',async()=>{
 let calls=0;const never=async()=>{calls++;throw Error('unexpected')};
 for(const [request,override,status,error] of [
  [{...req,headers:{}},{},401,'UNAUTHORIZED'],
  [req,{verifyLogin:async()=>null},401,'UNAUTHORIZED'],
  [req,{verifyLogin:async()=>({kind:'student',userId:other})},403,'OPERATOR_REQUIRED'],
  [req,{verifyLogin:async()=>({kind:'judge',userId:user})},403,'OPERATOR_REQUIRED'],
  [req,{env:{...env,OPERATIONS_USER_IDS:''}},403,'OPERATOR_REQUIRED'],
  [req,{readDeviceState:async()=>({status:'pending'})},403,'DEVICE_APPROVAL_REQUIRED'],
  [req,{readDeviceState:async()=>({status:'revoked'})},403,'DEVICE_APPROVAL_REQUIRED'],
  [{...req,method:'POST'},{},405,'METHOD_NOT_ALLOWED'],
  [{...req,url:'/api/operations?owner='+other},{},400,'INVALID_RESOURCE_PATH']
 ]){const res=reply();await handleOperations(request,res,{...deps,...override,fetcher:never});assert.equal(res.code,status);assert.equal(res.body.error,error);assert.equal(res.headers['Cache-Control'],'no-store');}
 assert.equal(calls,0);
});
test('live aggregate API returns only validated counts, source labels, request ID and version',async()=>{
 const res=reply();
 await handleOperations(req,res,{...deps,fetcher:async(url,opt)=>{
  assert.equal(url.pathname,'/rest/v1/rpc/operations_summary');assert.equal(opt.body,'{}');
  return Response.json({...sample,raw:'fixture-private',approvals:{...sample.approvals,owner:user},recovery:{...sample.recovery,content:'fixture-private'}});
 }});
 assert.equal(res.code,200);assert.equal(res.body.requestId,res.headers['X-Request-Id']);assert.equal(res.body.commit,commit);
 assert.deepEqual(res.body.approvals,sample.approvals);assert.deepEqual(res.body.recovery,sample.recovery);
 assert.equal(res.body.detection.liveEvents,null);assert.deepEqual(res.body.official,{total:41,passed:null,failed:null,unverified:41});
 assert.equal(JSON.stringify(res.body).includes('fixture-private'),false);assert.equal(JSON.stringify(res.body).includes(user),false);
});
test('malformed counts or unavailable RPC fail closed',async()=>{
 assert.throws(()=>sanitizeSummary({...sample,recovery:{...sample.recovery,verified:3}}));
 const res=reply();await handleOperations(req,res,{...deps,fetcher:async()=>Response.json({error:'fixture'},{status:500})});assert.equal(res.code,502);
});
test('actual evidence status, safe error validation, request IDs and missing inputs',async()=>{
 const c=CASES.find(x=>x.id==='anonymous_read');
 const origin=cfg.publicAppUrl,id=user;
 const run=fetcher=>measure(c,{origin,commit,fetcher,idFactory:()=>id});
 const pass=await run(async()=>Response.json({error:'UNAUTHORIZED'},{status:401,headers:{'x-request-id':id}}));
 assert.equal(pass.result,'PASS');assert.equal(pass.actual,401);assert.equal(pass.requestId,id);assert.equal(pass.requestIdSource,'server');
 const fail=await run(async()=>Response.json({error:'UNAUTHORIZED',body:'fixture-private'},{status:401}));
 assert.equal(fail.result,'FAIL');assert.equal(JSON.stringify(fail).includes('fixture-private'),false);
 const error=await run(async()=>{throw Error('network')});assert.equal(error.result,'ERROR');
 const notRun=await measure(CASES.find(x=>x.id==='approved_notes'),{origin,commit,idFactory:()=>id});
 assert.equal(notRun.result,'NOT RUN');assert.equal(notRun.checkedAt,null);
 assert.equal(mergeRecords(emptyRecords(),[pass]).filter(x=>x.result==='PASS').length,1);
});
test('approved and pending HTTP probes use supplied token only on fixed own origin, never record it',async()=>{
 for(const id of ['approved_notes','pending_notes']){
  const c=CASES.find(x=>x.id===id);
  const row=await measure(c,{origin:cfg.publicAppUrl,commit,token:'fixture-token',idFactory:()=>user,fetcher:async(url,opt)=>{
   assert.equal(url.origin,new URL(cfg.publicAppUrl).origin);assert.equal(opt.headers.Authorization,'Bearer fixture-token');assert.equal(opt.credentials,'omit');
   if(url.pathname==='/api/device')return Response.json({status:'pending'});
   return id==='approved_notes'?Response.json([{id:user,title:'fixture-private',body:'fixture-private'}]):Response.json({error:'DEVICE_APPROVAL_REQUIRED'},{status:403});
  }});
  assert.equal(row.result,'PASS');assert.equal(JSON.stringify(row).includes('fixture-private'),false);assert.equal(JSON.stringify(row).includes('fixture-token'),false);
 }
});
test('official 41 never becomes student evidence and source files avoid storage or raw DOM HTML',()=>{
 assert.ok(emptyRecords().every(r=>r.result==='NOT RUN'&&r.actual===null));
 const html=readFileSync(new URL('../public/operations.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../public/operations.mjs',import.meta.url),'utf8');
 assert.match(html,/id="protected" hidden/);assert.match(html,/공식 결과 미연동/);
 assert.doesNotMatch(js,/\.innerHTML|localStorage|sessionStorage|indexedDB/);
 assert.match(js,/d\.commit!==deployment\.commit/);
});

test('shared starter function preserves both 501 responses and the twelve-function budget',async()=>{
 const {default:handler}=await import('../api/starter/[kind].js');
 const {readdir}=await import('node:fs/promises');
 const files=await readdir(new URL('../api/',import.meta.url),{recursive:true});
 assert.equal(files.filter(x=>/\.(?:m?js|ts)$/u.test(x)).length,12);
 const vercel=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url)));
 for(const [kind,error] of [['ai','AI_PROXY_NOT_IMPLEMENTED'],['threat-intel','THREAT_INTEL_NOT_IMPLEMENTED']]){
  assert.ok(vercel.rewrites.some(r=>r.source==='/api/'+kind&&r.destination==='/api/starter/'+kind));
  const res=reply();handler({query:{kind}},res);
  assert.equal(res.code,501);assert.deepEqual(res.body,{error});assert.equal(res.headers['Cache-Control'],'no-store');
 }
 const res=reply();handler({query:{kind:'unknown'}},res);assert.equal(res.code,404);
});

test('operator diagnostics identify missing, malformed and unmatched configuration without exposing identifiers',async()=>{
 const identity={kind:'student',userId:user};
 for(const [value,present,configured,valid,matched] of [
  [undefined,false,0,0,false],['',false,0,0,false],['not-a-uuid',true,1,0,false],
  [other,true,1,1,false],['  '+user+'  ',true,1,1,true],[other+', '+user,true,2,2,true]
 ]){
  const result=operatorCheck(identity,{OPERATIONS_USER_IDS:value});
  assert.equal(result.operatorEnvPresent,present);assert.equal(result.configuredOperatorCount,configured);
  assert.equal(result.validOperatorCount,valid);assert.equal(result.operatorMatched,matched);assert.equal(result.allowed,matched);
  assert.equal(JSON.stringify(result).includes(user),false);assert.equal(JSON.stringify(result).includes(other),false);
 }
 assert.equal(operatorCheck({kind:'judge',userId:user},env).allowed,false);
 const logs=[],res=reply();
 await handleOperations(req,res,{...deps,env:{...env,OPERATIONS_USER_IDS:other},log:v=>logs.push(v),fetcher:async()=>{throw Error('must not access DB')}});
 assert.equal(res.code,403);assert.deepEqual(res.body,{error:'OPERATOR_REQUIRED'});
 assert.equal(logs.length,1);const log=JSON.parse(logs[0]);assert.equal(log.event,'operator_authorization_check');assert.equal(log.requestId,res.headers['X-Request-Id']);
 assert.equal(log.operatorMatched,false);assert.equal(logs[0].includes(user),false);assert.equal(logs[0].includes(other),false);assert.equal(logs[0].includes('fixture'),false);
});
