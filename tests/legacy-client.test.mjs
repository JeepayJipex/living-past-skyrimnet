import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FamilyClient, decodeFields } from '../ui/family-client.ts';
import { LegacyClient, eventPayload, frameFields } from '../ui/legacy-client.ts';

const session = '68b5ad9e3b03c017';
const bytes = value => Buffer.byteLength(value);
const newEvent = {
  id: '', title: 'The broken oath', truth: 'Private truth\r\nThe commander sold prisoners.',
  accounts: [
    { audienceIds: ['companions'], text: 'The player left the company before battle.' },
    { audienceIds: ['companions', 'circle'], text: 'The player uncovered corruption in the company.' },
  ],
};

test('maximum event round trips literal escapes, Markdown brackets and UTF-8 bytes within frame limits', async () => {
  const account = '界'.repeat(104) + ' 😀%20';
  const event = { ...newEvent, title: 'é'.repeat(48), truth: '[%0A]\r\n' + 'x'.repeat(2041), accounts: [
    { audienceIds: ['everyone'], text: account }, { audienceIds: ['companions'], text: 'X'.repeat(320) }, { audienceIds: ['companions', 'circle'], text: 'Y'.repeat(320) },
  ] };
  assert.equal(bytes(event.truth), 2048);
  assert.equal(bytes(account), 320);
  const packets = [];
  let uploaded = '';
  const bridge = new FamilyClient(session, packet => {
    packets.push(packet);
    const [, id, op, , size, ...tail] = packet.split('|');
    const value = tail.join('|');
    assert.equal(bytes(value), Number(size));
    assert.ok(bytes(value) <= 1200);
    let response = '';
    if (value.startsWith('D')) {
      response = value.slice(1);
      uploaded += response;
    }
    if (value === 'S') response = frameFields(['1', '1']);
    bridge.receive('5|' + id + '|' + op + '|S|' + String(bytes(response)).padStart(4, '0') + '|' + response);
  });
  const register = new LegacyClient(bridge);
  await register.open();
  assert.equal(await register.save(0, event), '1');
  assert.equal(packets.length, 7);
  assert.deepEqual(decodeFields(uploaded, 10), ['0', '', event.title, event.truth, 'everyone', account, 'companions', 'X'.repeat(320), 'companions,circle', 'Y'.repeat(320)]);
});

test('rejects invalid text and audience IDs while allowing an event with no shared accounts', () => {
  assert.deepEqual(decodeFields(eventPayload(0, { ...newEvent, accounts: [] }), 10).slice(4), Array(6).fill(''));
  assert.throws(() => eventPayload(0, { ...newEvent, accounts: [{ audienceIds: [], text: 'First account' }] }), /Select an audience/);
  for (const audienceIds of [['everybody'], ['everyone', 'circle'], ['circle', 'circle'], ['circle', 'never']]) {
    assert.throws(() => eventPayload(0, { ...newEvent, accounts: [{ audienceIds, text: 'First account' }] }), /supported audience/);
  }
  assert.throws(() => eventPayload(0, { ...newEvent, title: 'é'.repeat(49) }), /96 UTF-8/);
  assert.throws(() => eventPayload(0, { ...newEvent, truth: '😀'.repeat(513) }), /2048 UTF-8/);
  assert.throws(() => eventPayload(0, { ...newEvent, accounts: [{ audienceIds: ['everyone'], text: 'é'.repeat(161) }] }), /320 UTF-8/);
  assert.throws(() => eventPayload(0, { ...newEvent, title: '\uD800' }), /unsupported characters/);
  assert.throws(() => eventPayload(0, { ...newEvent, title: '   ' }), /Enter an event title/);
});

function fixedReply(reply) {
  const bridge = new FamilyClient(session, frame => {
    const id = frame.slice(2, 22);
    bridge.receive('5|' + id + '|E|S|' + String(bytes(reply)).padStart(4, '0') + '|' + reply);
  });
  return new LegacyClient(bridge);
}

test('invalid IDs, malformed snapshots and unexpected revision acknowledgements are rejected', async () => {
  for (const id of ['0', '01', '-1', '3', '2147483648']) {
    await assert.rejects(fixedReply(frameFields(['2', id, 'Title', '0'])).list(), /ID|revision/);
  }
  await assert.rejects(fixedReply(frameFields(['2', '1', 'Title', '0', '1', 'Other', '2'])).list(), /Repeated/);
  await assert.rejects(fixedReply(frameFields(['2', '1', 'Title', '', '', '', 'companions,circle', 'Out of order', '', ''])).read('1', 2), /Invalid saved account/);
  await assert.rejects(fixedReply(frameFields(['3', '1'])).remove(1, '1'), /unexpected save response/);
});

test('invalidated bridge rejects an in-flight write and discards a late acknowledgement', async () => {
  let packet;
  const bridge = new FamilyClient(session, frame => { packet = frame; });
  const pending = new LegacyClient(bridge).remove(1, '1');
  bridge.close();
  bridge.receive('5|' + packet.slice(2, 22) + '|E|S|0006|1:21:1');
  await assert.rejects(pending, /Session closed/);
  assert.equal(bridge.available, false);
});

