import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide, RULE_IDS } from '../src/decider.mjs';
import { fixtureRequests } from '../scripts/fixture-7.mjs';
import { handleZone } from '../src/resource-api.mjs';
import { handleNotes } from '../src/notes-api.mjs';
import { readFileSync } from 'node:fs';

const config = JSON.parse(readFileSync(new URL('../aleph.config.json', import.meta.url)));
const a = '00000000-0000-4000-8000-000000000001';
const b = '00000000-0000-4000-8000-000000000002';
const noteId = '00000000-0000-4000-8000-000000000003';
const env = { SUPABASE_URL: new URL(config.identityProvider.issuer).origin, SUPABASE_SECRET_KEY: 'sb_secret_' + 'fixture', INSTRUCTOR_USER_IDS: a };
const auth = { authorization: 'Bearer fixture' };
const reply = () => ({ code: 0, headers: {}, setHeader(k,v){this.headers[k]=v;}, status(n){this.code=n;return this;}, json(v){this.body=v;return this;} });
const verify = userId => async () => ({ kind:'student', userId });
// Explicit mock of the stage-11 server approval; ownership tests remain independent.
const approved = async () => ({status:'approved'});
const never = async () => { throw new Error('unexpected upstream'); };

test('stage 8 exact resource policy and prior rules', async () => {
  const { normal, suspicious } = fixtureRequests();
  const notice = { service:'announcements', path:'/announcements', route:'GET /announcements' };
  const cases = [
    [normal,'allow'], [suspicious,'step_up'],
    [{...suspicious,stepUp:{verified:true,authAgeSeconds:60}},'allow'],
    [{...normal,deviceRegistered:false},'deny'],
    [{...normal,path:'/api/notes/demo',route:'GET /api/notes/:id'},'allow'],
    [{...normal,method:'PUT',route:'PUT /notes/:id'},'allow'],
    [{...normal,method:'DELETE',route:'DELETE /notes/:id'},'allow'],
    [{...normal,path:'/notes',route:'GET /notes'},'deny'],
    [{...normal,path:'/notes/export'},'deny'],
    [{...normal,path:'/notes/demo/extra'},'deny'],
    [{...normal,path:'/notes/%2f'},'deny'],
    [{...normal,queryLength:4},'deny'],
    [{...normal,route:'GET /api/notes/:id'},'deny'],
    [{...normal,service:'instructor'},'deny'],
    [{...normal,...notice},'allow'],
    ...['POST','PUT','PATCH','DELETE'].map(method => [{...normal,...notice,method,route:method+' /announcements'},'deny']),
    [{...normal,service:'unknown'},'deny'],
    [{...suspicious,path:'/notes',route:'GET /notes',stepUp:{verified:true,authAgeSeconds:60}},'deny'],
  ];
  for (const [req,want] of cases) {
    const out = await decide(req);
    assert.equal(out.decision,want);
    assert.equal(out.requestId,req.requestId);
    assert.equal(Object.keys(out).sort().join(','),'decision,reasonCode,requestId,ruleIds,schema');
    assert.ok(out.ruleIds.every(x=>RULE_IDS.includes(x)));
  }
  assert.deepEqual(config.allowedRoutes,['GET /api/notes/:id','PUT /api/notes/:id','DELETE /api/notes/:id','GET /api/announcements']);
});

test('announcement is authenticated read-only and instructor route is denied', async () => {
  const deps = { env, readDeviceState:approved,verifyLogin:verify(b), fetcher:never };
  const read = reply();
  await handleZone({method:'GET',url:'/api/announcements',headers:auth},read,'announcements',{...deps,fetcher:async url=>{
    assert.equal(url.pathname,'/rest/v1/announcements');
    return Response.json([{id:'class-notice',title:'fixture',body:'fixture'}]);
  }});
  assert.equal(read.code,200); assert.equal(read.body.resourceId,'announcements');
  for (const method of ['POST','PUT','PATCH','DELETE']) {
    const res=reply(); await handleZone({method,headers:auth},res,'announcements',deps); assert.equal(res.code,405);
  }
  const anon=reply(); await handleZone({method:'GET'},anon,'announcements',deps); assert.equal(anon.code,401);
  const hidden=reply(); await handleZone({method:'GET',headers:auth},hidden,'instructor',deps); assert.equal(hidden.code,403);
});

test('admin permission comes from verified user and server allowlist, not role input', async () => {
  const request={method:'PUT',url:'/api/admin/announcements',headers:auth,body:{title:'fixture',body:'fixture'}};
  const denied=reply();
  await handleZone({...request,body:{...request.body,role:'instructor'}},denied,'admin_announcements',{env,readDeviceState:approved,verifyLogin:verify(b),fetcher:never});
  assert.equal(denied.code,403);
  const judge=reply();
  await handleZone(request,judge,'admin_announcements',{env,readDeviceState:approved,verifyLogin:async()=>({kind:'judge',userId:a}),fetcher:never});
  assert.equal(judge.code,403);
  const allowed=reply();
  await handleZone(request,allowed,'admin_announcements',{env,readDeviceState:approved,verifyLogin:verify(a),fetcher:async(url,options)=>{
    assert.equal(url.searchParams.get('id'),'eq.class-notice'); assert.equal(options.method,'PATCH');
    return Response.json([{id:'class-notice',title:'fixture',body:'fixture'}]);
  }});
  assert.equal(allowed.code,200);
});

test('notes use verified owner and exact API path', async () => {
  const old={SUPABASE_URL:process.env.SUPABASE_URL,SUPABASE_SECRET_KEY:process.env.SUPABASE_SECRET_KEY};
  Object.assign(process.env,{SUPABASE_URL:env.SUPABASE_URL,SUPABASE_SECRET_KEY:env.SUPABASE_SECRET_KEY});
  try {
    const req={method:'GET',url:'/api/notes/'+noteId,query:{id:noteId},headers:auth};
    const own=reply(); await handleNotes(req,own,true,{readDeviceState:approved,verifyLogin:verify(a),fetcher:async url=>{
      assert.equal(url.searchParams.get('owner_id'),'eq.'+a); assert.equal(url.searchParams.get('id'),'eq.'+noteId);
      return Response.json([{id:noteId,owner_id:a,title:'fixture',content:'fixture'}]);
    }}); assert.equal(own.code,200);
    const other=reply(); await handleNotes(req,other,true,{readDeviceState:approved,verifyLogin:verify(b),fetcher:async url=>{
      assert.equal(url.searchParams.get('owner_id'),'eq.'+b); return Response.json([]);
    }}); assert.equal(other.code,404);
    const wrong=reply(); await handleNotes(req,wrong,true,{readDeviceState:approved,verifyLogin:verify(b),fetcher:async()=>Response.json([{id:noteId,owner_id:a,title:'fixture',content:'fixture'}])}); assert.equal(wrong.code,403);
    const query=reply(); await handleNotes({...req,url:req.url+'?id='+b},query,true,{readDeviceState:approved,verifyLogin:verify(a),fetcher:never}); assert.equal(query.code,400);
    const spoof=reply(); await handleNotes({...req,method:'PUT',body:{title:'fixture',body:'fixture',role:'instructor'}},spoof,true,{readDeviceState:approved,verifyLogin:verify(a),fetcher:never}); assert.equal(spoof.code,403);
  } finally { for(const [key,value] of Object.entries(old)) {if(value===undefined)delete process.env[key];else process.env[key]=value;} }
});
