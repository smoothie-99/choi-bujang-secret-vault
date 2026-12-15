import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detect } from '../src/detect.mjs';

const start = Date.UTC(2026, 9, 1);
const event = (ms, sub = 'learner_fixture', method = 'GET') => ({
  at: new Date(start + ms).toISOString(), method, identity: { sub },
});
const reads = (count, interval = 2000, sub = 'learner_fixture', offset = 0) =>
  Array.from({ length: count }, (_, i) => event(offset + i * interval, sub));
const observe = { action: 'observe' };
const revoke = (subject = 'learner_fixture') => ({ action: 'propose_revocation', reasonCode: 'burst_read', subject });

test('empty and non-GET events do not trigger', () => {
  assert.deepEqual(detect([]), observe);
  assert.deepEqual(detect(Array.from({length:200}, (_,i)=>event(i,'learner_fixture','POST'))), observe);
});
test('120 GET plus one POST remains observe', () => {
  assert.deepEqual(detect([...reads(120),event(240000,'learner_fixture','POST')]),observe);
});
test('inclusive 600-second boundary and one millisecond outside', () => {
  assert.deepEqual(detect(reads(121,5000)),revoke());
  assert.deepEqual(detect([...reads(120,5000),event(600001)]),observe);
});
test('unsorted events and a burst later in history', () => {
  const input = [...reads(20,60001),...reads(121,1000,'learner_fixture',2000000)].reverse();
  const before = JSON.stringify(input);
  assert.deepEqual(detect(input),revoke());
  assert.equal(JSON.stringify(input),before);
});
test('different subjects do not aggregate', () => {
  assert.deepEqual(detect([...reads(120),...reads(120,2000,'other_fixture')]),observe);
  assert.deepEqual(detect([...reads(120),...reads(121,2000,'other_fixture')]),revoke('other_fixture'));
});
test('malformed time and missing pseudonym are ignored', () => {
  const invalid = [{at:'invalid',method:'GET',identity:{sub:'learner_fixture'}},
    {at:'2026-02-30T00:00:00.000Z',method:'GET',identity:{sub:'learner_fixture'}},
    {at:event(0).at,method:'GET',identity:{}},null];
  assert.deepEqual(detect([...reads(120),...invalid]),observe);
  assert.deepEqual(detect(reads(121).map(e=>({...e,at:e.at.replace('.000Z','Z')}))),revoke());
});
test('multiple qualifying subjects produce one deterministic proposal', () => {
  assert.deepEqual(detect([...reads(121,2000,'later_fixture',1000),...reads(121,2000,'earlier_fixture')]),revoke('earlier_fixture'));
  assert.deepEqual(detect([...reads(121,2000,'z_fixture'),...reads(121,2000,'a_fixture')]),revoke('a_fixture'));
});
test('only three contracted values are read; no caller mutation', () => {
  const input = reads(121).map(e=>Object.freeze({...e,identity:Object.freeze(e.identity),
    get token(){throw new Error('unexpected read');},get device(){throw new Error('unexpected read');}}));
  assert.deepEqual(detect(Object.freeze(input)),revoke());
  assert.throws(()=>detect(null), /invalid_detection_events/u);
});
