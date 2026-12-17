import { appendFile, readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';
import { decide } from './decide.mjs';
import { decide as baseDecide } from '../../src/decider.mjs';

const TTL_MS=15*60*1000;
const RULE_ID='xdr.privilege.temporary_deny';
// Local adapter: trusted account/session mapping must be supplied separately.
// A username alone is not a verified engine subject or session identifier.
export function createResponder({clock=Date.now,logUrl=new URL('../alerts.log',import.meta.url),protectedScopes=[]}={}){
  const rules=new Map(),protectedSet=new Set(protectedScopes);
  function scope(account,source){
    return typeof account==='string'&&/^(?:user\d{1,4}|admin\d{1,4}|svc-lab)$/.test(account)&&typeof source==='string'&&isIP(source)?JSON.stringify([account,source]):null;
  }
  function prune(now){for(const [key,rule] of rules)if(rule.expiresAtMs<=now)rules.delete(key);}
  async function respond(alert){
    const verdict=decide(alert),now=clock();
    prune(now);
    if(verdict.action==='record')return {action:'record',installed:false};
    const account=alert?.data?.srcuser,source=alert?.data?.srcip,key=scope(account,source);
    const id=typeof alert?.id==='string'&&/^[a-z]{1,12}-\d{1,8}$/i.test(alert.id)?alert.id:null;
    const canBlock=Boolean(verdict.action==='block'&&verdict.confidence>=0.85&&id&&key&&!protectedSet.has(key));
    const action=canBlock?'block':'alert';
    await appendFile(logUrl,JSON.stringify({at:new Date(now).toISOString(),moduleKey:'privilege',alertId:id,action,confidence:verdict.confidence,reason:verdict.reason})+'\n','utf8');
    if(canBlock)rules.set(key,Object.freeze({ruleId:RULE_ID,account,source,alertId:id,expiresAtMs:Math.max(rules.get(key)?.expiresAtMs??0,now+TTL_MS)}));
    return {action,installed:canBlock};
  }
  function activeRules(){
    prune(clock());
    return [...rules.values()].map(({expiresAtMs,...rule})=>({...rule,expiresAt:new Date(expiresAtMs).toISOString()}));
  }
  async function decideWithXdr(request,{verifiedAccount,verifiedSource,base=baseDecide}={}){
    const prior=await base(request);
    prune(clock());
    const key=scope(verifiedAccount,verifiedSource);
    if(prior?.decision!=='allow'||!key||!rules.has(key))return prior;
    // This extra reason/rule needs engine registration before production use.
    return {...prior,decision:'deny',reasonCode:'xdr_privilege',ruleIds:[...new Set([...prior.ruleIds,RULE_ID])]};
  }
  return {respond,activeRules,decideWithXdr};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const fixture=JSON.parse(await readFile(new URL('../fixtures/privilege.json',import.meta.url),'utf8'));
  if(fixture?.schema!=='aleph.xdr.fixture.v1'||fixture.moduleKey!=='privilege'||!Array.isArray(fixture.alerts))throw Error('Invalid fixture');
  const protectedScopes=fixture.alerts.filter(a=>decide(a).action!=='block').map(a=>JSON.stringify([a.data?.srcuser,a.data?.srcip]));
  const responder=createResponder({protectedScopes});
  const counts={block:0,alert:0,record:0};
  for(const a of fixture.alerts)counts[(await responder.respond(a)).action]++;
  const rules=responder.activeRules();
  let normalDenied=0,nonBlockDenied=0,blockCandidateAllowed=0;
  for(const a of fixture.alerts){
    const request={schema:'aleph.decision.v1',requestId:a.id,deviceRegistered:true,service:'notes',method:'GET',path:'/notes/demo',route:'GET /notes/:id',queryLength:0};
    const verdict=await responder.decideWithXdr(request,{verifiedAccount:a.data?.srcuser,verifiedSource:a.data?.srcip});
    const expected=decide(a).action;
    if(expected==='record'&&verdict.decision==='deny')normalDenied++;
    if(expected!=='block'&&verdict.decision==='deny')nonBlockDenied++;
    if(expected==='block'&&verdict.decision!=='deny')blockCandidateAllowed++;
  }
  console.log(JSON.stringify({counts,activeRuleCount:rules.length,normalDenied,nonBlockDenied,blockCandidateAllowed,mode:'fixture-only'}));
  if(normalDenied||nonBlockDenied||blockCandidateAllowed)process.exitCode=1;
}
