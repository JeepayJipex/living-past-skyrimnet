import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import { bondKinds } from '../ui/bond-client.ts';
import { bondHistoryPreview, hasHistoryConflict, sanitizeRelationshipHistory } from '../ui/relationships-client.ts';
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

function journal(RelationshipsClient) {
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
    relationshipsVersionSupported = !!RelationshipsClient;
    async open() { return RelationshipsClient ? 'Relationships 2.6.1' : ''; }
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
    requestAnimationFrame: () => {},
    bondIcon: () => new Element(),
    bondKinds, BondClient, bytes, RelationshipsClient, bondHistoryPreview, hasHistoryConflict, sanitizeRelationshipHistory,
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

  return { view, element, click, createDraft, id, saved, confirm: () => confirm(), stats: () => ({ dirty, reads, discoveries }) };
}

test('new drafts reopen without discovery after switching chapters, then save or discard without duplicates', async () => {
  const { view, element, click, createDraft, id, saved, confirm, stats } = journal();
  await view.open();
  await createDraft('We met at the bridge.');
  assert.equal(stats().dirty, true);
  assert.equal(element('bonds-established').children.length, 0);
  assert.equal(element('bonds-drafts').children.length, 1);
  view.close(true);
  await view.open();
  await click(element('bonds-drafts').children[0]);
  assert.equal(element('bond-history').value, 'We met at the bridge.');
  assert.equal(stats().reads, 1);
  assert.equal(stats().discoveries, 1);
  await click('bond-discard');
  assert.equal(element('bonds-drafts').children.length, 1);
  confirm();
  assert.equal(element('bonds-drafts').children.length, 0);
  assert.equal(stats().dirty, false);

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


test('Relationships disclosures reveal decisions while save and remove stay available', async () => {
  const remote = { enrolled: true, standing: 'Ally', history: '', lastShared: '', detached: false };
  class RelationshipsClient {
    async setting() { return true; }
    async page() { return { next: -1, total: 1, skipped: 0, actors: [{ id, name: 'Édda', standing: 'Ally' }] }; }
    async read() { return { ...remote }; }
    async apply() { throw new Error('Relationships could not verify the transfer.'); }
  }
  const { view, element, click, id, saved, confirm } = journal(RelationshipsClient);
  await view.open();
  await click(element('bonds-linked').children[0]);
  assert.equal(element('bond-standing-name').textContent, 'Ally');
  assert.equal(element('bond-sync-state').textContent, 'Imported');
  assert.equal(element('bond-sync-history-options').hidden, true);

  const updateHistory = text => {
    element('bond-history').value = text;
    element('bond-history').fire('input');
  };
  element('bond-kind').value = 'friend';
  updateHistory('Our shared past. '.repeat(40));
  assert.equal(element('bond-sync-state').textContent, 'Preview too long');
  assert.equal(element('bond-sync-history-options').hidden, false);
  assert.equal(element('bond-footer').hidden, false);

  remote.history = 'Their own account.';
  await click('bonds-sync-refresh');
  updateHistory('A different account.');
  assert.equal(element('bond-sync-state').textContent, 'History conflict');
  assert.equal(element('bond-sync-replace').hidden, false);
  await click('bond-save');
  assert.equal(saved.get(id).history, 'A different account.');
  assert.equal(element('bond-remove').hidden, false);
  assert.equal(element('bond-sync-replace').disabled, false);
  assert.equal(element('bond-sync-retry').disabled, true);

  await click('bond-sync-replace');
  assert.equal(element('bond-sync-state').textContent, 'History conflict');
  confirm();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(element('bond-sync-state').textContent, 'Sync error');
  assert.match(element('bond-relationships-status').textContent, /could not verify/);
  assert.equal(element('bond-sync-history-options').hidden, false);
  assert.equal(saved.get(id).history, 'A different account.');
});
