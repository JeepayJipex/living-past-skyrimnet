import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const path = 'content/jeepayjipex.living-past/prompts/submodules/system_head/0655_living_past_first_echo.prompt';
const production = readFileSync(path, 'utf8');
const probe = 'docs/research/echoes/tooling/mcp-probe.ts';
const markers = ['CopperLantern41', 'SilverLantern42', 'HiddenLantern43'];

function countMarkers(content) {
  return markers.map(marker => content.split(marker).length - 1).join('');
}
function render(args) {
  const started = performance.now();
  const reply = execFileSync(process.execPath, [probe, '--tool', 'render_template', '--args', JSON.stringify(args)], { encoding: 'utf8' });
  const data = JSON.parse(JSON.parse(reply).content[0].text);
  if (!data.success) throw new Error('SkyrimNet preview rejected');
  return [data.renderedContent, Math.round(performance.now() - started)];
}
function fixture(settings) {
  const context = {
    render_mode: 'full',
    task_at_end: true,
    npc: { UUID: 4097 },
    player: { UUID: 4098 },
    responseTarget: { UUID: 4098 },
    fixtureStart: 1,
    fixtureEnd: 1,
    fixtureReady: 1,
    fixtureA: true,
    fixtureB: false,
    fixtureThoughtContext: false,
    fixtureHiddenPlayer: false,
    fixtureRows: ['CopperLantern41%20[C]%20%2520%20é', 'SilverLantern42%20[S]'],
    fixturePrivate: 'HiddenLantern43',
    ...settings,
  };
  const setup = Object.entries(context)
    .map(([key, value]) => '{% set ' + key + ' = ' + JSON.stringify(value) + ' %}')
    .join('');
  return setup + production
    .replace('exists("promptForThoughts")', 'fixtureThoughtContext')
    .replace('exists("stealthHiddenPlayer")', 'fixtureHiddenPlayer')
    .replace('papyrus_util("GetIntValue", player.UUID, "LivingPast.FirstEcho.Revision", 0)', 'fixtureStart')
    .replace('papyrus_util("GetIntValue", player.UUID, "LivingPast.FirstEcho.Revision", -1)', 'fixtureEnd')
    .replace('papyrus_util("GetIntValue", player.UUID, "LivingPast.FirstEcho.Ready" + echoSlot, 0)', 'fixtureReady')
    .replace('papyrus_util("GetStringList", player.UUID, "LivingPast.FirstEcho.Accounts" + echoSlot)', 'fixtureRows')
    .replace('is_in_faction(npc.UUID, "CompanionsCircle")', 'fixtureB')
    .replace('is_in_faction(npc.UUID, "CompanionsFaction")', 'fixtureA');
}
const cases = [
  ['player dialogue A', {}, '100'],
  ['player dialogue overlap B', {fixtureB: true}, '010'],
  ['NPC dialogue A speaking to B', {responseTarget: {UUID: 4099}}, '100'],
  ['NPC dialogue B speaking to A', {npc: {UUID: 4099}, responseTarget: {UUID: 4097}, fixtureB: true}, '010'],
  ['third-party speaker with eligible target', {responseTarget: {UUID: 4099}, fixtureA: false}, '000'],
  ['NPC Thoughts A', {render_mode: 'thoughts',fixtureThoughtContext: true}, '100'],
  ['NPC Thoughts overlap B', {render_mode: 'thoughts',fixtureThoughtContext: true,fixtureB: true}, '010'],
  ['NPC Thoughts third party', {render_mode: 'thoughts',fixtureThoughtContext: true,fixtureA: false}, '000'],
  ['warmup', {render_mode: 'thoughts',stable_split: true,fixtureThoughtContext: true}, '000'],
  ['hidden player', {fixtureHiddenPlayer: true}, '000'],
  ['player speaker', {npc: {UUID: 4098}}, '000'],
  ['invalid speaker', {npc: {UUID: 0}}, '000'],
  ['invalid target', {responseTarget: {UUID: 0}}, '000'],
  ['unstamped revision', {fixtureReady: 0}, '000'],
  ['changed revision during render', {fixtureEnd: 2}, '000'],
  ['inactive', {fixtureStart: 0}, '000'],
  ['incomplete snapshot', {fixtureRows: ['CopperLantern41']}, '000'],
  ['blank second account', {fixtureRows: ['CopperLantern41','%20']}, '000'],
  ['oversized account', {fixtureRows: ['CopperLantern41','x'.repeat(321)]}, '000'],
  ...['short_inline','interject_inline','dialogue_target','stable','transform'].map(render_mode=>[render_mode,{render_mode}, '000'])
];
const results = [];
for (const [name, context, expected] of cases) {
  const [output, milliseconds] = render({ content: fixture(context) });
  const found = countMarkers(output);
  if (found !== expected) throw new Error(name + ': expected ' + expected + ', got ' + found);
  if (expected === '100' && !output.includes('CopperLantern41 (C) %20 é')) {
    throw new Error(name + ': encoding mismatch');
  }
  results.push({ milliseconds, addedBytes: Buffer.byteLength(output.trim()) });
}
console.log(JSON.stringify({
  passed: results.length,
  minMs: Math.min(...results.map(result => result.milliseconds)),
  maxMs: Math.max(...results.map(result => result.milliseconds)),
  maxSampleBytes: Math.max(...results.map(result => result.addedBytes)),
}));
