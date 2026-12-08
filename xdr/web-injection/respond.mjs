import { appendFile, readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { pathToFileURL } from 'node:url';
import { decide } from './decide.mjs';

const TTL_MS = 15 * 60 * 1000;
const RULE_ID = 'xdr.web_injection.temporary_deny';

// Isolated, in-memory rules. Only a trusted collector may supply alerts.
// Never infer source IP from an unverified browser header or the ZTNA request.
export function createResponder({ clock = Date.now, logUrl = new URL('../alerts.log', import.meta.url), protectedAddresses = [] } = {}) {
  const rules = new Map();
  const protectedSet = new Set(protectedAddresses);
  const prune = now => { for (const [ip, rule] of rules) if (rule.expiresAtMs <= now) rules.delete(ip); };
  async function respond(alert) {
    const verdict = decide(alert);
    const id = typeof alert?.id === 'string' && /^[a-z]{1,12}-\d{1,8}$/i.test(alert.id) ? alert.id : null;
    const source = alert?.data?.srcip;
    const validSource = typeof source === 'string' && isIP(source) === 4;
    const now = clock();
    prune(now);
    if (verdict.action === 'record') return { action: 'record', installed: false };
    const canBlock = verdict.action === 'block' && verdict.confidence >= 0.85 && id && validSource && !protectedSet.has(source);
    const action = canBlock ? 'block' : 'alert';
    // Persist the safe audit entry before installing a candidate.
    await appendFile(logUrl, JSON.stringify({ at: new Date(now).toISOString(), moduleKey: 'web-injection', alertId: id, action, confidence: verdict.confidence, reason: verdict.reason }) + '\n', 'utf8');
    if (canBlock) {
      const existing = rules.get(source);
      rules.set(source, Object.freeze({ ruleId: RULE_ID, source, alertId: id,
        expiresAtMs: Math.max(existing?.expiresAtMs ?? 0, now + TTL_MS) }));
    }
    return { action, installed: Boolean(canBlock) };
  }
  function activeRules() {
    prune(clock());
    return [...rules.values()].map(({ expiresAtMs, ...rule }) => ({ ...rule, expiresAt: new Date(expiresAtMs).toISOString() }));
  }
  // Additional gate, never replaces existing policy. The trusted integration
  // must provide verifiedSource separately; current engine contract cannot.
  async function decideWithXdr(request, { verifiedSource, baseDecide } = {}) {
    if (typeof baseDecide !== 'function') throw new TypeError('baseDecide required');
    const base = await baseDecide(request);
    prune(clock());
    if (base?.decision !== 'allow') return base;
    if (typeof verifiedSource !== 'string' || !isIP(verifiedSource)) return base;
    if (!rules.has(verifiedSource)) return base;
    // Only a local integration decision; registration of reason code and
    // rule ID with the operating engine is required before real deployment.
    return { ...base, decision: 'deny', reasonCode: 'xdr_web_injection', ruleIds: [...new Set([...(base.ruleIds ?? []), RULE_ID])] };
  }
  return { respond, activeRules, decideWithXdr };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const fixture = JSON.parse(await readFile(new URL('../fixtures/web-injection.json', import.meta.url), 'utf8'));
  if (fixture?.schema !== 'aleph.xdr.fixture.v1' || fixture.moduleKey !== 'web-injection' || !Array.isArray(fixture.alerts)) throw new Error('Invalid fixture');
  // Replay only: synthetic successful low-risk events protect shared addresses.
  const protectedAddresses = fixture.alerts.filter(a => decide(a).action === 'record').map(a => a?.data?.srcip).filter(ip => typeof ip === 'string' && isIP(ip));
  const responder = createResponder({ protectedAddresses });
  const counts = { block: 0, alert: 0, record: 0 };
  for (const alert of fixture.alerts) counts[(await responder.respond(alert)).action]++;
  // Mock allow is for testing the additional gate, not the real starter policy.
  const baseDecide = async request => ({ schema: 'aleph.decision.v1', requestId: request.requestId, decision: 'allow', reasonCode: 'approved', ruleIds: [] });
  const blocked = new Set(responder.activeRules().map(rule => rule.source));
  let normalDenied = 0;
  let blockCandidateAllowed = 0;
  for (const alert of fixture.alerts) {
    const verdict = await responder.decideWithXdr({ requestId: alert.id }, { verifiedSource: alert.data?.srcip, baseDecide });
    if (decide(alert).action === 'record' && verdict.decision === 'deny') normalDenied++;
    if (blocked.has(alert.data?.srcip) && verdict.decision !== 'deny') blockCandidateAllowed++;
  }
  console.log(JSON.stringify({ counts, activeRuleCount: blocked.size, normalDenied, blockCandidateAllowed, mode: 'fixture-only' }));
  if (normalDenied || blockCandidateAllowed) process.exitCode = 1;
}
