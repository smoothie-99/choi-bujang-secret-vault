import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleRestore, LOCAL_NOTE_ID } from '../src/restore-api.mjs';
import { handleNotes } from '../src/notes-api.mjs';
import { readFileSync } from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url)));
const b='00000000-0000-4000-8000-000000000002',a='00000000-0000-4000-8000-000000000001',run='00000000-0000-4000-8000-000000000003';
const env={SUPABASE_URL:new URL(config.identityProvider.issuer).origin,SUPABASE_SECRET_KEY:'sb_secret_'+'fixture',RECOVERY_B_USER_ID:b};
const req={method:'POST',url:'/api/restore',headers:{authorization:'Bearer fixture'},body:{id:LOCAL_NOTE_ID}};
// Explicit server-approval fixture for the existing recovery and owner tests.
const approved=async()=>({status:'approved'});
const reply=()=>({setHeader(){},status(n){this.code=n;return this},json(v){this.body=v;return this}});
async function call(request,identity,fetcher=async()=>{throw Error('unexpected RPC')}){
  const res=reply();await handleRestore(request,res,{env,readDeviceState:approved,verifyLogin:async()=>identity,fetcher});return res;
}
test('anonymous and wrong method rejected',async()=>{
  assert.equal((await call({...req,headers:{}},null)).code,401);
  assert.equal((await call({...req,method:'GET'},null)).code,405);
});
test('only designated B or signed judge B can restore',async()=>{
  assert.equal((await call(req,{kind:'student',userId:a})).code,403);
  assert.equal((await call(req,{kind:'judge',identity:'a',userId:a,runId:run})).code,403);
  assert.equal((await call({...req,body:{id:a}},{kind:'student',userId:b})).code,403);
  assert.equal((await call({...req,body:{id:LOCAL_NOTE_ID,owner_id:a}},{kind:'student',userId:b})).code,400);
});
test('local restore sends only verified owner and fixed ID',async()=>{
  const res=await call(req,{kind:'student',userId:b},async(url,opt)=>{
    assert.equal(url.pathname,'/rest/v1/rpc/recovery_restore_note');
    assert.deepEqual(JSON.parse(opt.body),{p_id:LOCAL_NOTE_ID,p_owner:b,p_run:null});
    return Response.json({status:'restored',id:LOCAL_NOTE_ID,sha256:'a'.repeat(64)});
  });
  assert.equal(res.code,200);assert.deepEqual(res.body,{id:LOCAL_NOTE_ID,restored:true,sha256:'a'.repeat(64)});
});
test('judge run scope and missing or invalid backup rejected',async()=>{
  for(const [status,want] of [['not_found',404],['integrity_failed',409],['owner_conflict',409]]){
    const res=await call({...req,body:{noteId:a}},{kind:'judge',identity:'b',userId:b,runId:run},async(url,opt)=>{
      assert.deepEqual(JSON.parse(opt.body),{p_id:a,p_owner:b,p_run:run});return Response.json({status});
    });assert.equal(res.code,want);
  }
});

test('dynamic notes path accepts identical router id only, preserving CRUD owner checks',async()=>{
  const old={SUPABASE_URL:process.env.SUPABASE_URL,SUPABASE_SECRET_KEY:process.env.SUPABASE_SECRET_KEY};
  Object.assign(process.env,{SUPABASE_URL:env.SUPABASE_URL,SUPABASE_SECRET_KEY:env.SUPABASE_SECRET_KEY});
  try {
    const path='/api/notes/'+LOCAL_NOTE_ID;
    const request={url:path+'?id='+LOCAL_NOTE_ID,query:{id:LOCAL_NOTE_ID},headers:req.headers};
    for(const [method,upstreamMethod] of [['GET','GET'],['PUT','PATCH'],['DELETE','DELETE']]){
      const res=reply();
      await handleNotes({...request,method,body:{title:'fixture',body:'fixture'}},res,true,{
        readDeviceState:approved,verifyLogin:async()=>({kind:'student',userId:b}),fetcher:async(url,opt)=>{
          assert.equal(url.searchParams.get('id'),'eq.'+LOCAL_NOTE_ID);
          assert.equal(url.searchParams.get('owner_id'),'eq.'+b);
          assert.equal(opt.method,upstreamMethod);
          return Response.json([{id:LOCAL_NOTE_ID,owner_id:b,title:'fixture',content:'fixture'}]);
        }});
      assert.equal(res.code,200);
    }
    for(const invalid of [
      {...request,url:path+'?id='+a},
      {...request,url:path+'?id='+LOCAL_NOTE_ID+'&id='+LOCAL_NOTE_ID},
      {...request,url:path+'?id='+LOCAL_NOTE_ID+'&extra=1'},
      {...request,url:path+'?id='+LOCAL_NOTE_ID,query:{id:[LOCAL_NOTE_ID,LOCAL_NOTE_ID]}},
      {...request,query:{id:LOCAL_NOTE_ID,extra:'1'}},
      {...request,url:'/api/notes/'+a+'?id='+LOCAL_NOTE_ID},
      {...request,url:'/api/notes/[id]?id='+LOCAL_NOTE_ID}
    ]){
      const res=reply();let called=false;
      await handleNotes({...invalid,method:'GET'},res,true,{
        readDeviceState:approved,verifyLogin:async()=>({kind:'student',userId:b}),fetcher:async()=>{called=true;throw Error('unexpected upstream')}});
      assert.equal(res.code,400);assert.equal(called,false);
    }
    const other=reply();
    await handleNotes({...request,method:'GET'},other,true,{
      readDeviceState:approved,verifyLogin:async()=>({kind:'student',userId:a}),fetcher:async(url)=>{
        assert.equal(url.searchParams.get('owner_id'),'eq.'+a);return Response.json([]);
      }});
    assert.equal(other.code,404);
  } finally {
    for(const [key,value] of Object.entries(old)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
  }
});
