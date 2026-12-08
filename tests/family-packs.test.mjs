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
  assert.equal(results.length, 2);
  assert.deepEqual(results.flatMap(result => result.errors), []);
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
