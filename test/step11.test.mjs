import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { approvedDevice, handleDevice, readDeviceState } from '../src/device-api.mjs';
import { handleNotes } from '../src/notes-api.mjs';
import { handleZone } from '../src/resource-api.mjs';
import { handleRestore, LOCAL_NOTE_ID } from '../src/restore-api.mjs';
import { createLoginVerifier } from '../src/verify-login.mjs';
const config=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url)));
const a='00000000-0000-4000-8000-000000000001';
const b='00000000-0000-4000-8000-000000000002';
const sessionId='00000000-0000-4000-8000-000000000003';
const requestId='00000000-0000-4000-8000-000000000004';
const identity={kind:'student',userId:b,sessionId};
const host=new URL(config.publicAppUrl).host;
const env={SUPABASE_URL:new URL(config.identityProvider.issuer).origin,SUPABASE_SECRET_KEY:'sb_secret_'+'fixture',RECOVERY_B_USER_ID:b};
const headers={authorization:'Bearer fixture',origin:'https://'+host,host,'content-type':'application/json'};
const reply=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.body=v;return this;}});
const mock=(status,extra={})=>({env,verifyLogin:async()=>identity,readDeviceState:async()=>({status,requestId}),...extra});
const never=async()=>{throw Error('unexpected upstream');};
const req={method:'POST',url:'/api/device',headers,body:{}};

