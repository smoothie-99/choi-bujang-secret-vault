import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';

// Allow the fixture's descriptive vocabulary; never print raw request data.
function safeDescription(value) {
  if(typeof value!=='string'||value.length>300||/비밀|토큰|인증키|개인키|비밀번호|password|secret|token|bearer|apikey|credential/i.test(value)) return '[redacted]';
  return /^(?:[가-힣\s.,~-]|[0-9]|user\d{1,4}|admin\d{1,4}|svc-lab)+$/u.test(value)&&! /\d{6,}/.test(value)?value:'[redacted]';
}
export function normalizeAlert(alert) {
  const stamp=alert?.timestamp;
  const timestamp=typeof stamp==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)&&Number.isFinite(Date.parse(stamp))?stamp:null;
  const source=typeof alert?.data?.srcip==='string'&&isIP(alert.data.srcip)?alert.data.srcip:null;
  const user=alert?.data?.srcuser;
  const account=user==null?null:typeof user==='string'&&/^(?:user\d{1,4}|admin\d{1,4}|svc-lab)$/.test(user)?user:'[redacted]';
  const level=Number.isInteger(alert?.rule?.level)&&alert.rule.level>=0&&alert.rule.level<=15?alert.rule.level:null;
  return {timestamp,source,account,level,description:safeDescription(alert?.rule?.description)};
}
export async function readAlerts(url=new URL('../fixtures/exfiltration.json',import.meta.url)){
  const fixture=JSON.parse(await readFile(url,'utf8'));
  if(fixture?.schema!=='aleph.xdr.fixture.v1'||fixture.moduleKey!=='exfiltration'||!Array.isArray(fixture.alerts))throw Error('Invalid fixture');
  return fixture.alerts.map(normalizeAlert);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  for(const row of await readAlerts())console.log(JSON.stringify(row));
}
