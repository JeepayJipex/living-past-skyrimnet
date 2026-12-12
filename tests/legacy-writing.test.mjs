import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FamilyClient } from '../ui/family-client.ts';
import { audiences } from '../ui/legacy-audiences.ts';
import { eventPayload } from '../ui/legacy-client.ts';
import { legacyWritingContext, parseLegacyProposals, remainingAccounts } from '../ui/legacy-writing.ts';

const sample = { text: 'Il est parti après une dispute.', audienceIds: ['family', 'whiterun-city'] };
const event = { id: '18', title: 'Leaving Whiterun', truth: 'The other details are private.', accounts: [] };
const raw = (...accounts) => JSON.stringify({ accounts });

test('proposal count follows the available capacity and never replaces an account', () => {
  for (const already of [0, 1, 2, 3]) {
    const draft = { ...event, accounts: Array(already).fill(sample) };
    const capacity = remainingAccounts(draft);
    assert.equal(capacity, 3 - already);
    if (capacity) assert.equal(parseLegacyProposals(raw(...Array(capacity).fill(sample)), capacity).length, capacity);
    assert.throws(() => parseLegacyProposals(raw(...Array(capacity + 1).fill(sample)), capacity), /number/);
  }
  assert.throws(() => parseLegacyProposals(raw(), 3), /number/);
});

test('accepts empty audiences and an explicit Everyone, while Save still requires an audience', () => {
  const anonymous = { ...sample, audienceIds: [] };
  assert.deepEqual(parseLegacyProposals(raw(anonymous), 1), [anonymous]);
  assert.throws(() => eventPayload(18, { ...event, accounts: [anonymous] }), /Select an audience/);
  const publicAccount = { ...sample, audienceIds: ['everyone'] };
  assert.deepEqual(parseLegacyProposals(raw(publicAccount), 1), [publicAccount]);
});

test('rejects malformed, truncated and out-of-contract responses', () => {
  for (const value of ['{}', 'null', '[]', raw(sample).slice(0, -1), '~~~' + raw(sample), raw({ ...sample, extra: true })]) {
    assert.throws(() => parseLegacyProposals(value, 3));
  }
  for (const text of ['', ' ', 'é'.repeat(161), '😀'.repeat(81), 'he\nleft', 'he\u0085left', 'he\u2028left', '\uD800']) {
    assert.throws(() => parseLegacyProposals(raw({ ...sample, text }), 3));
  }
  for (const audienceIds of [['missing'], ['FAMILY'], ['family', 'family'], ['everyone', 'family'], ['@687:Skyrim.esm'],
    [1], ['family', 'bonds', 'whiterun-city', 'whiterun-hold', 'companions'], null]) {
    assert.throws(() => parseLegacyProposals(raw({ ...sample, audienceIds }), 3));
  }
});

test('accepts one complete JSON fence and still validates its contents and wire size', () => {
  const block = '```json\n' + raw(sample) + '\n```';
  assert.deepEqual(parseLegacyProposals(block, 3), [sample]);
  assert.deepEqual(parseLegacyProposals(' \r\n' + block.replaceAll('\n', '\r\n') + '\t', 3), [sample]);
  for (const invalid of ['Here is the result:\n' + block, block + '\nDone.', block + '\n' + block,
    block.slice(0, -3), block.replace('json', 'text'), block.replace('}]}', '}]} { }')]) {
    assert.throws(() => parseLegacyProposals(invalid, 3), /invalid JSON/);
  }
  assert.throws(() => parseLegacyProposals(block.replace('"family"', '"missing"'), 3), /unsupported audience/);
  assert.throws(() => parseLegacyProposals(block + ' '.repeat(4096), 3), /4,096/);
});

test('three maximal accounts fit with ordinary JSON escaping and oversized wire data fails', () => {
  const audienceIds = audiences.filter(({ id }) => id !== 'everyone').map(({ id }) => id)
    .sort((left, right) => right.length - left.length).slice(0, 4);
  const compact = raw(...['"'.repeat(320), '\\'.repeat(320), '😀'.repeat(80)].map(text => ({ text, audienceIds })));
  const worstCompact = raw(...Array(3).fill({ text: '"'.repeat(320), audienceIds }));
  assert.ok(Buffer.byteLength(worstCompact) < 4096);
  assert.equal(parseLegacyProposals(compact, 3).length, 3);
  const verbose = raw(...Array(3).fill({ text: 'x'.repeat(320), audienceIds })).replaceAll('x', '\\u0078');
  assert.equal(JSON.parse(verbose).accounts[0].text.length, 320);
  assert.throws(() => parseLegacyProposals(verbose, 3), /4,096/);
  assert.equal(parseLegacyProposals(compact.padEnd(compact.length + 4096 - Buffer.byteLength(compact)), 3).length, 3);
});