test('verified Auth claims, not request fields, provide the enrollment session',async()=>{
  const issuer=config.identityProvider.issuer;
  const token=[{alg:'HS256',typ:'JWT'},{iss:issuer}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.fixture';
  const verified=await createLoginVerifier({config,judgeKeySet:async()=>{},
    supabaseClient:{auth:{getClaims:async()=>({data:{claims:{iss:issuer,aud:'authenticated',role:'authenticated',sub:b,session_id:sessionId,exp:Math.floor(Date.now()/1000)+600}}})}}})('Bearer '+token);
  assert.deepEqual(verified,identity);
});

test('approval RPC is scoped to verified session and owner; missing session fails closed',async()=>{
  assert.deepEqual(await readDeviceState({kind:'student',userId:b},{env,fetcher:never}),{status:'unregistered'});
  const state=await readDeviceState(identity,{env,request:true,fetcher:async(url,options)=>{
    assert.equal(url.pathname,'/rest/v1/rpc/device_approval_state');
    assert.deepEqual(JSON.parse(options.body),{p_session:sessionId,p_owner:b,p_request:true});
    assert.equal(options.cache,'no-store');
    return Response.json({status:'pending',requestId});
  }});
  assert.deepEqual(state,{status:'pending',requestId});
});

test('enrollment request creates pending state, never accepts client approval or identity',async()=>{
  const res=reply();
  await handleDevice(req,res,mock('pending',{readDeviceState:async(who,opts)=>{
    assert.deepEqual(who,identity);assert.equal(opts.request,true);return {status:'pending',requestId};
  }}));
  assert.equal(res.code,200);assert.deepEqual(res.body,{status:'pending',requestId});
  assert.equal(res.headers['Cache-Control'],'no-store');
  for(const body of [{approved:true},{status:'approved'},{sessionId},{ownerId:a},{deviceRegistered:true}]){
    const invalid=reply();await handleDevice({...req,body},invalid,mock('approved',{readDeviceState:never}));assert.equal(invalid.code,400);
  }
  const cross=reply();await handleDevice({...req,headers:{...headers,origin:'https://other.invalid'}},cross,mock('approved',{readDeviceState:never}));assert.equal(cross.code,403);
  const anon=reply();await handleDevice({...req,headers:{}},anon,mock('approved',{readDeviceState:never}));assert.equal(anon.code,401);
  const bad=reply();await handleDevice(req,bad,mock('approved',{verifyLogin:async()=>null,readDeviceState:never}));assert.equal(bad.code,401);
  const judge=reply();await handleDevice(req,judge,mock('approved',{verifyLogin:async()=>({kind:'judge',userId:b}),readDeviceState:never}));assert.equal(judge.code,403);
});

test('status reads never enroll; pending, rejected, revoked, expired and failure deny',async()=>{
  const res=reply();
  await handleDevice({...req,method:'GET',body:undefined},res,mock('approved',{readDeviceState:async(who,opts)=>{
    assert.equal(opts.request,false);return {status:'approved',requestId};
  }}));
  assert.equal(res.code,200);assert.equal(res.body.status,'approved');
  for(const state of ['unregistered','pending','rejected','revoked','expired'])assert.equal(await approvedDevice(identity,mock(state)),false);
  assert.equal(await approvedDevice(identity,mock('approved')),true);
  assert.equal(await approvedDevice(identity,{env,readDeviceState:never}),false);
  assert.equal(await approvedDevice({kind:'judge',userId:b},{readDeviceState:never}),true);
});

test('student protection gate denies direct notes CRUD, notices and recovery before DB access',async()=>{
  const old={SUPABASE_URL:process.env.SUPABASE_URL,SUPABASE_SECRET_KEY:process.env.SUPABASE_SECRET_KEY};
  Object.assign(process.env,{SUPABASE_URL:env.SUPABASE_URL,SUPABASE_SECRET_KEY:env.SUPABASE_SECRET_KEY});
  try {
    let upstreamCalls=0;
    const deps=mock('pending',{fetcher:async()=>{upstreamCalls++;throw Error('unexpected data request');}});
    for(const [method,single] of [['GET',false],['POST',false],['GET',true],['PUT',true],['DELETE',true]]){
      const res=reply();
      await handleNotes({method,headers,url:single?'/api/notes/'+LOCAL_NOTE_ID:'/api/notes',
        query:single?{id:LOCAL_NOTE_ID}:{},body:{title:'fixture',body:'fixture'}},res,single,deps);
      assert.equal(res.code,403);assert.equal(res.body.error,'DEVICE_APPROVAL_REQUIRED');
    }
    const notice=reply();await handleZone({method:'GET',url:'/api/announcements',headers},notice,'announcements',deps);
    assert.equal(notice.code,403);assert.equal(notice.body.error,'DEVICE_APPROVAL_REQUIRED');
    const admin=reply();await handleZone({method:'PUT',url:'/api/admin/announcements',headers},admin,'admin_announcements',deps);
    assert.equal(admin.code,403);assert.equal(admin.body.error,'DEVICE_APPROVAL_REQUIRED');
    const restore=reply();await handleRestore({method:'POST',url:'/api/restore',headers,body:{id:LOCAL_NOTE_ID}},restore,deps);
    assert.equal(restore.code,403);assert.equal(restore.body.error,'DEVICE_APPROVAL_REQUIRED');
    assert.equal(upstreamCalls,0);
    const approved=reply();
    await handleNotes({method:'GET',headers,url:'/api/notes/'+LOCAL_NOTE_ID,query:{id:LOCAL_NOTE_ID}},approved,true,
      mock('approved',{fetcher:async url=>{
        assert.equal(url.searchParams.get('owner_id'),'eq.'+b);assert.equal(url.searchParams.get('id'),'eq.'+LOCAL_NOTE_ID);
        return Response.json([{id:LOCAL_NOTE_ID,owner_id:b,title:'fixture',content:'fixture'}]);
      }}));
    assert.equal(approved.code,200);
    const foreign=reply();
    await handleNotes({method:'GET',headers,url:'/api/notes/'+LOCAL_NOTE_ID,query:{id:LOCAL_NOTE_ID}},foreign,true,
      mock('approved',{verifyLogin:async()=>({kind:'student',userId:a,sessionId}),fetcher:async url=>{
        assert.equal(url.searchParams.get('owner_id'),'eq.'+a);return Response.json([]);
      }}));
    assert.equal(foreign.code,404);
  }finally{for(const [key,value] of Object.entries(old)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});

test('PWA contains no protected offline cache or browser storage writes',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../public/manifest.webmanifest',import.meta.url)));
  assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'/');assert.equal(manifest.start_url,'/');
  assert.ok(manifest.icons.some(icon=>icon.sizes==='192x192'));assert.ok(manifest.icons.some(icon=>icon.sizes==='512x512'));
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const worker=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
  assert.match(html,/<section id="signed-in" hidden>/u);
  assert.match(html,/state\.status!==['"]approved['"]/u);
  assert.match(html,/hideProtected\(\)/u);
  assert.doesNotMatch(html,/(localStorage|sessionStorage)\.setItem|indexedDB\.open/u);
  assert.doesNotMatch(worker,/caches\.(open|match|put)|cache\.put/u);
  assert.match(worker,/pathname\.startsWith\('\/api\/'\)/u);
  assert.match(worker,/오프라인 · 자료실 잠김/u);
});
