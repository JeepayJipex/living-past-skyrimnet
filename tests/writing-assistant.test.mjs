import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import { WritingSession } from '../ui/writing-session.ts';
import { bytes } from '../ui/protocol.ts';
import { splitNarrative } from '../ui/narrative.ts';
import { validateLabel } from '../ui/chronicle-client.ts';
const tick = () => new Promise(resolve => setImmediate(resolve));
class Element {
  value = ''; hidden = false; disabled = false; textContent = ''; listeners = {};
  addEventListener(name, callback) { this.listeners[name] = callback; }
  querySelectorAll() { return []; }
  fire(name) { if (!this.disabled) this.listeners[name]?.(); }
  dispatchEvent() { this.changed = true; }
}
function setup(request) {
  const ids = ['writing-dialog','writing-guidance','writing-proposal','writing-status','writing-action','writing-accept','writing-generate','writing-cancel'];
  const nodes = Object.fromEntries(ids.map(id => [id, new Element()]));
  nodes['writing-action'].value = 'generate';
  const document = {querySelector(selector) { return nodes[selector.slice(1)]; }};
  const source = readFileSync(new URL('../ui/writing-assistant.ts', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '').replace('export class WritingAssistant', 'class WritingAssistant') + '\nglobalThis.Assistant = WritingAssistant;';
  const js = stripTypeScriptTypes(source, {mode:'transform'});
  const sandbox = {document, WritingSession, bytes, splitNarrative, validateLabel, Event: class {}};
  runInNewContext(js, sandbox);
  const editor = new Element(); editor.value = 'Original draft';
  let epoch = 1;
  const assistant = new sandbox.Assistant(request, (target,draft,guidance,action) => ({target,draft,guidance,action,saveEpoch:epoch,familyId:'family'}), () => {});
  return {nodes, editor, assistant, changeSave() { epoch++; }};
}
test('proposal does not overwrite the draft until explicitly accepted', async () => {
  const view = setup(async () => 'An alternative.'); view.assistant.open('relationship', view.editor);
  view.nodes['writing-generate'].fire('click'); await tick();
  assert.equal(view.editor.value, 'Original draft');
  view.nodes['writing-proposal'].value = 'Edited proposal'; view.nodes['writing-accept'].fire('click');
  assert.equal(view.editor.value, 'Edited proposal'); assert.equal(view.editor.changed, true);
});
test('a proposal is rejected after save context changes', async () => {
  const view = setup(async () => 'An alternative.'); view.assistant.open('relationship', view.editor);
  view.nodes['writing-generate'].fire('click'); await tick(); view.changeSave(); view.nodes['writing-accept'].fire('click');
  assert.equal(view.editor.value, 'Original draft'); assert.match(view.nodes['writing-status'].textContent, /no longer current/);
});
test('cancellation discards a late response and keeps the original draft', async () => {
  let complete; const view = setup(() => new Promise(resolve => { complete = resolve; }));
  view.assistant.open('relationship', view.editor); view.nodes['writing-generate'].fire('click');
  view.nodes['writing-cancel'].fire('click'); complete('Late response'); await tick();
  assert.equal(view.editor.value, 'Original draft'); assert.equal(view.nodes['writing-dialog'].hidden, true);
});

test('slot exhaustion is displayed and leaves the manual draft intact', async () => {
  const view = setup(async () => { throw new Error('All 32 request slots are occupied. You can continue writing manually.'); });
  view.assistant.open('personal', view.editor); view.nodes['writing-generate'].fire('click'); await tick();
  assert.match(view.nodes['writing-status'].textContent, /32 request slots are occupied/);
  assert.equal(view.editor.value, 'Original draft'); assert.equal(view.nodes['writing-accept'].disabled, true);
});
