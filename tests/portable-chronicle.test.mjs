import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import { validateChronicle } from '../scripts/validate-chronicle.mjs';
import { createChronicleValidator } from '../ui/portable-format.mjs';

const read = path => readFile(new URL('../' + path, import.meta.url));
const [minimum, example, schema, native, ui] = await Promise.all([
  read('docs/portable-chronicle/minimal.json'),
  read('docs/portable-chronicle/example.json'),
  read('docs/portable-chronicle/chronicle-v1.schema.json'),
  read('Source/Scripts/LP_Legacy.psc'),
  read('ui/legacy-audiences.ts'),
]);
const encode = value => Buffer.from(JSON.stringify(value));
function modified(change) {
  const value = JSON.parse(example);
  change(value);
  return encode(value);
}

test('portable examples preserve decoded text, private truth and the projection choice', () => {
  assert.deepEqual(validateChronicle(minimum), JSON.parse(minimum));
  const result = validateChronicle(example);
  assert.deepEqual(result, JSON.parse(example));
  assert.equal(result.character.profileEnabled, false);
  assert.match(result.bonds[0].history, /10%.*\n/u);
  assert.equal(result.legacy[0].accounts[0].audienceIds[1], '@108186:Skyrim.esm');
});

test('public static audiences match the game catalog and the journal', () => {
  const allowed = JSON.parse(schema).$defs.staticAudience.enum;
  const papyrus = /String Function KnownAudiences\(\) Global\s+Return "\|([^"]+)\|"/u.exec(native.toString())[1];
  const journal = [...ui.toString().matchAll(/\{ id: "([^"]+)"/gu)].map(match => match[1]);
  assert.deepEqual(allowed, papyrus.split('|'));
  assert.deepEqual(allowed, journal);
});

test('invalid encoding, grammar, duplicate keys and unknown fields fail', () => {
  const source = example.toString();
  for (const input of [
    Buffer.from(source.slice(0, -4)),
    Buffer.concat([example, Buffer.from([0, 0x31])]),
    Buffer.concat([example, Buffer.from([0xff])]),
    Buffer.from(source + ' true'),
    Buffer.from(source.replace('"schemaVersion": 1', '"schemaVersion": 2, "\\u0073chemaVersion": 1')),
    Buffer.from('/* comment */' + source),
    modified(value => { value.schemaVersion = 2; }),
    modified(value => { value.family = []; }),
    modified(value => { value.character.profileEnabled = 0; }),
    modified(value => { value.character.history = 'before\0after'; }),
    modified(value => { value.character.history = '\ud800'; }),
    modified(value => { delete value.character.profile; }),
    modified(value => { value.family.rights = true; }),
  ]) {
    assert.throws(() => validateChronicle(input));
  }
});

test('unknown, repeated and out-of-range durable identities fail', () => {
  const first = value => value.legacy[0].accounts[0];
  for (const input of [
    modified(value => { first(value).audienceIds = ['invented']; }),
    modified(value => { first(value).audienceIds = ['everyone', 'guards']; }),
    modified(value => { first(value).audienceIds = ['@108186:Skyrim.esm', '@108186:SKYRIM.ESM']; }),
    modified(value => { first(value).audienceIds = ['@16777216:Skyrim.esm']; }),
    modified(value => { value.bonds[0].actor = { plugin: 'Test.esl', localFormId: 4096 }; }),
    modified(value => { value.bonds[0].actor.localFormId = 1.5; }),
    modified(value => { value.bonds[0].actor.plugin = '../Skyrim.esm'; }),
    modified(value => {
      const bond = structuredClone(value.bonds[0]);
      bond.actor.plugin = bond.actor.plugin.toUpperCase();
      value.bonds.push(bond);
    }),
  ]) {
    assert.throws(() => validateChronicle(input));
  }
});

test('full bond index and chapter limits fit in the document including escaped text', () => {
  const value = JSON.parse(example);
  value.character.history = 'é'.repeat(1024);
  value.character.profile = '"'.repeat(2048);
  value.family.role = 'é'.repeat(48);
  value.family.history = 'é'.repeat(1024);
  value.family.sharedPersonal = '%'.repeat(2048);
  value.bonds = Array.from({ length: 128 }, (_, index) => ({
    actor: { plugin: 'Skyrim.esm', localFormId: index + 1 },
    name: 'é'.repeat(80),
    kind: 'custom',
    nature: 'é'.repeat(48),
    history: 'é'.repeat(1024),
  }));
  value.legacy = Array.from({ length: 12 }, () => ({
    title: 'é'.repeat(48),
    truth: 'é'.repeat(1024),
    accounts: Array.from({ length: 3 }, (_, index) => ({
      text: index === 0 ? 'é'.repeat(160) : 'A',
      audienceIds: ['guards', 'whiterun-city', 'bonds', '@108186:Skyrim.esm'],
    })),
  }));
  for (const [index, event] of value.legacy.entries()) {
    if (index !== 11) continue;
    event.accounts[0].text = 'é'.repeat(148);
  }
  assert.deepEqual(validateChronicle(encode(value)), value);
  const escaped = Buffer.from(JSON.stringify(value).replaceAll('é', '\\u00e9'));
  assert.deepEqual(validateChronicle(escaped), value);

  value.legacy[11].accounts[0].text += 'A';
  assert.throws(() => validateChronicle(encode(value)), /3,840/);
  value.legacy[11].accounts[0].text = 'ok';
  value.bonds.push({ ...value.bonds[0], actor: { plugin: 'Skyrim.esm', localFormId: 129 } });
  assert.throws(() => validateChronicle(encode(value)));
  value.bonds.pop();
  value.character.profile += 'é';
  assert.throws(() => validateChronicle(encode(value)), /UTF-8 bytes|characters/);
});

test('the pasted-text validator and offline validator apply the same document contract', () => {
  const pasted = createChronicleValidator(JSON.parse(schema));
  const multiline = example.toString().replaceAll('\n', '\r\n');
  assert.deepEqual(pasted(multiline), validateChronicle(Buffer.from(multiline)));
  assert.throws(() => pasted(multiline + '\0'), /Invalid JSON|Unexpected/);
  assert.throws(() => pasted(multiline + '\ud800'), /Unicode/);
});

test('family role accepts empty text, rejects whitespace-only text and preserves surrounding spaces', () => {
  const pasted = createChronicleValidator(JSON.parse(schema));
  for (const role of ['', '  Estranged heir\u00a0']) {
    const input = modified(doc => { doc.family.role = role; });
    assert.equal(pasted(input.toString()).family.role, role);
    assert.equal(validateChronicle(input).family.role, role);
  }
  for (const role of ['   ', '\u00a0\u2003']) {
    const input = modified(doc => { doc.family.role = role; });
    assert.throws(() => pasted(input.toString()), /family\.role requires text/);
    assert.throws(() => validateChronicle(input), /family\.role requires text/);
  }
});
