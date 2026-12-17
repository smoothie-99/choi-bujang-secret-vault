import { appendFile, readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';
import { decide } from './decide.mjs';
import { decide as baseDecide } from '../../src/decider.mjs';

const TTL_MS=15*60*1000;
const RULE_ID='xdr.persistence.temporary_deny';
// Local integration only: verifiedSource must come from a trusted collector,
// not browser headers or fields added to the existing engine request.
export function createResponder({clock=Date.now,logUrl=new URL('../alerts.log',import.meta.url),protectedAddresses=[]}={}){
  const rules=new Map(),protectedSet=new Set(protectedAddresses);
  function prune(now){for(const [ip,rule] of rules)if(rule.expiresAtMs<=now)rules.delete(ip);}
  async function respond(alert){
    const verdict=decide(alert),now=clock();
    prune(now);
    if(verdict.action==='record')return {action:'record',installed:false};
    const source=alert?.data?.srcip;
    const id=typeof alert?.id==='string'&&/^[a-z]{1,12}-\d{1,8}$/i.test(alert.id)?alert.id:null;
    const canBlock=Boolean(verdict.action==='block'&&verdict.confidence>=0.85&&id&&typeof source==='string'&&isIP(source)&&!protectedSet.has(source));
    const action=canBlock?'block':'alert';
    await appendFile(logUrl,JSON.stringify({at:new Date(now).toISOString(),moduleKey:'persistence',alertId:id,action,confidence:verdict.confidence,reason:verdict.reason})+'\n','utf8');
    if(canBlock)rules.set(source,Object.freeze({ruleId:RULE_ID,source,alertId:id,expiresAtMs:Math.max(rules.get(source)?.expiresAtMs??0,now+TTL_MS)}));
    return {action,installed:canBlock};
  }
  function activeRules(){
    prune(clock());
    return [...rules.values()].map(({expiresAtMs,...rule})=>({...rule,expiresAt:new Date(expiresAtMs).toISOString()}));
  }
  async function decideWithXdr(request,{verifiedSource,base=baseDecide}={}){
    const prior=await base(request);
    prune(clock());
    if(prior?.decision!=='allow'||typeof verifiedSource!=='string'||!isIP(verifiedSource)||!rules.has(verifiedSource))return prior;
    // Local adapter only: engine registration of the extra rule/reason is not provided.
    return {...prior,decision:'deny',reasonCode:'xdr_persistence',ruleIds:[...new Set([...prior.ruleIds,RULE_ID])]};
  }
  return {respond,activeRules,decideWithXdr};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const fixture=JSON.parse(await readFile(new URL('../fixtures/persistence.json',import.meta.url),'utf8'));
  if(fixture?.schema!=='aleph.xdr.fixture.v1'||fixture.moduleKey!=='persistence'||!Array.isArray(fixture.alerts))throw Error('Invalid fixture');
  // Fixture replay protects addresses with normal or ambiguous activity.
  const protectedAddresses=fixture.alerts.filter(a=>decide(a).action!=='block').map(a=>a.data?.srcip).filter(ip=>typeof ip==='string'&&isIP(ip));
  const responder=createResponder({protectedAddresses});
  const counts={block:0,alert:0,record:0};
  for(const a of fixture.alerts)counts[(await responder.respond(a)).action]++;
  const rules=responder.activeRules(),blocked=new Set(rules.map(r=>r.source));
  let normalDenied=0,blockCandidateAllowed=0,nonBlockDenied=0;
  for(const a of fixture.alerts){
    const request={schema:'aleph.decision.v1',requestId:a.id,deviceRegistered:true,service:'notes',method:'GET',path:'/notes/demo',route:'GET /notes/:id',queryLength:0};
    const verdict=await responder.decideWithXdr(request,{verifiedSource:a.data?.srcip});
    if(decide(a).action==='record'&&verdict.decision==='deny')normalDenied++;
    if(decide(a).action!=='block'&&verdict.decision==='deny')nonBlockDenied++;
    if(blocked.has(a.data?.srcip)&&verdict.decision!=='deny')blockCandidateAllowed++;
  }
  console.log(JSON.stringify({counts,activeRuleCount:rules.length,normalDenied,nonBlockDenied,blockCandidateAllowed,mode:'fixture-only'}));
  if(normalDenied||nonBlockDenied||blockCandidateAllowed)process.exitCode=1;
}
