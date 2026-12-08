import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';

// Only recognized synthetic accounts and safe description vocabulary are emitted.
export function normalizeAlert(alert) {
  const time = typeof alert?.timestamp === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(alert.timestamp) && Number.isFinite(Date.parse(alert.timestamp)) ? alert.timestamp : null;
  const source = typeof alert?.data?.srcip === 'string' && isIP(alert.data.srcip) ? alert.data.srcip : null;
  const account = typeof alert?.data?.srcuser === 'string' && /^user\d{1,4}$/.test(alert.data.srcuser) ? alert.data.srcuser : '[redacted]';
  const level = Number.isInteger(alert?.rule?.level) && alert.rule.level >= 0 && alert.rule.level <= 15 ? alert.rule.level : null;
  const raw = alert?.rule?.description;
  // Fail closed for unknown text, including embedded credentials or identifiers.
  const description = typeof raw === 'string' && raw.length <= 300 && /^(?:[가-힣\s\d.,·~-])+$/u.test(raw) && !/비밀키|토큰|인증키|개인키|비밀번호\s*[:=]/u.test(raw) ? raw : '[redacted]';
  return { timestamp: time, source, account, level, description };
}
export async function readAlerts(url = new URL('../fixtures/brute-force.json', import.meta.url)) {
  const fixture = JSON.parse(await readFile(url, 'utf8'));
  if (fixture?.schema !== 'aleph.xdr.fixture.v1' || fixture.moduleKey !== 'brute-force' || !Array.isArray(fixture.alerts)) throw new Error('Invalid fixture');
  return fixture.alerts.map(normalizeAlert);
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  for (const row of await readAlerts()) console.log(JSON.stringify(row));
}
