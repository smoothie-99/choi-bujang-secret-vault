import { readFileSync } from 'node:fs';
import { createLoginVerifier } from './verify-login.mjs';
import { approvedDevice } from './device-api.mjs';
const config=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url),'utf8'));
export const LOCAL_NOTE_ID='10000000-0000-4000-8000-000000000010';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
let verifier;
export async function handleRestore(req,res,deps={}) {
  res.setHeader('Cache-Control','no-store');
  const reject=(status,error)=>res.status(status).json({error});
  if(req.method!=='POST'){res.setHeader('Allow','POST');return reject(405,'METHOD_NOT_ALLOWED');}
  if(req.url!==undefined && req.url!=='/api/restore')return reject(400,'INVALID_RESOURCE_PATH');
  const auth=req.headers?.authorization;
  if(typeof auth!=='string'||!auth.startsWith('Bearer '))return reject(401,'UNAUTHORIZED');
  const env=deps.env??process.env;
  try {
    const base=new URL(env.SUPABASE_URL||'');
    const key=env.SUPABASE_SECRET_KEY;
    if(base.origin+'/auth/v1'!==config.identityProvider.issuer||base.pathname!=='/'||
      base.username||base.password||base.search||base.hash||typeof key!=='string'||!key.startsWith('sb_secret_'))
      return reject(503,'RECOVERY_NOT_CONFIGURED');
    const verify=deps.verifyLogin??(verifier??=createLoginVerifier({config,supabaseSecretKey:key}));
    const identity=await verify(auth);
    if(!identity||!UUID.test(identity.userId??''))return reject(401,'UNAUTHORIZED');
    if (config.step >= 11 && !await approvedDevice(identity, deps)) return reject(403, 'DEVICE_APPROVAL_REQUIRED');
    const judge=identity.kind==='judge'&&identity.identity==='b'&&UUID.test(identity.runId??'');
    const local=identity.kind==='student'&&UUID.test(env.RECOVERY_B_USER_ID??'')&&identity.userId.toLowerCase()===env.RECOVERY_B_USER_ID.toLowerCase();
    if(!judge&&!local)return reject(403,'RECOVERY_FORBIDDEN');
    let body=req.body;
    if(typeof body==='string'){try{body=JSON.parse(body)}catch{return reject(400,'INVALID_RESTORE_REQUEST')}}
    if(!body||typeof body!=='object'||Array.isArray(body)||!['id','noteId'].includes(Object.keys(body).join(',')))return reject(400,'INVALID_RESTORE_REQUEST');
    const id=body.id??body.noteId;
    if(typeof id!=='string'||!UUID.test(id))return reject(400,'INVALID_ID');
    if(local&&id!==LOCAL_NOTE_ID)return reject(403,'RECOVERY_FORBIDDEN');
    const upstream=await (deps.fetcher??fetch)(new URL('/rest/v1/rpc/recovery_restore_note',base),{
      method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_id:id,p_owner:identity.userId,p_run:judge?identity.runId:null}),
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!upstream.ok)return reject(502,'RECOVERY_UNAVAILABLE');
    const result=await upstream.json();
    if(result?.status==='not_found')return reject(404,'BACKUP_NOT_FOUND');
    if(['integrity_failed','owner_conflict'].includes(result?.status))return reject(409,'RECOVERY_CONFLICT');
    if(result?.status!=='restored'||result.id!==id||!/^[0-9a-f]{64}$/u.test(result.sha256??''))return reject(502,'RECOVERY_UNAVAILABLE');
    return res.status(200).json({id,restored:true,sha256:result.sha256});
  } catch {return reject(503,'RECOVERY_UNAVAILABLE');}
}
