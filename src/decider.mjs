// Only the ALEPH engine may supply this verified request contract.
// judge_fixture is a synthetic risk source, never evidence of a real location.
export const RULE_IDS = Object.freeze(['device_registered', 'step_up_required', 'resource_zone']);

// Exercise thresholds, not production behavioral baselines.
const RISK_WINDOW_SECONDS = 300;
const RISK_COUNT_THRESHOLD = 20;
const MAX_AUTH_AGE_SECONDS = 900;

function readFixtureRisk(request) {
  const signals = request.signals;
  if (signals?.source !== 'judge_fixture') return null;
  const hour = signals.hour;
  const network = signals.network;
  const events = request.recentEvents;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 ||
      !['usual', 'unusual'].includes(network) ||
      !Array.isArray(events) || events.length > 12) return null;
  let count = 0;
  for (const event of events) {
    if (!event || typeof event.kind !== 'string' ||
        !Number.isInteger(event.ageSeconds) || event.ageSeconds < 0 ||
        !Number.isSafeInteger(event.count) || event.count < 0) return null;
    if (event.kind === 'risk_signal' && event.ageSeconds <= RISK_WINDOW_SECONDS) {
      count = Math.min(RISK_COUNT_THRESHOLD, count + Math.min(event.count, RISK_COUNT_THRESHOLD));
    }
  }
  // Missing or unknown signals are not replaced by invented normal values.
  // Region alone is deliberately not a condition.
  return { unusualHour: hour < 6, unusualNetwork: network === 'unusual', repeatedRisk: count >= RISK_COUNT_THRESHOLD };
}

function hasVerifiedStepUp(request) {
  const stepUp = request.stepUp;
  return stepUp?.verified === true &&
    Number.isInteger(stepUp.authAgeSeconds) &&
    stepUp.authAgeSeconds >= 0 && stepUp.authAgeSeconds <= MAX_AUTH_AGE_SECONDS;
}

// The engine's logical paths and the deployed /api paths are explicit aliases.
function allowedResource(request) {
  if (request.queryLength !== 0 || typeof request.path !== 'string') return false;
  const { service, method, path, route } = request;
  if (service === 'notes' && ['GET', 'PUT', 'DELETE'].includes(method)) {
    const match = /^(\/api)?\/notes\/([A-Za-z0-9_-]+)$/u.exec(path);
    if (!match || match[0] !== path || ['export','import','search','bulk','list','admin'].includes(match[2].toLowerCase())) return false;
    return route === method + ' ' + (match[1] || '') + '/notes/:id';
  }
  if (service === 'announcements' && method === 'GET') {
    return ['/announcements','/api/announcements'].includes(path) && route === 'GET ' + path;
  }
  return false;
}

export async function decide(request) {
  const response = (decision, reasonCode, ruleIds) => ({
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision, reasonCode, ruleIds,
  });
  if (request.deviceRegistered !== true) {
    return response('deny', 'device_not_registered', [RULE_IDS[0]]);
  }
  if (!allowedResource(request)) {
    return response('deny', 'route_not_allowed', [RULE_IDS[0], RULE_IDS[2]]);
  }
  const risk = readFixtureRisk(request);
  if (risk?.unusualHour && risk.unusualNetwork && risk.repeatedRisk) {
    // The engine must independently verify fresh authentication for this request.
    if (!hasVerifiedStepUp(request)) {
      return response('step_up', 'step_up_required', [...RULE_IDS]);
    }
    return response('allow', 'approved', [...RULE_IDS]);
  }
  // No synthetic composite trigger: retain the verified engine's baseline policy.
  return response('allow', 'approved', [RULE_IDS[0], RULE_IDS[2]]);
}
