import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';

const [validator, evidence = tmpdir()] = process.argv.slice(2);
if (!validator) throw new Error('Provide the SkyrimNet DevKit content validator path.');
mkdirSync(evidence, { recursive: true });
const scratch = mkdtempSync(join(resolve(evidence), 'living-past-circles-'));
const bundle = join(scratch, 'bundle');
const submodules = join(bundle, 'prompts/submodules/system_head');
mkdirSync(submodules, { recursive: true });
const root = new URL('../content/jeepayjipex.living-past/', import.meta.url);
const file = '0655_living_past_legacy.prompt';
writeFileSync(join(bundle, 'manifest.json'), readFileSync(new URL('manifest.json', root)));

const original = readFileSync(new URL('prompts/submodules/system_head/' + file, root), 'utf8');
// The DevKit has no game decorators. Supply their return values while rendering the real decision code.
const fixture = original
  .replace(/papyrus_util\("GetStringList", (player|npc)\.UUID, ([^)]+)\)/g, 'at($1Data, $2)')
  .replace(/papyrus_util\("Get(?:Int|String)Value", (player|npc)\.UUID, ([^,\n]+), (?:-?1|0|"")\)/g, 'at($1Data, $2)')
  .replace(/is_in_faction\(npc\.UUID, (at\(legacyFaction, 1\)|"[^"]+")\)/g, '($1 in factions)')
  .replace(/is_plugin_loaded\((at\(legacyFaction, 2\)|replace\(replace\(legacyPlugin, "%20", " "\), "%25", "%"\))\)/g, '($1 in plugins)')
  .replace('is_player(npc.UUID)', '(npc.UUID == player.UUID)')
  .replaceAll('to_string(legacyRevision)', 'revisionText')
  .replace('to_string(legacyView)', 'at(["0", "1", "2", "3"], legacyView)')
  .replace('to_string(length(legacyShared))', 'cellCountText');
assert.doesNotMatch(fixture, /papyrus_util\(|is_plugin_loaded\(|is_in_faction\(|is_player\(/);
writeFileSync(join(submodules, file), fixture);

const selector = 'LivingPast.Legacy.Revision';
const maxText = 'x'.repeat(320);
const encode = text => text.replaceAll('%', '%25').replaceAll(' ', '%20');
const account = (audience, text) => [encode('|' + audience + '|'), encode(text)];
const sample = [
  ...account('everyone', 'public-marker'),
  ...account('family|whiterun-city|companions', 'overlap-marker [%20]'),
  ...account('whiterun-hold', 'hold-marker'),
  ...account('companions', 'other-version'),
  ...account('@687:Skyrim.esm', 'specific-marker'),
  ...account('bonds', 'bond-marker'),
  ...account('unknown', 'unknown-marker'),
];
const allUsed = '|everyone|family|whiterun-city|companions|whiterun-hold|specific|bonds|';
const shared = (rows, used = allUsed) => ['5', used, String(3 + rows.length), ...rows];
const playerData = {
  [selector]: 5,
  'LivingPast.Legacy.Circles1': 5,
  'LivingPast.Legacy.Shared1': shared(sample),
  'LivingPast.Legacy.Audiences1': 0,
  'LivingPast.Legacy.View0.1': ['5', '-%20old-marker%0A'],
  'LivingPast.Family.Revision': 3,
  'LivingPast.Family.FamilyId1': 'battle-born',
  'LivingPast.Bond.Revision.687:Skyrim.esm': 1,
  'LivingPast.Bond.Kind1.687:Skyrim.esm': 'friend',
};
const npcData = {
  'LivingPast.Family.MemberRevision1': 3,
  'LivingPast.Bond.Recipient': '687:Skyrim.esm',
  'LivingPast.Legacy.Recipient1': '@687:Skyrim.esm',
  'LivingPast.Legacy.RecipientPlugin1': 'Skyrim.esm',
  'LivingPast.Legacy.RecipientRevision1': 5,
};
const baseContext = { render_mode: 'full', task_at_end: true, npc: { UUID: 1 }, player: { UUID: 2 }, responseTarget: { UUID: 2 } };
const measures = [];
function run(name, { player = {}, npc = {}, factions = [], plugins = ['Skyrim.esm'], context = {} } = {}, expected = []) {
  const values = {
    ...baseContext, ...context, factions, plugins,
    revisionText: String(player[selector] ?? playerData[selector]),
    cellCountText: String((player['LivingPast.Legacy.Shared1'] ?? playerData['LivingPast.Legacy.Shared1']).length),
    playerData: { ...playerData, ...player }, npcData: { ...npcData, ...npc },
  };
  const path = join(scratch, name + '.json');
  const output = join(scratch, name);
  writeFileSync(path, JSON.stringify(values));
  const start = performance.now();
  const report = JSON.parse(execFileSync(resolve(validator), [bundle, '--context', path, '--render-out', output], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  measures.push({ name, elapsedMs: Math.round(performance.now() - start) });
  assert.equal(report.errors.length, 0, name);
  assert.equal(report.unresolved.length, 0, JSON.stringify(report.unresolved));
  const result = readdirSync(output, { recursive: true }).find(path => path.endsWith(file.replace('.prompt', '.txt')));
  assert.ok(result, name);
  const rendered = readFileSync(join(output, result), 'utf8');
  const narrative = rendered.split(/\r?\n/).filter(line => line.startsWith('- '));
  assert.deepEqual(narrative, expected, name);
  assert.equal(rendered.includes('## Accounts you have heard about the player'), expected.length > 0, name);
  return rendered;
}

const unbound = { 'LivingPast.Family.MemberRevision1': 0, 'LivingPast.Bond.Recipient': '', 'LivingPast.Legacy.RecipientRevision1': 0 };
run('overlap', { factions: ['TownWhiterunFaction', 'CrimeFactionWhiterun', 'CompanionsFaction'] }, [
  '- public-marker', '- overlap-marker (%20)', '- hold-marker', '- other-version', '- specific-marker', '- bond-marker',
]);
run('hold-only', { factions: ['CrimeFactionWhiterun'], npc: unbound }, ['- public-marker', '- hold-marker']);
run('outsider', { npc: unbound }, ['- public-marker']);
run('npc-to-npc', { context: { responseTarget: { UUID: 9 } } }, ['- public-marker', '- overlap-marker (%20)', '- specific-marker', '- bond-marker']);
run('thoughts', { context: { render_mode: 'thoughts', promptForThoughts: true, responseTarget: null } }, ['- public-marker', '- overlap-marker (%20)', '- specific-marker', '- bond-marker']);
run('warmup', { context: { render_mode: 'thoughts', promptForThoughts: true, stable_split: true } });
run('hidden', { context: { stealthHiddenPlayer: true } });
run('suppressed', { context: { suppress_host_persona: true } });
run('short', { context: { render_mode: 'short' } });
run('invalid-target', { context: { responseTarget: { UUID: 1 } } });
run('private-only', { player: { 'LivingPast.Legacy.Shared1': shared([], '|') } });
run('unstaged', { player: { 'LivingPast.Legacy.Shared1': ['4', allUsed, '3'] } });
run('truncated', { player: { 'LivingPast.Legacy.Shared1': shared(sample).slice(0, -2) } });
run('interned-audience-casing', {
  factions: ['CompanionsFaction', 'CompanionsCircle'],
  npc: unbound,
  player: { 'LivingPast.Legacy.Shared1': shared([
    ...account('Companions|Circle', 'legacy-overlap'),
    ...account('Circle', 'legacy-circle'),
  ], '|Companions|Circle|') },
}, ['- legacy-overlap', '- legacy-circle']);
run('untouched-v1', { player: { 'LivingPast.Legacy.Circles1': 0 } }, ['- old-marker']);
run('family-and-bond-changed', {
  player: { 'LivingPast.Family.Revision': 5, 'LivingPast.Bond.Revision.687:Skyrim.esm': -2 },
  npc: { 'LivingPast.Legacy.RecipientRevision1': 4 },
}, ['- public-marker']);
run('plugin-missing', { plugins: [], npc: unbound, factions: ['TownWhiterunFaction'] }, ['- public-marker']);
run('specific-plugin-missing', { plugins: [], npc: { ...unbound, 'LivingPast.Legacy.RecipientRevision1': 5 } }, ['- public-marker']);
const moddedId = '@16777215:Rare, Élite 100%.esp';
run('qualified-character-with-spaces', {
  plugins: ['Rare, Élite 100%.esp'],
  npc: { ...unbound, 'LivingPast.Legacy.Recipient1': encode(moddedId),
    'LivingPast.Legacy.RecipientPlugin1': encode('Rare, Élite 100%.esp'), 'LivingPast.Legacy.RecipientRevision1': 5 },
  player: { 'LivingPast.Legacy.Shared1': shared(account(moddedId, 'specific-marker'), '|specific|') },
}, ['- specific-marker']);
run('maximum-text', { player: {
  'LivingPast.Legacy.Shared1': shared(Array.from({ length: 12 }, () => account('everyone', maxText)).flat(), '|everyone|'),
} }, Array(12).fill('- ' + maxText));
run('maximum-count', { player: {
  'LivingPast.Legacy.Shared1': shared(Array.from({ length: 36 }, (_, i) => account('everyone', String(i))).flat(), '|everyone|'),
} }, Array.from({ length: 36 }, (_, i) => '- ' + i));
console.log(JSON.stringify({ cases: measures.length, measures, scratch }));
