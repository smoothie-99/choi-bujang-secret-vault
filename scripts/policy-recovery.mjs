import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync, lstatSync, realpathSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
const ROOT=resolve(import.meta.dirname,'..');
const VERSION='b235c81e4e7141546620b3b1e4e5c8c3787e72fe';
const PATHS=['src/decider.mjs','allowedRoutes.json','sql/04-notes-rls.sql','sql/05-notes-origin-lockdown.sql','sql/08-resource-zones.sql'];
const hash=b=>createHash('sha256').update(b).digest('hex');
const git=path=>execFileSync('git',['-C',ROOT,'show',VERSION+':'+path],{timeout:5000,maxBuffer:1024*1024});
const trusted=path=>path==='allowedRoutes.json'?Buffer.from(JSON.stringify(JSON.parse(git('aleph.config.json')).allowedRoutes,null,2)+'\n'):git(path);
const base=join(ROOT,'artifacts','policy-recovery');
const safe=join(base,'verified'), trial=join(base,'trial');
function guard(path){
  const rel=path.slice(ROOT.length+1).split(/[\\/]/);
  let dir=ROOT;
  for(const part of rel){dir=join(dir,part);if(existsSync(dir)&&lstatSync(dir).isSymbolicLink())throw Error('symlink forbidden');}
  if(existsSync(path)&&!realpathSync(path).startsWith(realpathSync(ROOT)+ (process.platform==='win32'?'\\':'/')))throw Error('outside workspace');
}
function put(path,bytes){guard(path);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,bytes,{flag:'wx'});}
function read(path){guard(path);return readFileSync(path);}
function verify(){
  const manifest=JSON.parse(read(join(safe,'manifest.json')));
  if(manifest.version!==VERSION||Object.keys(manifest.hashes??{}).sort().join()!==[...PATHS].sort().join())throw Error('invalid manifest');
  for(const path of PATHS){
    const expected=hash(trusted(path));
    if(manifest.hashes[path]!==expected||hash(read(join(safe,path)))!==expected)throw Error('backup integrity failed: '+path);
  }
  return manifest;
}
function changed(manifest){
  return PATHS.filter(path=>hash(read(join(trial,path)))!==manifest.hashes[path]);
}
const command=process.argv[2];
try{
  guard(base);
  if(command==='backup'){
    if(existsSync(base))throw Error('workspace exists; preserve it and use a new clone for another rehearsal');
    const hashes={};
    for(const path of PATHS){const bytes=trusted(path);hashes[path]=hash(bytes);put(join(safe,path),bytes);put(join(trial,path),bytes);}
    put(join(safe,'manifest.json'),JSON.stringify({version:VERSION,hashes},null,2)+'\n');
    verify();console.log('Verified policy backup:',VERSION);
  }else if(command==='simulate'){
    const m=verify();if(changed(m).length)throw Error('trial already changed');
    const path=join(trial,'src/decider.mjs');
    const before=read(path).toString('utf8');
    const after=before.replace("if (!allowedResource(request)) {","if (false) {");
    if(after===before)throw Error('simulation marker missing');
    writeFileSync(path,after);
    console.log('Trial only: resource route enforcement disabled');
  }else if(command==='plan'||command==='restore'){
    const m=verify();const paths=changed(m);
    console.log(JSON.stringify({version:VERSION,changed:paths},null,2));
    if(command==='restore'){
      if(process.argv[3]!=='--confirm')throw Error('run plan then restore --confirm');
      for(const path of paths){const target=join(trial,path);guard(target);writeFileSync(target,read(join(safe,path)));}
      if(changed(m).length)throw Error('restore verification failed');
      console.log('Trial policy restored; verified hashes match');
    }
  }else throw Error('use backup, simulate, plan or restore --confirm');
}catch(e){console.error('Policy recovery:',e.message);process.exitCode=1;}
