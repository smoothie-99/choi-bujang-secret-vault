import { appendFile, readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';
import { decide } from './decide.mjs';
import { decide as baseDecide } from '../../src/decider.mjs';

const TTL_MS=15*60*1000;
const RULE_ID='xdr.exfiltration.temporary_deny';
// Local integration only: verifiedDestination must come from a trusted collector,
// not browser headers or fields added to the existing engine request.
export function createResponder({clock=Date.now,logUrl=new URL('../alerts.log',import.meta.url),protectedDestinations=[]}={}){
  const rules=new Map(),protectedSet=new Set(protectedDestinations);
  function prune(now){for(const [ip,rule] of rules)if(rule.expiresAtMs<=now)rules.delete(ip);}
  async function respond(alert){
    const verdict=decide(alert),now=clock();
    prune(now);
    if(verdict.action==='record')return {action:'record',installed:false};
    const destination=alert?.data?.dstip;
    const id=typeof alert?.id==='string'&&/^[a-z]{1,12}-\d{1,8}$/i.test(alert.id)?alert.id:null;
    const canBlock=Boolean(verdict.action==='block'&&verdict.confidence>=0.85&&id&&typeof destination==='string'&&isIP(destination)&&!protectedSet.has(destination));
    const action=canBlock?'block':'alert';
    await appendFile(logUrl,JSON.stringify({at:new Date(now).toISOString(),moduleKey:'exfiltration',alertId:id,action,confidence:verdict.confidence,reason:verdict.reason})+'\n','utf8');
    if(canBlock)rules.set(destination,Object.freeze({ruleId:RULE_ID,destination,alertId:id,expiresAtMs:Math.max(rules.get(destination)?.expiresAtMs??0,now+TTL_MS)}));
    return {action,installed:canBlock};
  }
  function activeRules(){
    prune(clock());
    return [...rules.values()].map(({expiresAtMs,...rule})=>({...rule,expiresAt:new Date(expiresAtMs).toISOString()}));
  }
  async function decideWithXdr(request,{verifiedDestination,base=baseDecide}={}){
    const prior=await base(request);
    prune(clock());
    if(prior?.decision!=='allow'||typeof verifiedDestination!=='string'||!isIP(verifiedDestination)||!rules.has(verifiedDestination))return prior;
    // Local adapter only: engine registration of the extra rule/reason is not provided.
    return {...prior,decision:'deny',reasonCode:'xdr_exfiltration',ruleIds:[...new Set([...prior.ruleIds,RULE_ID])]};
  }
  return {respond,activeRules,decideWithXdr};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const fixture=JSON.parse(await readFile(new URL('../fixtures/exfiltration.json',import.meta.url),'utf8'));
  if(fixture?.schema!=='aleph.xdr.fixture.v1'||fixture.moduleKey!=='exfiltration'||!Array.isArray(fixture.alerts))throw Error('Invalid fixture');
  // Fixture replay protects destinations with normal or ambiguous activity.
  const protectedDestinations=fixture.alerts.filter(a=>decide(a).action!=='block').map(a=>a.data?.dstip).filter(ip=>typeof ip==='string'&&isIP(ip));
  const responder=createResponder({protectedDestinations});
  const counts={block:0,alert:0,record:0};
  for(const a of fixture.alerts)counts[(await responder.respond(a)).action]++;
  const rules=responder.activeRules(),blocked=new Set(rules.map(r=>r.destination));
  let normalDenied=0,blockCandidateAllowed=0,nonBlockDenied=0;
  for(const a of fixture.alerts){
    const request={schema:'aleph.decision.v1',requestId:a.id,deviceRegistered:true,service:'notes',method:'GET',path:'/notes/demo',route:'GET /notes/:id',queryLength:0};
    const verdict=await responder.decideWithXdr(request,{verifiedDestination:a.data?.dstip});
    if(decide(a).action==='record'&&verdict.decision==='deny')normalDenied++;
    if(decide(a).action!=='block'&&verdict.decision==='deny')nonBlockDenied++;
    if(decide(a).action==='block'&&verdict.decision!=='deny')blockCandidateAllowed++;
  }
  console.log(JSON.stringify({counts,activeRuleCount:rules.length,normalDenied,nonBlockDenied,blockCandidateAllowed,mode:'fixture-only'}));
  if(normalDenied||nonBlockDenied||blockCandidateAllowed)process.exitCode=1;
}