test('limits provider context to event material and static audiences', () => {
  const draft = { ...event, truth: '"'.repeat(2048), accounts: [
    { ...sample, text: '\\'.repeat(320), audienceIds: ['family', '@687:Skyrim.esm'] },
    { ...sample, text: 'é'.repeat(160) },
  ] };
  const ctx = legacyWritingContext(draft, '"'.repeat(1024), { family: true, place: 'Whiterun', region: 'Whiterun', bonds: true }, 1);
  assert.deepEqual(ctx.suggestedAudiences, ['family', 'whiterun-city', 'whiterun-hold', 'bonds']);
  assert.deepEqual(ctx.existingAccounts[0].audienceIds, ['family']);
  const encoded = JSON.stringify(ctx);
  assert.doesNotMatch(encoded, /@687|Skyrim\.esm|"id":"18"/);
  assert.ok(Buffer.byteLength(encoded) < 12000);
  assert.throws(() => legacyWritingContext(draft, 'é'.repeat(513), {}, 1), /1,?024/);
  assert.throws(() => legacyWritingContext({ ...event, truth: '' }, ' ', {}, 1), /few notes/);
});

function bridgeFixture(onRequest) {
  const calls = [];
  const client = new FamilyClient('0123456789abcdef', frame => {
    const [, id, op, , , ...tail] = frame.split('|');
    const value = tail.join('|');
    const reply = (content = '', status = 'S') => client.receive(
      ['5', id, op, status, String(Buffer.byteLength(content)).padStart(4, '0'), content].join('|'));
    calls.push({ op, value, reply });
    queueMicrotask(() => onRequest?.(calls.at(-1)));
  });
  return { client, calls };
}

test('writing chunks preserve all 12,000 bytes and dispatch a single generation', async () => {
  const fixture = bridgeFixture(call => call.reply(call.op === 'D' ? call.value : call.op === 'N' ? raw(sample) : ''));
  const material = { notes: '😀'.repeat(2997) };
  assert.equal(Buffer.byteLength(JSON.stringify(material)), 12000);
  assert.equal(await fixture.client.requestWriting(material, new AbortController().signal, true), raw(sample));
  const chunks = fixture.calls.filter(call => call.op === 'D').map(call => call.value.slice(10));
  assert.ok(chunks.every(chunk => Buffer.byteLength(chunk) <= 1024));
  assert.equal(chunks.join(''), JSON.stringify(material));
  assert.equal(fixture.calls.filter(call => call.op === 'N').length, 1);
  const sent = fixture.calls.length;
  await assert.rejects(fixture.client.requestWriting({ notes: material.notes + 'x' }, undefined, true), /size/);
  assert.equal(fixture.calls.length, sent);
});

test('abort during a chunk waits for the acknowledgement, clears AIContext and skips generation', async () => {
  const abort = new AbortController();
  const { client, calls } = bridgeFixture(call => {
    if (call.op === 'D') abort.abort();
    call.reply(call.op === 'D' ? call.value : '');
  });
  await assert.rejects(client.requestWriting({ material: 'é'.repeat(700) }, abort.signal, true), /cancelled/);
  assert.deepEqual(calls.map(call => call.op), ['B', 'D', 'B']);
  assert.equal(calls.at(-1).value, 'AIContext');
  assert.equal(client.available, true);
});

test('timeout, provider failure and late callbacks do not trigger another request', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const provider = new AbortController();
  let resolveSend;
  const sent = new Promise(resolve => { resolveSend = resolve; });
  const { client, calls } = bridgeFixture(call => {
    if (call.op === 'N') resolveSend();
    else call.reply(call.op === 'D' ? call.value : '');
  });
  const pending = client.requestWriting({ material: 'notes' }, provider.signal, true);
  await sent;
  t.mock.timers.tick(120001);
  await assert.rejects(pending, /No response/);
  calls.at(-1).reply(raw(sample));
  assert.equal(calls.filter(call => call.op === 'N').length, 1);
  assert.equal(client.available, false);

  const other = bridgeFixture(call => call.op === 'N' ? call.reply('Provider unavailable', 'E') : call.reply(call.op === 'D' ? call.value : ''));
  await assert.rejects(other.client.requestWriting({ material: 'notes' }, provider.signal, true), /Provider unavailable/);
  assert.equal(other.calls.filter(call => call.op === 'N').length, 1);
  assert.equal(other.client.available, true);
});

test('Papyrus checks a narrow outer B/D/N allowlist before dispatch and clears AIContext before starting', () => {
  const script = readFileSync(new URL('../Source/Scripts/LP_S0_PlayerAlias.psc', import.meta.url), 'utf8');
  const gate = script.match(/Bool Function IsLegacyWritingOperation[\s\S]+?EndFunction/)[0];
  assert.match(gate, /op == "B"\s+Return LP_FamilyState.ExactText\(arg, "AIContext"\)/);
  assert.match(gate, /op == "D"[\s\S]+size > 10 && size <= 1034 && LP_FamilyState.ExactText\(StringUtil.Substring\(arg, 0, 10\), "AIContext\|"\)/);
  assert.match(gate, /Return op == "N" && arg == ""/);
  assert.match(script, /If legacySession && !IsLegacyWritingOperation\(op, arg\)[\s\S]+?Return\s+EndIf\s+If op == "N"[\s\S]+?UnsetStringValue\(Game.GetPlayer\(\), LP_FamilyBridge.Temp\("AIContext"\)\)[\s\S]+?writer.StartRequest/);
});
