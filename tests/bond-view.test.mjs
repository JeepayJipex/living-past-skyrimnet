import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import { bondKinds } from '../ui/bond-client.ts';
import { bytes } from '../ui/protocol.ts';

class Element {
  children = [];
  handlers = {};
  value = '';
  hidden = false;
  addEventListener(event, callback) { this.handlers[event] = callback; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  querySelectorAll() { return []; }
  add() {}
  setAttribute() {}
  removeAttribute() {}
  focus() {}
  fire(event) { this.handlers[event](); }
}

test('new drafts reopen without discovery after switching chapters, then save or discard without duplicates', async () => {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const id = '2048:Test Actors.esl';
  const character = { id, name: 'Édda' };
  const draft = { ...character, kind: 'friend', revision: 0, nature: '', history: '', available: true };
  const saved = new Map();
  let reads = 0, discoveries = 0;
  let confirm, dirty;
  class BondClient {
    bridge = { available: true, close() {} };
    async open() { return ''; }
    async list() { return Array.from(saved.values()); }
    async discover() { discoveries++; return { target: character, targetState: 'ready', nearby: [], nearbyState: 'ready' }; }
    async read() { reads++; return saved.get(id) ?? draft; }
    async save(bond) {
      const row = { ...bond, nature: 'Childhood friend', revision: 1 };
      saved.set(id, row);
      return row;
    }
  }
  const source = readFileSync(new URL('../ui/bond-view.ts', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '').replace('export class BondView', 'class BondView');
  const js = stripTypeScriptTypes(source + '\nglobalThis.View = BondView;', { mode: 'transform' });
  const context = {
    document: { getElementById: element, createElement: () => new Element() },
    window: { magelight: {} },
    FamilyClient: class {},
    Option: class {},
    randomSession: () => '0123456789abcdef',
    bondIcon: () => new Element(),
    bondKinds, BondClient, bytes,
  };
  runInNewContext(js, context);
  const view = new context.View({ close() {} }, value => { dirty = value; }, (_title, _message, _label, action) => { confirm = action; });
  const click = async idOrElement => {
    const button = typeof idOrElement === 'string' ? element(idOrElement) : idOrElement;
    button.fire('click');
    await new Promise(resolve => setImmediate(resolve));
  };
  const createDraft = async history => {
    await click('bonds-new');
    await click(element('bond-crosshair').children[0]);
    element('bond-history').value = history;
    element('bond-history').fire('input');
  };

  await view.open();
  await createDraft('We met at the bridge.');
  assert.equal(dirty, true);
  assert.equal(element('bonds-established').children.length, 0);
  assert.equal(element('bonds-drafts').children.length, 1);
  view.close(true);
  await view.open();
  await click(element('bonds-drafts').children[0]);
  assert.equal(element('bond-history').value, 'We met at the bridge.');
  assert.equal(reads, 1);
  assert.equal(discoveries, 1);
  await click('bond-discard');
  assert.equal(element('bonds-drafts').children.length, 1);
  confirm();
  assert.equal(element('bonds-drafts').children.length, 0);
  assert.equal(dirty, false);

  await createDraft('Our second draft.');
  await click('bond-save');
  assert.equal(element('bonds-established').children.length, 1);
  assert.equal(element('bonds-drafts').children.length, 0);
  assert.equal(saved.get(id).history, 'Our second draft.');
  element('bond-history').value = 'An edit to the established bond.';
  element('bond-history').fire('input');
  assert.equal(element('bonds-established').children.length, 1);
  assert.equal(element('bonds-drafts').children.length, 0);
});
