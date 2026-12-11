import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { copyFile, mkdir, realpath, stat, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { withSkyrimNet } from '../tooling/mcp-session.ts';

const { values } = parseArgs({ options: {
  'evidence-dir': { type: 'string' },
  'save-dir': { type: 'string' },
  'authorized-session': { type: 'boolean' },
  'operator-checkpoints': { type: 'boolean' },
  ipv4: { type: 'boolean' },
} });
if (!isAbsolute(values['evidence-dir'] ?? '')) throw new Error('Provide an absolute private evidence directory');
await mkdir(values['evidence-dir'], { recursive: true });
const evidenceDir = await realpath(values['evidence-dir']);
const fromRepo = relative(process.cwd(), evidenceDir);
if (fromRepo === '' || (fromRepo !== '..' && !fromRepo.startsWith('..' + sep) && !isAbsolute(fromRepo))) {
  throw new Error('Keep qualification evidence outside the checkout');
}
const id = randomUUID().replaceAll('-', '').slice(0, 12);
const reportPath = join(evidenceDir, 'first-echo-' + id + '.json');
const report = { mode: values['authorized-session'] ? 'live fixture on authorized save' : 'read-only preflight', steps: [] };
const quest = { quest_editor_id: 'LP_S0_TestQuest', script_name: 'LP_WritingQuest' };
const fixture = new Map([
  ['FirstEchoFixtureRevision', []],
  ['FirstEchoFixtureCheckpoint', ['int']],
  ['FirstEchoFixtureSeed', ['int']],
  ['FirstEchoFixtureEdit', ['int']],
  ['FirstEchoFixtureRetract', ['int']],
  ['FirstEchoFixtureSave', ['string']],
  ['FirstEchoFixtureLoad', ['string']],
]);
const markers = ['CopperLantern41', 'SilverLantern42', 'HiddenLantern43', 'CopperLantern51', 'SilverLantern52', 'HiddenLantern53'];
const heading = '## An account you have heard';

async function record(step) {
  report.steps.push(step);
  await writeFile(reportPath, JSON.stringify(report, null, 2) + '\n');
}

function session(run) {
  return withSkyrimNet(values.ipv4 ?? false, async ({ tools, call }) => {
    await run(async (name, args) => {
      const result = await call(name, args);
      const data = JSON.parse(result.content?.[0]?.text ?? '{}');
      if (result.isError || data.success === false) throw new Error(name + ' was rejected');
      return data;
    }, tools);
  });
}

async function render(call, args) {
  const started = performance.now();
  const data = await call('render_template', args);
  assert.equal(data.success, true, 'SkyrimNet preview did not complete');
  if (args.actor_uuid) assert.equal(data.actorUUID.toUpperCase(), args.actor_uuid, 'Wrong preview speaker');
  if (args.response_target_uuid) {
    assert.equal(data.responseTargetUUID.toUpperCase(), args.response_target_uuid, 'Wrong preview target');
  }
  assert.equal(typeof data.renderedContent, 'string', 'Preview text missing');
  return { text: data.renderedContent, ms: Math.round(performance.now() - started) };
}

async function discover() {
  const refs = { A: 0x1a6da, B: 0x1a697, C: 0x1a69a, player: 0x14 };
  const expected = { A: 'true|false', B: 'true|true', C: 'false|false' };
  const actors = {};
  let installed = false;
  await session(async (call, tools) => {
    assert.ok(tools.some(tool => tool.name === 'render_template'), 'Preview tool missing');
    const functions = await call('get_quest_script_functions', quest);
    installed = [...fixture].every(([name, types]) => functions.functions?.some(fn =>
      fn.name === name && JSON.stringify(fn.parameters.map(param => param.type)) === JSON.stringify(types)));
    await record({ fixtureDiscovered: installed, questDispatchAdvertised: tools.some(tool => tool.name === 'execute_quest_function') });
    for (const [role, ref] of Object.entries(refs)) {
      const uuidCall = 'formid_to_uuid(' + ref + ')';
      const content = '{{ ' + uuidCall + ' }}|{{ is_in_faction(' + uuidCall
        + ', "CompanionsFaction") }}|{{ is_in_faction(' + uuidCall + ', "CompanionsCircle") }}';
      const { text } = await render(call, { content });
      const [uuid, companions, circle] = text.trim().split('|');
      assert.match(uuid, /^[1-9][0-9]*$/, 'Placed reference for ' + role + ' unavailable');
      if (role !== 'player') assert.equal(companions + '|' + circle, expected[role], 'Audience for ' + role + ' changed');
      actors[role] = BigInt(uuid).toString(16).toUpperCase();
    }
  });
  assert.equal(new Set(Object.values(actors)).size, 4, 'Duplicate actor resolution');
  await record({ actors: { A: 'Companions only', B: 'both factions', C: 'neither' } });
  return { actors, installed };
}

function counts(text) {
  return markers.map(marker => text.split(marker).length - 1);
}

async function matrix(label, actors, version, baseline = []) {
  const results = [];
  const combinations = [
    ['dialogue_response', 'A', 'player'], ['dialogue_response', 'B', 'player'],
    ['dialogue_response', 'C', 'player'], ['dialogue_response', 'A', 'B'],
    ['dialogue_response', 'B', 'A'], ['dialogue_response', 'C', 'B'],
    ['npc_thoughts', 'A'], ['npc_thoughts', 'B'], ['npc_thoughts', 'C'],
    ['short_inline', 'A'], ['interject_inline', 'B'], ['dialogue_target', 'A', 'B'],
  ];
  await session(async call => {
    for (const [route, speaker, listener] of combinations) {
      const named = route === 'dialogue_response' || route === 'npc_thoughts';
      const args = { actor_uuid: actors[speaker] };
      if (listener) args.response_target_uuid = actors[listener];
      if (named) args.template_name = route;
      else args.content = '{{ render_subcomponent("character_bio", "' + route + '", {"actorUUID": npc.UUID}) }}';
      const { text, ms } = await render(call, args);
      const visible = counts(text);
      const expected = version && named && speaker !== 'C' ? (version - 1) * 3 + (speaker === 'B' ? 1 : 0) : -1;
      const headings = text.split(heading).length - 1;
      const forbidden = visible.some((count, index) => count > 0 && index !== expected) || headings > (expected < 0 ? 0 : 1);
      const status = forbidden ? 'unexpected marker or heading'
        : expected >= 0 && (visible[expected] !== 1 || headings !== 1) ? 'positive preview unavailable' : 'preview assertion passed';
      const bytes = Buffer.byteLength(text);
      const control = baseline[results.length];
      results.push({ route, speaker, listener, counts: visible, headings, bytes, ms, status,
        deltaBytes: control && bytes - control.bytes,
        deltaMs: control && ms - control.ms,
      });
    }
  });
  await record({ matrix: label, results });
  assert.ok(results.every(row => row.status !== 'unexpected marker or heading'), 'Unexpected preview output in ' + label);
  return results;
}

async function readState() {
  let state;
  await session(async call => {
    const { text } = await render(call, { content:
      '{% set revision = papyrus_util("GetIntValue", player.UUID, "LivingPast.FirstEcho.Revision", 0) %}'
      + '{% set slot = "2" %}{% if odd(revision) %}{% set slot = "1" %}{% endif %}'
      + '{{ papyrus_util("IsInitialized") }}|{{ revision }}|{{ papyrus_util("GetIntValue", player.UUID, "LivingPast.FirstEchoFixture.Checkpoint", 0) }}'
      + '|{{ papyrus_util("GetIntValue", player.UUID, "LivingPast.FirstEcho.Ready" + slot, 0) }}'
      + '|{{ papyrus_util("GetStringList", player.UUID, "LivingPast.FirstEcho.Accounts" + slot) }}' });
    const [initialized, revision, checkpoint, ready, ...accounts] = text.trim().split('|');
    assert.equal(initialized, 'true', 'PapyrusUtil is not initialized');
    assert.match(revision, /^\d+$/, 'Revision unavailable');
    assert.match(checkpoint, /^\d+$/, 'Checkpoint unavailable');
    assert.match(ready, /^\d+$/, 'Slot stamp unavailable');
    const rows = JSON.parse(accounts.join('|'));
    assert.ok(Array.isArray(rows), 'StorageUtil account list unavailable');
    state = { revision: Number(revision), checkpoint: Number(checkpoint), ready: Number(ready), rows: rows.length, markers: counts(rows.join('\n')) };
  });
  return state;
}

async function waitFor(test, error) {
  const deadline = Date.now() + (values['operator-checkpoints'] ? 180000 : 45000);
  do {
    try {
      const result = await test();
      if (result) return result;
    } catch { /* Skyrim can briefly suspend the endpoint during a load. */ }
    await delay(500);
  } while (Date.now() < deadline);
  throw new Error(error);
}

async function assertState(stage, revision, checkpoint, version = 0) {
  const state = await waitFor(async () => {
    const current = await readState();
    return current.revision === revision && current.checkpoint === checkpoint ? current : null;
  }, 'Revision/checkpoint did not reach expected state in ' + stage);
  const expected = markers.map((_, index) => version > 0 && (index === (version - 1) * 3 || index === (version - 1) * 3 + 1) ? 1 : 0);
  assert.deepEqual(state.markers, expected, 'Unexpected stored account markers in ' + stage);
  assert.equal(state.ready, version ? revision : 0, 'Unexpected ready stamp in ' + stage);
  assert.equal(state.rows, version ? 2 : 0, 'Unexpected active account count in ' + stage);
  await record({ state: stage, revision, checkpointVerified: true, ready: state.ready, accountCount: state.rows, markers: state.markers });
}

async function invoke(name, argument) {
  assert.ok(values['authorized-session'] && fixture.has(name), 'Fixture call outside authorized execution');
  const args = argument === undefined ? [] : [String(argument)];
  const types = fixture.get(name);
  assert.equal(args.length, types.length, 'Fixture argument count');
  if (types[0] === 'int') assert.ok(Number.isSafeInteger(argument) && argument >= 0, 'Invalid fixture revision or token');
  if (types[0] === 'string') assert.match(argument, /^FirstEchoQA_[a-f0-9]{12}_(Baseline|Active|Retracted)$/);
  await session(call => call('execute_quest_function', { ...quest, function_name: name, arguments: args }));
}

async function runLive(actors) {
  assert.ok(isAbsolute(values['save-dir'] ?? ''), 'Authorized runs require the verified absolute MO2 save directory');
  const saveDir = await realpath(values['save-dir']);
  assert.ok((await stat(saveDir)).isDirectory(), 'MO2 save directory missing');
  const token = randomInt(1000000, 2000000000);
  const names = Object.fromEntries(['Baseline', 'Active', 'Retracted'].map(label => [label, 'FirstEchoQA_' + id + '_' + label]));
  const files = name => ['.ess', '.skse'].map(ext => join(saveDir, name + ext));

  async function consoleCheckpoint(command, label) {
    assert.ok((command === 'save' || command === 'load') && Object.hasOwn(names, label), 'Console call outside checkpoint allowlist');
    if (values['operator-checkpoints']) {
      await record({ operatorCheckpoint: command, label, name: names[label] });
      return;
    }
    try {
      await invoke(command === 'save' ? 'FirstEchoFixtureSave' : 'FirstEchoFixtureLoad', names[label]);
    } catch {
      await record({ checkpointDispatch: command, label, status: 'unconfirmed; waiting for independent evidence' });
    }
  }

  async function save(label) {
    const pair = files(names[label]);
    for (const path of pair) {
      const exists = await stat(path).then(() => true, error => { if (error.code === 'ENOENT') return false; throw error; });
      assert.equal(exists, false, 'Checkpoint path already exists');
    }
    await consoleCheckpoint('save', label);
    let previous;
    await waitFor(async () => {
      const info = await Promise.all(pair.map(path => stat(path)));
      const signature = info.map(file => [file.size, file.mtimeMs]).join('|');
      const stable = signature === previous && info.every(file => file.isFile() && file.size > 0);
      previous = signature;
      return stable;
    }, 'Paired ESS and SKSE checkpoint did not stabilize for ' + label);
    await record({ checkpoint: label, essAndCoSaveVerified: true });
    return pair;
  }

  await assertState('untouched loaded save', 0, 0);
  const baseline = await matrix('initial', actors, 0);
  const backup = await save('Baseline');
  const backupDir = join(evidenceDir, 'first-echo-backup-' + id);
  await mkdir(backupDir);
  for (const [index, ext] of ['.ess', '.skse'].entries()) {
    await copyFile(backup[index], join(backupDir, names.Baseline + ext));
  }
  await record({ backup: 'untouched advanced-save checkpoint pair copied outside MO2' });
  let cleaned = false;
  try {
    // Stamp the current memory after backing it up. Its disappearance proves the clone loaded.
    await invoke('FirstEchoFixtureCheckpoint', token);
    await assertState('pre-load checkpoint control', 0, token);
    await consoleCheckpoint('load', 'Baseline');
    await assertState('backup clone loaded before any account write', 0, 0);
    await invoke('FirstEchoFixtureCheckpoint', token);
    await assertState('armed on the clone', 0, token);
    await invoke('FirstEchoFixtureSeed', 0);
    await assertState('seeded', 1, token, 1);
    const seed = await matrix('seeded', actors, 1, baseline);
    await invoke('FirstEchoFixtureEdit', 1);
    await assertState('edited', 2, token, 2);
    await invoke('FirstEchoFixtureEdit', 1);
    await assertState('stale edit rejected', 2, token, 2);
    const edited = await matrix('edited', actors, 2, baseline);
    await save('Active');
    await consoleCheckpoint('load', 'Baseline');
    await assertState('B untouched checkpoint', 0, 0);
    await matrix('B untouched', actors, 0, baseline);
    await consoleCheckpoint('load', 'Active');
    await assertState('A restored checkpoint', 2, token, 2);
    const restored = await matrix('A restored', actors, 2, baseline);
    await invoke('FirstEchoFixtureRetract', 2);
    await assertState('retracted', 3, token);
    await matrix('retracted', actors, 0, baseline);
    await save('Retracted');
    await consoleCheckpoint('load', 'Baseline');
    await assertState('B before retraction replay', 0, 0);
    await consoleCheckpoint('load', 'Retracted');
    await assertState('retraction after reload', 3, token);
    cleaned = true;
    await record({
      result: 'save lifecycle asserted on sibling checkpoints of one advanced playthrough',
      positivePreviewLimitations: [...seed, ...edited, ...restored].filter(row => row.status !== 'preview assertion passed').length,
      outboundRequests: 'pending separately authorized trace inspection',
    });
  } finally {
    if (!cleaned) {
      try {
        const state = await readState();
        if (state.checkpoint === token && (state.revision === 1 || state.revision === 2)) {
          await invoke('FirstEchoFixtureRetract', state.revision);
          await assertState('cleanup retraction', state.revision + 1, token);
        }
      } catch {
        await record({ cleanup: 'unverified; abandon working checkpoints and use the untouched backup' });
      }
    }
  }
}

try {
  const { actors, installed } = await discover();
  if (values['authorized-session']) {
    assert.ok(installed, 'Qualification PEX methods missing from the running game');
    await runLive(actors);
  } else {
    const state = await readState();
    await record({ storageRevision: state.revision, activeAccountCount: state.rows });
    await matrix('read-only baseline', actors, 0);
  }
  console.log('Qualification evidence written to ' + reportPath);
} catch (error) {
  await record({ stopped: error.message });
  console.error('Qualification stopped. See the private report at ' + reportPath);
  process.exitCode = 1;
}
