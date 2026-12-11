import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { RelationshipsClient, bondHistoryPreview, hasHistoryConflict } from '../ui/relationships-client.ts';
import { bytes } from '../ui/protocol.ts';

const id = '703:Skyrim.esm';
const bond = { id, name: 'Ysolda', kind: 'friend', revision: 3, available: true, nature: 'Childhood friend', history: 'We trained near {Whiterun}.' };
const frames = (...fields) => fields.map(String).map(value => bytes(value) + ':' + value).join('');
const state = { enrolled: true, standing: 'Friend', history: 'Earlier draft', lastShared: 'Earlier draft', detached: false };

test('roster paging remains independent of the local 128-bond limit', async () => {
  const calls = [];
  const client = new RelationshipsClient({ request: async (op, payload) => {
    calls.push([op, payload]);
    return frames(136, 184, 1, id, 'Ysolda', 'Friend (1000 pts)');
  } });
  assert.deepEqual(await client.page(128), {
    next: 136, total: 184, skipped: 1, actors: [{ id, name: 'Ysolda', standing: 'Friend (1000 pts)' }],
  });
  assert.deepEqual(calls, [['J', 'ZP128']]);
});

test('enrollment, current standing, external history and detach status travel separately', async () => {
  const requested = [];
  const client = new RelationshipsClient({ request: async (_op, payload) => {
    requested.push(payload);
    return frames(1, 'Acquaintance', '', '', Number(payload.startsWith('ZT')));
  } });
  const result = await client.read(id);
  assert.equal(result.enrolled, true);
  assert.equal(result.history, '');
  assert.equal((await client.detach(id, true)).detached, true);
  assert.deepEqual(requested, ['ZG' + id, 'ZT' + id + '|1']);
});

test('preview respects UTF-8 bytes and carries the expected external history without delimiter ambiguity', async () => {
  const requests = [];
  const client = new RelationshipsClient({ request: async (_op, payload) => {
    requests.push(payload);
    return frames(1, 'Stranger', 'Childhood friend: We trained near (Whiterun).', '', 0);
  } });
  const preview = bondHistoryPreview(bond);
  assert.equal(preview, 'Childhood friend: We trained near (Whiterun).');
  await assert.rejects(client.apply(bond, '', 'é'.repeat(201)), /400 UTF-8 bytes/);
  const external = 'Un récit | privé';
  const verified = await client.apply(bond, external, preview);
  assert.equal(verified.history, preview);
  assert.deepEqual(requests, ['ZA' + id + '|3|' + bytes(external) + '|' + external + preview]);
  assert.match(bond.history, /\{Whiterun\}/);
});

test('upstream changes and preexisting history require an explicit conflict decision', () => {
  assert.equal(hasHistoryConflict(state, 'Local edit'), false);
  assert.equal(hasHistoryConflict({ ...state, history: 'Edited remotely' }, 'Local edit'), true);
  assert.equal(hasHistoryConflict({ ...state, history: 'Edited remotely' }, 'Edited remotely'), false);
  assert.equal(hasHistoryConflict({ ...state, lastShared: '' }, 'Local edit'), true);
  assert.equal(hasHistoryConflict({ ...state, history: '' }, 'Local edit'), true);
});

test('the adapter confirms current history before enrollment and leaves upstream persistence to its own methods', () => {
  const source = readFileSync(new URL('../Source/Scripts/LP_Relationships.psc', import.meta.url), 'utf8');
  const write = source.slice(source.indexOf('String Function WriteHistory('), source.indexOf('String Function Run('));
  assert.match(write, /!LP_FamilyState\.ExactText\(expected, currentHistory\)/);
  assert.match(write, /If !samePreview\s+(?:Float shareStarted[^\n]*\s+)?bridge\.SetPlayerHistory/);
  const writeAt = write.indexOf('bridge.SetPlayerHistory');
  const verifyAt = write.indexOf('LP_FamilyState.ExactText(SNRom_Bridge.StoreGetText');
  const enrollAt = write.indexOf('bridge.EnrollByHand');
  assert.ok(writeAt >= 0 && verifyAt > writeAt && enrollAt > verifyAt);
  assert.match(write, /If !SNRom_Bridge\.IsEnrolled\(subject\)\s+(?:Float enrollStarted[^\n]*\s+)?String refusal = bridge\.EnrollByHand/);
  assert.match(write, /CanSyncRelationships\(sessionId\)/);
  assert.doesNotMatch(source, /\bJsonUtil\./);
  assert.doesNotMatch(source, /StorageUtil\.(?:Set|Unset)\w+\([^)]*"SNRom_/);
  const packageSource = readFileSync(new URL('../scripts/package.ps1', import.meta.url), 'utf8');
  assert.match(packageSource, /'LP_Relationships'/);
  assert.doesNotMatch(packageSource, /SNRom_Bridge/);
});
