import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { RULE_IDS } from './decider.mjs';
import { createLoginVerifier } from './verify-login.mjs';
import { approvedDevice } from './device-api.mjs';
const config=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url),'utf8'));
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const time=v=>v===null||(typeof v==='string'&&v.length<=40&&Number.isFinite(Date.parse(v)));
let verifier;
export function isOperator(identity,env){
 return identity?.kind==='student'&&typeof identity.userId==='string'&&UUID.test(identity.userId)&&
  (env.OPERATIONS_USER_IDS??'').split(',').map(x=>x.trim().toLowerCase()).filter(x=>UUID.test(x)).includes(identity.userId.toLowerCase());
}
export function sanitizeSummary(data){
 const a=data?.approvals,r=data?.recovery;
 const keys=['pending','approved','revoked','rejected','inactive'];
 if(!a||!r||!keys.every(k=>count(a[k]))||!['snapshots','verified','restores'].every(k=>count(r[k]))||
    r.verified>r.snapshots||!time(r.latestBackupAt)||!time(r.latestRestoreAt))throw Error('invalid summary');
 return {approvals:Object.fromEntries(keys.map(k=>[k,a[k]])),recovery:{snapshots:r.snapshots,verified:r.verified,restores:r.restores,latestBackupAt:r.latestBackupAt,latestRestoreAt:r.latestRestoreAt}};
}
export async function handleOperations(req,res,deps={}){
 const requestId=randomUUID();
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Request-Id',requestId);
 const fail=(code,error)=>res.status(code).json({error});
 if(req.method!=='GET'){res.setHeader('Allow','GET');return fail(405,'METHOD_NOT_ALLOWED');}
 if(req.url!==undefined&&req.url!=='/api/operations')return fail(400,'INVALID_RESOURCE_PATH');
 const auth=req.headers?.authorization;
 if(typeof auth!=='string'||!auth.startsWith('Bearer '))return fail(401,'UNAUTHORIZED');
 const env=deps.env??process.env;
 try{
  const base=new URL(env.SUPABASE_URL||''),key=env.SUPABASE_SECRET_KEY;
  if(base.href!==base.origin+'/'||base.origin+'/auth/v1'!==config.identityProvider.issuer||!key?.startsWith('sb_secret_'))return fail(503,'OPERATIONS_NOT_CONFIGURED');
  const identity=await (deps.verifyLogin??(verifier??=createLoginVerifier({config,supabaseSecretKey:key})))(auth);
  if(!identity)return fail(401,'UNAUTHORIZED');
  if(!isOperator(identity,env))return fail(403,'OPERATOR_REQUIRED');
  if(!await approvedDevice(identity,deps))return fail(403,'DEVICE_APPROVAL_REQUIRED');
  const upstream=await (deps.fetcher??fetch)(new URL('/rest/v1/rpc/operations_summary',base),{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!upstream.ok)return fail(502,'OPERATIONS_UNAVAILABLE');
  const summary=sanitizeSummary(await upstream.json());
  const commit=/^[a-f0-9]{40}$/i.test(env.VERCEL_GIT_COMMIT_SHA??'')?env.VERCEL_GIT_COMMIT_SHA.toLowerCase():null;
  return res.status(200).json({schema:'aleph.operations.v1',requestId,checkedAt:new Date().toISOString(),step:config.step,commit,
   policy:{rules:[...RULE_IDS],allowedRoutes:config.allowedRoutes,source:'student_code'},
   detection:{rule:'burst_read',windowSeconds:600,thresholdExclusive:120,liveEvents:null,liveProposals:null,engineDelivery:'unverified'},
   recoveryPolicy:{referenceCommit:'b235c81e4e7141546620b3b1e4e5c8c3787e72fe',trialState:'not_measured'},
   ...summary,official:{total:41,passed:null,failed:null,unverified:41}});
 }catch{return fail(503,'OPERATIONS_UNAVAILABLE');}
}
