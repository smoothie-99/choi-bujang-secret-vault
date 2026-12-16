import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {CASES,emptyRecords,measure,mergeRecords} from '../public/evidence.mjs';
const config=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url)));
const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const origin=new URL(config.publicAppUrl).origin;
const mode=process.argv[2]??'public';
if(!['public','approved','pending','revoked'].includes(mode))throw Error('use public, approved, pending or revoked');
if(mode!=='public'&&!process.env.ALEPH_TEST_TOKEN)throw Error('set ALEPH_TEST_TOKEN privately for the selected session');
const before=await fetch(origin+'/aleph.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
const identity=await before.json();
if(!before.ok||identity.commit!==commit||identity.step!==12||identity.repoUrl!==config.repoUrl)throw Error('local and deployed commit must match');
let records=emptyRecords();
// Do not import previous untrusted JSON. Each invocation is a separate measured run.
const rows=[];
for(const c of CASES.filter(x=>x.group===mode)){
 const row=await measure(c,{origin,commit,token:process.env.ALEPH_TEST_TOKEN,foreignId:process.env.ALEPH_FOREIGN_NOTE_ID});
 rows.push(row);console.log(c.id+': '+row.result+' '+(row.actual??'-')+' '+(row.requestId??'no server ID'));
}
records=mergeRecords(records,rows);
const after=await fetch(origin+'/aleph.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
if(!after.ok||(await after.json()).commit!==commit)throw Error('deployment changed during run; evidence discarded');
const report={schema:'aleph.student.evidence.v1',commit,source:'direct_http',mode,checkedAt:new Date().toISOString(),official:{total:41,verified:0},records};
const serialized=JSON.stringify(report,null,2)+'\n';
mkdirSync(new URL('../artifacts/',import.meta.url),{recursive:true});
const out=new URL('../artifacts/operations-'+mode+'-'+Date.now()+'.json',import.meta.url);
writeFileSync(out,serialized,{flag:'wx'});
console.log('Evidence:',out.pathname,'SHA256:',createHash('sha256').update(serialized).digest('hex'));
console.log('Official 41: unverified; not student test count');
process.exitCode=rows.some(x=>['FAIL','ERROR'].includes(x.result))||rows.every(x=>x.result==='NOT RUN')?1:0;