test('staged revisions remain invisible through failure, replacement, retraction and A/B/A in the model', () => {
  const load = save => save.slots[save.revision % 2]?.revision === save.revision
    ? save.slots[save.revision % 2].events : [];
  function commit(save, revision, events, stopBeforePublish = false) {
    if (save.revision !== revision) return false;
    const next = revision + 1;
    save.slots[next % 2] = { revision: next, events: structuredClone(events) };
    if (stopBeforePublish) return false;
    save.revision = next;
    return true;
  }
  const visible = (save, membership) => load(save).flatMap(event => event.accounts.filter(account => account.audienceIds.some(audience => audience === 'everyone' || membership.includes(audience))).map(account => account.text));
  const A = { revision: 0, slots: [] };
  const B = { revision: 0, slots: [] };
  const everyone = { id: '2', accounts: [{ audienceIds: ['everyone'], text: 'One public account.' }] };
  const privateEvent = { id: '3', title: 'Private title', truth: 'Private account', accounts: [] };
  assert.equal(commit(A, 0, [newEvent, everyone, privateEvent], true), false);
  assert.deepEqual(visible(A, ['companions', 'circle']), []);
  assert.equal(commit(A, 0, [newEvent, everyone, privateEvent]), true);
  assert.deepEqual(visible(A, ['companions', 'circle']), [...newEvent.accounts.map(a => a.text), 'One public account.']);
  assert.deepEqual(visible(A, []), ['One public account.']);
  assert.deepEqual(visible(B, ['companions', 'circle']), []);
  assert.equal(visible(A, ['companions', 'circle']).length, 3);
  assert.equal(commit(A, 0, []), false);
  assert.equal(commit(A, 1, [privateEvent], true), false);
  assert.equal(visible(A, ['companions', 'circle']).length, 3);
  assert.equal(commit(A, 1, [privateEvent]), true);
  assert.deepEqual(visible(A, ['companions', 'circle']), []);
});

test('production source separates the serialized writer, selector and recipient snapshot', () => {
  const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const runtime = source('Source/Scripts/LP_Legacy.psc');
  const bridge = source('Source/Scripts/LP_S0_PlayerAlias.psc');
  const prompt = source('content/jeepayjipex.living-past/prompts/submodules/system_head/0655_living_past_legacy.prompt');
  assert.match(runtime, /Stage\(player, rows, revision, journal, session\)[\s\S]+OwnsLegacySession\(session\)[\s\S]+SetIntValue\(player, selector, revision\)/);
  assert.match(bridge, /Function Setup\(\)[\s\S]+legacyOperationId = ""[\s\S]+legacySession = False/);
  assert.match(bridge, /familyOperationBusy = True\s+legacyOperationId = id[\s\S]+legacyOperationId == id/);
  assert.doesNotMatch(runtime, /IntListAdd|Writer/);
  assert.doesNotMatch(prompt, /Register|PrivateTruth|FirstEcho|is_in_faction\(responseTarget/);
  assert.match(prompt, /length\(legacySnapshot\) == 2[\s\S]+at\(legacySnapshot, 0\) == to_string\(legacyRevision\)[\s\S]+legacyRevision == papyrus_util/);
  assert.match(prompt, /not exists\("stealthHiddenPlayer"\)[\s\S]+suppress_host_persona/);
});

test('Papyrus storage writes use nonempty cells even for fresh slots and private-only events', () => {
  const runtime = readFileSync(new URL('../Source/Scripts/LP_Legacy.psc', import.meta.url), 'utf8');
  const prompt = readFileSync(new URL('../content/jeepayjipex.living-past/prompts/submodules/system_head/0655_living_past_legacy.prompt', import.meta.url), 'utf8');
  assert.match(runtime, /Utility\.CreateStringArray\(109, "%00"\)/);
  assert.match(runtime, /If value == ""\s+Return "%00"/);
  assert.match(runtime, /rows\[row \+ i\] = "%00"/);
  assert.match(runtime, /rows\[row \+ i\] = EncodeCell\(values\[i \+ 1\]\)/);
  assert.match(runtime, /If snapshot\[1\] == ""\s+snapshot\[1\] = "%00"[\s\S]+StringListCopy\(player, viewKey, snapshot\)/);
  assert.match(prompt, /at\(legacySnapshot, 1\) != "%00"/);
});

test('opens a saved event with the audience casing returned by Papyrus', async () => {
  const fields = ['2', '2', 'Shared event', 'Private text',
    'companions,circle', 'The player carried a lantern.',
    'Circle', 'The player hid a lantern.',
    'everyone', 'The player returned a lantern.'];
  const event = await fixedReply(frameFields(fields)).read('2', 2);
  assert.deepEqual(event.accounts.map(account => account.audienceIds), [
    ['companions', 'circle'], ['circle'], ['everyone'],
  ]);
  assert.equal(decodeFields(eventPayload(2, event), 10)[6], 'circle');
  fields[6] = 'Circle,circle';
  await assert.rejects(fixedReply(frameFields(fields)).read('2', 2), /supported audience/);
});
