// Only engine-verified exercise events are accepted at this trust boundary.
// No event logging, persistence or revocation side effects.
const WINDOW_MS = 600000;
const LIMIT = 120;

export function detect(events) {
  if (!Array.isArray(events)) throw new TypeError('invalid_detection_events');
  const bySubject = new Map();
  for (const event of events) {
    if (event?.method !== 'GET') continue;
    const subject = event.identity?.sub;
    const at = event.at;
    if (typeof subject !== 'string' || !subject.trim() ||
        typeof at !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/u.test(at)) continue;
    const time = Date.parse(at);
    if (!Number.isFinite(time) || new Date(time).toISOString() !==
        (at.includes('.') ? at : at.replace('Z', '.000Z'))) continue;
    if (!bySubject.has(subject)) bySubject.set(subject, []);
    bySubject.get(subject).push(time);
  }
  // Inclusive 600-second window; deterministic single proposal.
  let first = null;
  for (const [subject, times] of bySubject) {
    times.sort((a, b) => a - b);
    let left = 0;
    for (let right = 0; right < times.length; right++) {
      while (times[right] - times[left] > WINDOW_MS) left++;
      if (right - left + 1 > LIMIT) {
        const time = times[right];
        if (!first || time < first.time || (time === first.time && subject < first.subject)) {
          first = { time, subject };
        }
        break;
      }
    }
  }
  return first
    ? { action: 'propose_revocation', reasonCode: 'burst_read', subject: first.subject }
    : { action: 'observe' };
}
