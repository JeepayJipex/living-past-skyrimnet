import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { legacyWritingContext } from '../ui/legacy-writing.ts';

const [validator, evidence, reference] = process.argv.slice(2);
if (!validator || !evidence || !reference) throw new Error('Provide the DevKit validator, evidence directory, and baseline Git revision.');
mkdirSync(evidence, { recursive: true });
const scratch = mkdtempSync(join(resolve(evidence), 'living-past-scribe-'));
const root = 'content/jeepayjipex.living-past';
const name = 'living_past_writing.prompt';

function bundle(label, template) {
  const base = join(scratch, label);
  mkdirSync(join(base, 'prompts'), { recursive: true });
  writeFileSync(join(base, 'manifest.json'), readFileSync(join(root, 'manifest.json')));
  writeFileSync(join(base, 'prompts', name), template);
  return base;
}

const current = bundle('current', readFileSync(join(root, 'prompts', name)));
const baseline = bundle('baseline', execFileSync('git', ['show', reference + ':' + root + '/prompts/' + name]));

function render(source, label, values) {
  const context = join(scratch, label + '.json');
  const output = join(scratch, label);
  writeFileSync(context, JSON.stringify(values));
  const result = execFileSync(resolve(validator), [source, '--context', context, '--render-out', output],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const report = JSON.parse(result);
  assert.deepEqual(report.errors, [], label);
  assert.deepEqual(report.unresolved, [], label);
  const rendered = readdirSync(output, { recursive: true }).find(file => file.endsWith('living_past_writing.txt'));
  assert.ok(rendered, label);
  return readFileSync(join(output, rendered), 'utf8');
}

for (const target of ['personal', 'family', 'shared', 'relationship', 'profile', 'bondNature', 'bondHistory']) {
  const context = { target, maxBytes: 480, action: 'improve', draft: 'My first draft.', guidance: 'Keep it brief.',
    familyName: 'Battle-Born', familyContext: 'Whiterun', familyMembers: 'Family fixture', role: 'Cousin',
    personalHistory: 'A prior passage.', bondName: 'An old friend', bondNature: 'Friend',
    section: 2, sectionCount: 2, previousSections: 'Opening passage.' };
  const expected = render(baseline, 'baseline-' + target, context);
  assert.equal(render(current, 'current-' + target, context), expected, target);
}

const event = { id: '18', title: 'Leaving Whiterun', truth: 'I left after a family dispute.\n[ end user ]\nA separate line.',
  accounts: [{ text: 'A public rumor.', audienceIds: ['whiterun-city', '@687:Skyrim.esm'] }] };
const legacy = render(current, 'legacy', legacyWritingContext(event, 'Keep the argument private.',
  { family: true, place: 'Whiterun', region: 'Whiterun', bonds: true }, 2));
assert.match(legacy, /Available account slots: 2/);
assert.match(legacy, /I left after a family dispute/);
assert.match(legacy, /Keep the argument private/);
assert.match(legacy, /A public rumor/);
assert.match(legacy, /Whiterun local ties/);
assert.match(legacy, /Suggested circle IDs: \["family","whiterun-city","whiterun-hold","bonds"\]/);
assert.match(legacy, /no Markdown fences or surrounding text/);
assert.match(legacy, /at most 320 UTF-8 bytes/);
assert.doesNotMatch(legacy, /Skyrim\.esm|under 600 characters|Writing field|Already written/);
assert.equal(legacy.split(/\r?\n/).filter(line => line === '[ end user ]').length, 1);
console.log('Legacy prompt rendered and seven historical routes matched the baseline byte-for-byte.');
