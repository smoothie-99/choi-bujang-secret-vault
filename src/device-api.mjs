import { readFileSync } from 'node:fs';
import { createLoginVerifier } from './verify-login.mjs';
const config=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url),'utf8'));
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const STATES=['unregistered','pending','approved','rejected','revoked','expired'];
let verifier;
export async function readDeviceState(identity,{env=process.env,fetcher=fetch,request=false}={}){
  if(identity?.kind!=='student'||typeof identity.userId!=='string'||typeof identity.sessionId!=='string'||!UUID.test(identity.userId)||!UUID.test(identity.sessionId))return {status:'unregistered'};
  const base=new URL(env.SUPABASE_URL||'');
  const key=env.SUPABASE_SECRET_KEY;
  if(base.href!==base.origin+'/'||base.origin+'/auth/v1'!==config.identityProvider.issuer||!key?.startsWith('sb_secret_'))throw Error('device configuration');
  const res=await fetcher(new URL('/rest/v1/rpc/device_approval_state',base),{
    method:'POST',headers:{apikey:key,'Content-Type':'application/json'},redirect:'error',cache:'no-store',
    signal:AbortSignal.timeout(5000),body:JSON.stringify({p_session:identity.sessionId,p_owner:identity.userId,p_request:request})
  });
  if(!res.ok)throw Error('device state unavailable');
  const data=await res.json();
  if(!STATES.includes(data?.status)|| (data.status!=='unregistered'&&(typeof data.requestId!=='string'||!UUID.test(data.requestId))))throw Error('invalid device state');
  return {status:data.status,...(typeof data.requestId==='string'&&UUID.test(data.requestId)?{requestId:data.requestId}:{})};
}
export async function approvedDevice(identity,deps={}){
  // Preserve the existing independently signed, short-lived exercise judge channel.
  // This is not evidence of a registered hardware device or engine approval.
  if(identity?.kind==='judge')return true;
  try{return (await (deps.readDeviceState??readDeviceState)(identity,{env:deps.env??process.env})).status==='approved';}
  catch{return false;}
}
export async function handleDevice(req,res,deps={}){
  res.setHeader('Cache-Control','no-store');
  const fail=(code,error)=>res.status(code).json({error});
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return fail(405,'METHOD_NOT_ALLOWED');}
  if(typeof req.url==='string'&&req.url!=='/api/device')return fail(400,'INVALID_RESOURCE_PATH');
  const auth=req.headers?.authorization;
  if(typeof auth!=='string'||!auth.startsWith('Bearer '))return fail(401,'UNAUTHORIZED');
  if(req.method==='POST'){
    if(req.headers?.origin!=='https://'+req.headers?.host||req.headers?.['sec-fetch-site']==='cross-site')return fail(403,'ORIGIN_FORBIDDEN');
    let body=req.body;
    if(typeof body==='string'){try{body=JSON.parse(body)}catch{return fail(400,'INVALID_INPUT')}}
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length)return fail(400,'INVALID_INPUT');
  }
  try{
    const env=deps.env??process.env;
    const verify=deps.verifyLogin??(verifier??=createLoginVerifier({config,supabaseSecretKey:env.SUPABASE_SECRET_KEY}));
    const identity=await verify(auth);
    if(!identity)return fail(401,'UNAUTHORIZED');
    if(identity.kind!=='student')return fail(403,'DEVICE_ENROLLMENT_FORBIDDEN');
    const state=await (deps.readDeviceState??readDeviceState)(identity,{env,request:req.method==='POST'});
    return res.status(200).json(state);
  }catch{return fail(503,'DEVICE_STATE_UNAVAILABLE');}
}
