import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import { bytes } from '../ui/protocol.ts';
import { splitNarrative } from '../ui/narrative.ts';
import { validateLabel } from '../ui/chronicle-client.ts';

const tick = () => new Promise(resolve => setImmediate(resolve));
class Element {
  value = ''; textContent = ''; hidden = false; disabled = false; children = []; listeners = {};
  addEventListener(type, callback) { this.listeners[type] = callback; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  querySelectorAll() { return []; }
  fire(type) { this.listeners[type]?.(); }
}
function setup(initial = {}) {
  const elements = {};
  const document = { querySelector(selector) { return elements[selector] ??= new Element(); }, createElement() { return new Element(); } };
  const state = {revision: 0, personalRevision: 0, active: '', role: '', history: '', shared: '', personal: '', ...initial};
  class Client {
    work = {}; selected = -1; closed = false;
    close() { this.closed = true; }
    receive() {}
    async read(field) { return ({FamilyId: state.active, Role: state.role, History: state.history, SharedPersonal: state.shared, Personal: state.personal})[field]; }
    async write(field, value) { this.work[field] = value; }
    async request(op, arg) {
      if (op === 'O') return `1|${state.revision}|${state.personalRevision}`;
      if (op === 'F') { this.selected = Number(arg); return 'test.family'; }
      if (op === 'G') return ({name: 'Test family', location: 'Whiterun', description: 'A family', 'home.name': 'House', members: '1', key: '1'})[arg];
      if (op === 'M') return '1|Relative';
      if (op === 'K') {
        if (Number(arg) !== state.revision) throw Error('Revision changed');
        Object.assign(state, {active: 'test.family', role: this.work.Role, history: this.work.History, shared: this.work.SharedPersonal});
        return String(++state.revision);
      }
      if (op === 'P') { state.personal = this.work.Personal; return String(++state.personalRevision); }
      if (op === 'X') { state.active = ''; return String(++state.revision); }
      if (op === 'Y') return 'House key received';
      throw Error('Unknown request');
    }
  }
  const source = readFileSync(new URL('../ui/family-view.ts', import.meta.url), 'utf8');
  const js = stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm, '').replace('export class FamilyView', 'class FamilyView') + '\nglobalThis.View = FamilyView;');
  const context = {FamilyClient: Client, bytes, splitNarrative, validateLabel, document, window: {magelight: {send() {}}}, crypto: {getRandomValues: array => array.fill(1)}, Uint8Array, Error};
  runInNewContext(js, context);
  let dirty = false;
  const view = new context.View(action => action(), value => { dirty = value; });
  const el = name => elements['#' + name];
  return {view, state, el, get dirty() { return dirty; }};
}

test('browses, activates, reopens and deactivates an origin', async () => {
  const v = setup(); await v.view.open('families');
  assert.equal(v.el('families').children.length, 1);
  v.el('families').children[0].fire('click'); await tick();
  assert.equal(v.el('family-name').textContent, 'Test family');
  v.el('family-role').value = 'custom'; v.el('family-role').fire('change');
  v.el('family-custom').value = 'Younger cousin'; v.el('family-custom').fire('input');
  v.el('family-history').value = 'A shared story'; v.el('family-history').fire('input');
  assert.equal(v.dirty, true);
  v.el('family-save').fire('click'); await tick();
  assert.equal(v.state.role, 'Younger cousin'); assert.equal(v.state.history, 'A shared story'); assert.equal(v.dirty, false);
  v.view.close(); await v.view.open('families'); v.el('families').children[0].fire('click'); await tick();
  assert.equal(v.el('family-custom').value, 'Younger cousin'); assert.equal(v.el('family-history').value, 'A shared story');
  v.el('family-deactivate').fire('click'); assert.equal(v.el('family-deactivate-confirm').hidden, false);
  v.el('family-deactivate-accept').fire('click'); await tick(); assert.equal(v.state.active, '');
});

test('personal backstory survives reopening separately from family history', async () => {
  const v = setup(); await v.view.open('personal');
  v.el('personal-history').value = 'A private past'; v.el('personal-history').fire('input');
  v.el('personal-save').fire('click'); await tick();
  v.view.close(); await v.view.open('personal');
  assert.equal(v.el('personal-history').value, 'A private past'); assert.equal(v.state.shared, '');
});
