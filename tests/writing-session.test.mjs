import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WritingSession } from '../ui/writing-session.ts';
const context = {target:'family', action:'generate', draft:'Original', guidance:'', familyId:'example.family', saveEpoch:1};
test('requires explicit acceptance and preserves the original draft', async () => {
  const session = new WritingSession(async () => 'A proposed history');
  assert.equal(await session.generate(context, 2048), 'A proposed history');
  assert.equal(context.draft, 'Original');
  assert.equal(session.accept(context), 'A proposed history');
  assert.throws(() => session.accept(context));
});
test('rejects late callbacks after cancellation or editing', async () => {
  let complete;
  const session = new WritingSession(() => new Promise(resolve => { complete = resolve; }));
  const pending = session.generate(context, 2048); session.cancel(); complete('Old response');
  await assert.rejects(pending, /cancelled/);
  const pending2 = session.generate(context, 2048); session.edited(); complete('Old response');
  await assert.rejects(pending2, /draft changed/);
});
test('rejects proposals from another save or oversized UTF-8 output', async () => {
  const session = new WritingSession(async () => 'é'.repeat(60));
  await assert.rejects(session.generate(context, 100), /field limit/);
  await session.generate(context, 200);
  assert.throws(() => session.accept({...context, saveEpoch:2}), /no longer current/);
});

test('assembles bounded sections and rejects duplicates without changing the draft', async () => {
  const seen = [];
  const session = new WritingSession(async request => { seen.push(request); return request.section === 1 ? 'First part.' : 'Second part.'; });
  assert.equal(await session.generate(context, 2048, 2), 'First part.\n\nSecond part.');
  assert.equal(seen[1].previousSections, 'First part.');
  assert.equal(context.draft, 'Original');
  const duplicate = new WritingSession(async () => 'Same section.');
  await assert.rejects(duplicate.generate(context, 2048, 2), /repeat/);
});
