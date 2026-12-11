import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BondClient } from '../ui/bond-client.ts';
import { FamilyClient } from '../ui/family-client.ts';
import { WritingSession } from '../ui/writing-session.ts';

const frames = (...fields) => fields.map(String).map(value => Buffer.byteLength(value) + ':' + value).join('');
const y = '703:Skyrim.esm';
const a = '2048:Test Actors.esl';
const b = '2049:Test Actors.esl';

function connect(answer) {
  const requests = [];
  const bridge = new FamilyClient('0123456789abcdef', frame => {
    const [, id, op, arg] = /^5\|(\w{20})\|([A-Z])\|Q\|\d{4}\|([\s\S]*)$/.exec(frame);
    requests.push([op, arg]);
    const [status, response] = answer(op, arg);
    queueMicrotask(() => bridge.receive('5|' + id + '|' + op + '|' + status + '|' + String(Buffer.byteLength(response)).padStart(4, '0') + '|' + response));
  });
  return { client: new BondClient(bridge), requests };
}

test('discovery deduplicates by reference and keeps actors who share a name', async () => {
  const { client, requests } = connect(() => ['S', frames('ready', y, 'Ysolda', 'filtered', a, 'Édda', a, 'Édda', y, 'Ysolda', b, 'Édda')]);
  const result = await client.discover();
  assert.equal(result.target.id, y);
  assert.deepEqual(result.nearby.map(actor => actor.id), [a, b]);
  assert.equal(result.nearbyState, 'filtered');
  assert.deepEqual(requests, [['J', 'D']]);
});

test('missing discovery and optional integration do not suppress saved or orphaned bonds', async () => {
  const { client } = connect((op, arg) => ['S', op === 'O' ? '-1' :
    arg === 'D' ? frames('unstable', '', '', 'unavailable') :
      arg === 'L0' ? frames(-1, a, 'Édda', 'mentor', 'Former mentor') :
        frames(4, 0, 'Édda', 'mentor', 'Former mentor', '')]);
  assert.equal(await client.open(), '');
  assert.equal((await client.discover()).nearbyState, 'unavailable');
  assert.equal((await client.list())[0].id, a);
  const bond = await client.read(a);
  assert.equal(bond.available, false);
  assert.equal(bond.history, '');
});

test('writes verified UTF-8 chunks and carries the expected revision on save and remove', async () => {
  const history = ('Mémoire en commun 🗝\n').repeat(60);
  const { client, requests } = connect((op, arg) => op === 'D' ? ['S', arg] :
    op === 'B' ? ['S', ''] : arg.startsWith('S') ? ['S', frames(6, 1, 'Édda', 'custom', 'Former ally', history)] :
      ['E', 'This bond changed.']);
  const bond = { id: a, name: 'Édda', available: true, revision: 5, kind: 'custom', nature: 'Former ally', history };
  const saved = await client.save(bond);
  assert.equal(saved.history, history);
  assert.equal(requests[0][0], 'D');
  assert.match(requests[0][1], /^=BondHistory\|/);
  assert.deepEqual(requests.at(-1), ['J', 'S' + a + '|5|custom|Former ally']);
  assert.equal(requests.filter(([op]) => op === 'D').map(([,value]) => value.slice(value.indexOf('|') + 1)).join(''), history);
  await assert.rejects(client.remove(bond), /bond changed/);
  assert.deepEqual(requests.at(-1), ['J', 'X' + a + '|5']);
});

test('an invalid history echo prevents the commit and a repeated list cursor is rejected', async () => {
  const { client, requests } = connect(op => ['S', op === 'D' ? 'different' : op === 'J' ? frames(0) : '']);
  await assert.rejects(client.save({ id: a, name: 'Édda', available: true, revision: 1, kind: 'friend', nature: '', history: 'Shared past' }), /could not be verified/);
  assert.deepEqual(requests.map(([op]) => op), ['D']);
  await assert.rejects(client.list(), /Invalid bond cursor/);
});

test('Scribe proposals are bound to a placed reference and view epoch', async () => {
  const writing = new WritingSession(async () => 'We served together on the road to Riften.');
  const context = { target: 'bondHistory', action: 'improve', draft: '', guidance: '', saveEpoch: 1, bondId: a };
  await writing.generate(context, 2048);
  assert.throws(() => writing.accept({ ...context, bondId: b }), /no longer current/);
  assert.throws(() => writing.accept({ ...context, saveEpoch: 2 }), /no longer current/);
  assert.match(writing.accept(context), /Riften/);
});

test('prompt source gates the bond on the recipient marker and live revision with optional history', () => {
  const prompt = readFileSync(new URL('../content/jeepayjipex.living-past/prompts/submodules/system_head/0654_living_past_bond.prompt', import.meta.url), 'utf8');
  assert.match(prompt, /render_mode == "full".*task_at_end.*stealthHiddenPlayer/);
  assert.match(prompt, /is_player\(responseTarget\.UUID\)/);
  assert.match(prompt, /"GetStringValue", npc\.UUID, "LivingPast\.Bond\.Recipient"/);
  assert.match(prompt, /bondRevision > 0/);
  assert.match(prompt, /bondRevision == papyrus_util\("GetIntValue", player\.UUID, bondRevisionKey, 0\)/);
  assert.match(prompt, /You know the player from your past\.[\s\S]*?\{% if length\(bondHistory\) > 0 %\}/);
});

test('Papyrus wire tokens can vary in case without losing the target or nearby rows', async () => {
  const { client } = connect((_op, arg) => ['S', arg === 'D'
    ? frames('Ready', y, 'Ysolda', 'Filtered', a, 'Édda')
    : frames(0, 1, 'Ysolda', 'Friend', '', '')]);
  const result = await client.discover();
  assert.equal(result.target.id, y);
  assert.equal(result.nearbyState, 'filtered');
  assert.equal(result.nearby[0].id, a);
  assert.equal((await client.read(y)).kind, 'friend');
});

test('a malformed nearby section preserves the valid opening target for selection', async () => {
  for (const fields of [['Unknown'], ['Ready', a], ['Ready', 'not-an-id', 'Édda']]) {
    const { client } = connect(() => ['S', frames('Ready', y, 'Ysolda', ...fields)]);
    const result = await client.discover();
    assert.equal(result.target.id, y);
    assert.equal(result.nearbyState, 'error');
    assert.deepEqual(result.nearby, []);
  }
});
