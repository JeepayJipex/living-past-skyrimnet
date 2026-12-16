import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDirectory, validatePack } from '../scripts/validate-families.mjs';

const sample = JSON.parse(await readFile(new URL('../families/gray-mane.json', import.meta.url), 'utf8'));
test('shipped families satisfy the author format', async () => {
  const results = await validateDirectory(fileURLToPath(new URL('../families', import.meta.url)));
  assert.equal(new Set(results.map(result => result.pack.catalog.region)).size, 11);
  assert.deepEqual(results.flatMap(result => result.errors), []);
});

test('official rights match the compiled allowlist and every pack has a coverage entry', async () => {
  const results = await validateDirectory(fileURLToPath(new URL('../families', import.meta.url)));
  const source = await readFile(new URL('../Source/Scripts/LP_HouseholdRights.psc', import.meta.url), 'utf8');
  const coverage = await readFile(new URL('../docs/HOUSEHOLD_COVERAGE.md', import.meta.url), 'utf8');
  const entries = [...source.matchAll(/familyId == "([^"]+)"\s+Return Household\((0x[0-9A-F]+), (0x[0-9A-F]+), (0x[0-9A-F]+)(, True)?\)/g)];
  const allowlist = new Map(entries.map(([, id, faction, cell, witness, dlc]) => {
    const form = value => ({plugin: dlc ? 'Dragonborn.esm' : 'Skyrim.esm', formId: Number(value)});
    return [id, {faction: form(faction), cell: form(cell), witness: form(witness), rank: 0}];
  }));
  assert.equal(allowlist.size, entries.length);
  assert.equal(allowlist.size, results.filter(({pack}) => pack.home.rights).length);
  const coverageRows = coverage.split('## Approved ownership witnesses')[0].split(/\r?\n/);
  for (const {file, pack} of results) {
    assert.deepEqual(pack.home.rights, allowlist.get(pack.id), pack.id);
    const stem = file.replace(/\.json$/, '');
    assert.equal(coverageRows.filter(row => row.startsWith('| `' + stem + '` |')).length, 1, stem);
  }
  assert.equal(allowlist.get('jeepayjipex.lylvieve').faction.formId, 0x0B8763);
  assert.ok(allowlist.has('jeepayjipex.alor'));
  assert.ok(!allowlist.has('jeepayjipex.atheron'));
});
test('version 1 accepts old packs and validates optional household rights', () => {
  const legacy = structuredClone(sample);
  delete legacy.home.rights;
  assert.deepEqual(validatePack(legacy), []);
  const rights = sample.home.rights;
  for (const invalid of [
    null, [], {...rights, rank: -1}, {...rights, rank: 1}, {...rights, rank: '0'},
    {...rights, faction: {...rights.faction, formId: 0}},
    {...rights, cell: {...rights.cell, formId: 0x1000000}},
    {...rights, witness: {...rights.witness, plugin: '../Skyrim.esm'}},
    {...rights, witness: undefined}, {...rights, extra: true},
  ]) {
    legacy.home.rights = invalid;
    assert.ok(validatePack(legacy).some(error => error.includes('home.rights')));
  }
});
test('rejects invalid qualified forms and excessive member counts', () => {
  const invalid = structuredClone(sample);
  invalid.members[0].reference.plugin = '../bad.esp';
  assert.ok(validatePack(invalid).some(error => error.includes('members[0]')));
  invalid.members = Array(17).fill(sample.members[0]);
  assert.ok(validatePack(invalid).some(error => error.includes('sixteen')));
});
test('rejects every copy of a duplicated family id', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'living-past-families-'));
  try {
    await writeFile(join(directory, 'a.json'), JSON.stringify(sample));
    await writeFile(join(directory, 'b.json'), JSON.stringify(sample));
    const results = await validateDirectory(directory);
    assert.equal(results.filter(result => result.errors.some(error => error.includes('Duplicate'))).length, 2);
  } finally { await rm(directory, {recursive: true, force: true}); }
});

test('accepts a legacy pack and isolates malformed metadata and corrupt files in a 100-pack directory', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'living-past-register-'));
  try {
    await Promise.all(Array.from({length:100}, (_, index) => {
      const fixture={...sample,id:'fixture.house-'+index};
      delete fixture.catalog;
      return writeFile(join(directory,'family-'+index+'.json'),JSON.stringify(fixture));
    }));
    await writeFile(join(directory,'corrupt.json'),'{never a pack');
    await writeFile(join(directory,'invalid-metadata.json'),JSON.stringify({...sample,id:'fixture.invalid',catalog:{keywords:'é'.repeat(65)}}));
    const results=await validateDirectory(directory);
    assert.equal(results.filter(result=>!result.errors.length).length,100);
    assert.equal(results.filter(result=>result.errors.length).length,2);
    assert.match(results.find(result=>result.file==='invalid-metadata.json').errors[0],/catalog.keywords/);
  } finally { await rm(directory,{recursive:true,force:true}); }
});

test('major clan metadata selects six distinct original crests and keeps legacy aliases valid', async () => {
  const motifs = new Map([
    ['battle-born','sun'], ['gray-mane','anvil'], ['black-briar','briar'],
    ['cruel-sea','waves'], ['shatter-shield','split-shield'], ['snow-shod','snowflake'],
  ]);
  for (const [file, emblem] of motifs) {
    const pack = JSON.parse(await readFile(new URL('../families/' + file + '.json', import.meta.url), 'utf8'));
    assert.equal(pack.visual.emblem, emblem);
    assert.deepEqual(validatePack(pack), []);
  }
  assert.deepEqual(validatePack({...sample, visual:{emblem:'forge', accent:'silver'}}), []);
  assert.deepEqual(validatePack({...sample, visual:{emblem:'knot', accent:'red'}}), []);
  assert.match(validatePack({...sample, visual:{emblem:'__proto__', accent:'url(remote)'}}).join(' '), /visual\.emblem.*visual\.accent/);
});
