import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
class Element {
  hidden = false; textContent = ''; listeners = {}; classList = { toggle() {} };
  addEventListener(name, callback) { this.listeners[name] = callback; }
  focus() {}
  fire(name) { this.listeners[name]?.(); }
}
function setup() {
  const elements = Object.fromEntries(['status','discard-confirmation','discard-cancel','discard-accept','family-open','personal-open','close'].map(id => [id, new Element()]));
  const document = {visibilityState: 'visible', listeners: {}, querySelectorAll: () => [], querySelector: id => elements[id.slice(1)], addEventListener(name, callback) { this.listeners[name] = callback; }};
  const calls = []; let markDirty;
  class FamilyView { constructor(discard, mark) { markDirty = mark; } open(mode) { calls.push(['open',mode]); } close() { calls.push(['close']); } receive(frame) { calls.push(['receive',frame]); } }
  const window = {magelight: {send(...args) { calls.push(['send',...args]); }}};
  const source = readFileSync(new URL('../ui/main.ts', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm,'').replace(/declare global \{[^\n]+\}\s*/,'');
  runInNewContext(stripTypeScriptTypes(source), {document, window, FamilyView, setTimeout: () => 1, clearTimeout: () => {}});
  return {elements, document, window, calls, markDirty: value => markDirty(value)};
}
test('waits for the bridge and opens families after the ready callback', () => {
  const view = setup(); assert.deepEqual(view.calls, []);
  view.window.lpBridgeReady(); assert.deepEqual(view.calls, [['open','families']]);
  view.window.lpBridgeReady(); assert.equal(view.calls.length, 1);
});
test('save changes clear the view and wait for a fresh bridge handshake', () => {
  const view = setup(); view.window.lpBridgeReady(); view.window.lpGameLoaded();
  assert.deepEqual(view.calls.at(-1), ['close']);
  view.window.lpBridgeReady(); assert.deepEqual(view.calls.at(-1), ['open','families']);
});
test('close waits for confirmation when a draft is dirty', () => {
  const view = setup(); view.window.lpBridgeReady(); view.markDirty(true);
  view.elements.close.fire('click'); assert.equal(view.elements['discard-confirmation'].hidden, false);
  view.elements['discard-cancel'].fire('click'); assert.equal(view.calls.filter(c => c[0] === 'send').length, 0);
  view.elements.close.fire('click'); view.elements['discard-accept'].fire('click');
  assert.deepEqual(view.calls.at(-1), ['send','lpClose','close']);
});
