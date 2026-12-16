import { readFileSync } from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../aleph.config.json',import.meta.url)));
const app=new URL(process.argv[2]??config.publicAppUrl);
if(app.protocol!=='https:'||app.username||app.password||app.search||app.hash||app.pathname!=='/'||!app.hostname.endsWith('.vercel.app'))throw Error('Use your HTTPS Vercel app root');
let failed=0;
async function check(label,path,inspect,init={}){
  try{
    const res=await fetch(new URL(path,app),{...init,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    const ok=await inspect(res);
    console.log(label+': HTTP '+res.status+' '+(ok?'PASS':'FAIL'));if(!ok)failed++;
  }catch{console.log(label+': request failed');failed++;}
}
const noStore=res=>/no-store/i.test(res.headers.get('cache-control')??'');
await check('PWA manifest','/manifest.webmanifest',async res=>{
  const m=await res.json();return res.ok&&m.display==='standalone'&&m.start_url==='/'&&m.scope==='/'&&m.icons?.some(x=>x.sizes==='192x192')&&m.icons?.some(x=>x.sizes==='512x512');
});
await check('192 icon','/icons/vault-192.png',async res=>res.ok&&/image\/png/i.test(res.headers.get('content-type')??''));
await check('512 icon','/icons/vault-512.png',async res=>res.ok&&/image\/png/i.test(res.headers.get('content-type')??''));
await check('Public shell','/',async res=>res.ok&&noStore(res)&&/manifest\.webmanifest/u.test(await res.text()));
await check('Offline worker','/sw.js',async res=>res.ok&&/오프라인 · 자료실 잠김/u.test(await res.text()));
for(const method of ['GET','POST']){
  await check('Anonymous enrollment '+method,'/api/device',async res=>res.status===401&&noStore(res)&&(await res.json()).error==='UNAUTHORIZED',{method});
}
console.log('Public HTTP checks only; authenticated approval, installation and offline behavior require browser verification.');
process.exitCode=failed?1:0;
