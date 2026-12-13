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
  const elements = Object.fromEntries(['status','bridge-wait','bridge-message','discard-confirmation','discard-cancel','discard-accept','family-open','personal-open','bonds-open','legacy-open','close'].map(id => [id, new Element()]));
  const document = {body: new Element(), visibilityState: 'visible', listeners: {}, querySelectorAll: () => [], querySelector: id => elements[id.slice(1)], getElementById: id => elements[id], addEventListener(name, callback) { this.listeners[name] = callback; }};
  const calls = []; const timers = []; let markDirty;
  let family, bonds, legacy, markLegacyDirty;
  class FamilyView {
    bridgeBusy = false;
    constructor(discard, mark) { family = this; markDirty = mark; }
    open(mode) { calls.push(['open',mode]); }
    invalidateCatalog() {}
    close() { calls.push(['close']); }
    receive(frame) { calls.push(['receive',frame]); this.bridgeBusy = false; }
  }
  class BondView {
    bridgeBusy = false;
    constructor() { bonds = this; }
    open() { calls.push(['bonds-open']); }
    close() {}
    receive(frame) { calls.push(['bonds-receive',frame]); this.bridgeBusy = false; }
  }
  class LegacyView {
    bridgeBusy = false;
    constructor(mark) { legacy = this; markLegacyDirty = mark; }
    open() { calls.push(['legacy-open']); }
    close() {}
    receive(frame) { calls.push(['legacy-receive', frame]); this.bridgeBusy = false; }
  }
  class PortableView { active = false; close() { return false; } }
  const window = {magelight: {send(...args) { calls.push(['send',...args]); }}};
  const source = readFileSync(new URL('../ui/main.ts', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm,'').replace(/declare global \{[^\n]+\}\s*/,'');
  runInNewContext(stripTypeScriptTypes(source), {document, window, FamilyView, BondView, LegacyView, PortableView, setTimeout: (_callback, delay) => timers.push(delay), clearTimeout: () => {}});
  return {elements, document, window, calls, timers, family, bonds, legacy, markLegacyDirty, markDirty: value => markDirty(value)};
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

test('chapter selection and initialization show status until the bridge is ready', () => {
  const view = setup();
  view.elements['family-open'].fire('click');
  assert.equal(view.elements['bridge-wait'].hidden, false);
  view.window.lpBridgePending();
  assert.match(view.elements['bridge-message'].textContent, /Checking your saved chronicle/);
  assert.equal(view.timers.at(-1), 65000);
  assert.deepEqual(view.calls, []);
  view.window.lpBridgeReady();
  assert.equal(view.elements['bridge-wait'].hidden, true);
  assert.deepEqual(view.calls, [['open', 'families']]);
});

test('chapter handoff waits for outstanding replies in both directions', () => {
  const view = setup();
  view.window.lpBridgeReady();

  view.family.bridgeBusy = true;
  view.elements['bonds-open'].fire('click');
  assert.match(view.elements.status.textContent, /Finishing a journal request/);
  assert.deepEqual(view.calls, [['open', 'families']]);
  view.window.lpReceive('family acknowledgement');
  assert.deepEqual(view.calls.at(-1), ['receive', 'family acknowledgement']);
  view.elements['bonds-open'].fire('click');
  assert.deepEqual(view.calls.slice(-2), [['close'], ['bonds-open']]);

  view.bonds.bridgeBusy = true;
  view.elements['personal-open'].fire('click');
  view.elements.close.fire('click');
  assert.deepEqual(view.calls.at(-1), ['bonds-open']);
  view.window.lpReceive('bond acknowledgement');
  assert.deepEqual(view.calls.at(-1), ['bonds-receive', 'bond acknowledgement']);
  view.elements['personal-open'].fire('click');
  assert.deepEqual(view.calls.at(-1), ['open', 'personal']);
});

test('Legacy protects chapter navigation and ignores late replies after a chapter switch', () => {
  const view = setup();
  view.window.lpBridgeReady();
  view.elements['legacy-open'].fire('click');
  assert.deepEqual(view.calls.at(-1), ['legacy-open']);
  view.legacy.bridgeBusy = true;
  view.elements['family-open'].fire('click');
  assert.deepEqual(view.calls.at(-1), ['legacy-open']);
  view.window.lpReceive('legacy acknowledgement');
  assert.deepEqual(view.calls.at(-1), ['legacy-receive', 'legacy acknowledgement']);
  view.markLegacyDirty(true);
  view.elements['family-open'].fire('click');
  assert.equal(view.elements['discard-confirmation'].hidden, false);
  view.elements['discard-cancel'].fire('click');
  assert.deepEqual(view.calls.at(-1), ['legacy-receive', 'legacy acknowledgement']);
  view.elements['family-open'].fire('click');
  view.elements['discard-accept'].fire('click');
  assert.deepEqual(view.calls.at(-1), ['open', 'families']);
});
