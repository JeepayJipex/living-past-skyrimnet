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
  setAttribute() {}
  removeAttribute() {}
  focus() {}
  fire(type) { this.listeners[type]?.(); }
}
function setup(initial = {}) {
  const elements = {};
  const document = { querySelector(selector) { return elements[selector] ??= new Element(); }, createElement() { return new Element(); } };
  const state = {calls: [], revision: 0, personalRevision: 0, active: '', role: '', history: '', shared: '', personal: '', profile: '', profileRevision: 0, ...initial};
  const familyIds = state.familyIds ?? ['test.family'];
  class Client {
    work = {}; selected = -1; closed = false;
    get available() { return !this.closed; }
    close() { this.closed = true; }
    receive() {}
    async read(field) { state.calls.push('read:' + field); return ({FamilyId: state.active, Role: state.role, History: state.history, SharedPersonal: state.shared, Personal: state.personal, Profile: state.profile})[field]; }
    async familyDetails(index) { state.calls.push('details'); this.selected = index === 'active' ? familyIds.indexOf(state.active) : index; const id = familyIds[this.selected]; return {id, description:'A family ' + id, home:'House', keyStatus:state.keyStatus ?? (state.hasKey ? '2' : '1'), members:['Relative ' + id]}; }
    async familyPage(cursor) {
      state.calls.push('summary');
      state.cursors ??= [];
      state.cursors.push(cursor);
      if (state.holdPage) await state.holdPage;
      if (state.pageFailure || state.failAt === cursor) throw Error('Index unavailable');
      const entries = familyIds.slice(cursor, cursor + 12).map((id, offset) => ({index:cursor + offset, id, name:state.familyNames?.[cursor + offset] ?? 'Test family', location:cursor % 2 ? 'Riften' : 'Whiterun', region:cursor % 2 ? 'Rift' : 'Whiterun', category:'Household', emblem:'sun', accent:'gold', keywords:'Forge', provenance:'community'}));
      return {next:cursor + entries.length, entries, unavailable:0};
    }
    async write(field, value) { this.work[field] = value; if (state.holdWrite) await state.holdWrite; }
    async request(op, arg) {
      state.calls.push(op);
      if (op === 'O' && state.folderUnavailable) return '-1|0|0|0|test.orphan|-1';
      if (op === 'O') return `${familyIds.length}|${state.revision}|${state.personalRevision}|${state.profileRevision}|${state.recorded ?? ''}|${familyIds.indexOf(state.active)}`;
      if (op === 'F') { this.selected = Number(arg); return familyIds[this.selected]; }
      if (op === 'G') {
        if (arg === 'key' && state.keyStatusError) throw Error('House key unavailable');
        return ({name: state.familyNames?.[this.selected] ?? 'Test family', location: 'Whiterun', description: 'A family', 'home.name': 'House', members: '1', key: '1', 'visual.emblem': 'sun', 'visual.accent': 'gold'})[arg];
      }
      if (op === 'M') return '1|Relative';
      if (op === 'K') {
        if (Number(arg) !== state.revision) throw Error('Revision changed');
        const next = familyIds[this.selected];
        if (state.active !== next && state.recorded === state.active) state.recorded = '';
        Object.assign(state, {active: next, role: this.work.Role, history: this.work.History, shared: this.work.SharedPersonal});
        return String(++state.revision) + (state.originCleanup ? '|' + state.originCleanup : '');
      }
      if (op === 'P') { state.personal = this.work.Personal; return String(++state.personalRevision); }
      if (op === 'U') { if (Number(arg) !== state.profileRevision) throw Error('Profile revision changed'); state.profile = this.work.Profile; return String(++state.profileRevision); }
      if (op === 'X') { state.active = ''; return String(++state.revision); }
      if (op === 'Y') { state.hasKey = true; return state.keyStatus === '4' ? '5' : '2'; }
      if (op === 'H') {
        if (arg === 'status') return state.rightsStatus ?? 'available';
        state.rightsRequests ??= [];
        state.rightsRequests.push(arg);
        const [action, revision, familyId] = arg.split('|');
        assert.equal(Number(revision), state.revision);
        if (action === 'claim') {
          state.recorded = familyId;
          state.rightsStatus = state.claimStatus ?? 'active';
          return state.claimReply ?? state.rightsStatus;
        }
        assert.equal(familyId, state.recorded);
        if (state.releaseResult === 'partial') return 'partial';
        state.recorded = '';
        state.rightsStatus = 'available';
        return state.releaseResult ?? 'released';
      }
      if (op === 'T') { state.projectionDisabled = true; return 'disabled'; }
      throw Error('Unknown request');
    }
  }
  const source = readFileSync(new URL('../ui/family-view.ts', import.meta.url), 'utf8');
  const js = stripTypeScriptTypes(source.replace(/^import .*;\r?\n/gm, '').replace('export class FamilyView', 'class FamilyView') + '\nglobalThis.View = FamilyView;');
  class WritingAssistant {
    constructor(_send, context) { this.context = context; }
    open(target) { state.context = this.context(target, '', '', 'generate'); }
    close() {}
  }
  const context = {makeCrest: () => new Element(), WritingAssistant, FamilyClient: Client, randomSession: () => "0123456789abcdef", bytes, splitNarrative, validateLabel, document, window: {magelight: {send() {}}}, crypto: {getRandomValues: array => array.fill(1)}, requestAnimationFrame: () => {}, Uint8Array, Error};
  runInNewContext(js, context);
  let dirty = false;
  const view = new context.View(action => action(), value => { dirty = value; });
  const el = name => elements['#' + name];
  return {view, state, el, get dirty() { return dirty; }};
}

test('browses, activates, reopens and deactivates an origin', async () => {
  const v = setup(); await v.view.open('families');
  assert.equal(v.el('families').children.length, 1);
  assert.equal(v.el('family-feedback').textContent, '');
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

test('household rights are explicit, independent of the key, and release preserves external changes', async () => {
  const v = setup({active: 'test.family', revision: 3});
  await v.view.open('families');
  v.el('families').children[0].fire('click');
  await tick();
  assert.equal(v.el('household-status').textContent, 'Available');
  v.el('family-key').fire('click');
  await tick();
  assert.equal(v.el('family-key-received').hidden, false);
  assert.equal(v.el('family-key').hidden, true);
  assert.equal(v.state.rightsRequests, undefined);
  v.el('household-action').fire('click');
  assert.equal(v.state.rightsRequests, undefined);
  v.el('household-accept').fire('click');
  await tick();
  assert.deepEqual(v.state.rightsRequests, ['claim|3|test.family']);
  assert.equal(v.el('household-status').textContent, 'Active');
  v.state.rightsStatus = 'changed';
  v.state.releaseResult = 'preserved';
  v.view.close();
  await v.view.open('families');
  v.el('families').children[0].fire('click');
  await tick();
  assert.equal(v.el('household-action').textContent, 'Relinquish family rights');
  assert.equal(v.el('family-key-received').hidden, false);
  v.el('household-action').fire('click');
  v.el('household-accept').fire('click');
  await tick();
  assert.match(v.el('household-feedback').textContent, /membership was preserved/);
  assert.deepEqual(v.state.rightsRequests, ['claim|3|test.family', 'release|3|test.family']);
});

test('an existing membership still needs confirmation and a received key cannot be requested again', async () => {
  const v = setup({active: 'test.family', hasKey: true, rightsStatus: 'available-existing', claimStatus: 'existing', releaseResult: 'preserved'});
  await v.view.open('families');
  v.el('families').children[0].fire('click');
  await tick();
  assert.match(v.el('household-status').textContent, /existing membership will be preserved/);
  assert.equal(v.el('family-key-received').hidden, false);
  assert.equal(v.el('family-key').hidden, true);
  assert.deepEqual(v.state.rightsRequests, undefined);
  v.el('household-action').fire('click');
  v.el('household-accept').fire('click');
  await tick();
  assert.equal(v.el('household-status').textContent, 'Active · existing membership');
  v.el('household-action').fire('click');
  v.el('household-accept').fire('click');
  await tick();
  assert.match(v.el('household-feedback').textContent, /membership was preserved/);
  assert.equal(v.el('family-key-received').hidden, false);
});

test('household and key availability describe independent failures', async () => {
  for (const [status, keyStatus, rightsMessage, keyMessage] of [
    ['unsupported', '1', /have not been approved/, null],
    ['no-home', '0', /no verified family property/, /no verified key/],
    ['incompatible', '3', /loaded records differ/, /loaded door and key/],
  ]) {
    const v = setup({active: 'test.family', keyStatus, rightsStatus: status});
    await v.view.open('families');
    v.el('families').children[0].fire('click');
    await tick();
    assert.match(v.el('household-status').textContent, rightsMessage);
    assert.equal(v.el('household-action').hidden, true);
    assert.equal(v.el('family-key').hidden, keyStatus !== '1');
    assert.equal(v.el('family-key-unavailable').hidden, !keyMessage);
    if (keyMessage) assert.match(v.el('family-key-unavailable').textContent, keyMessage);
  }
});

test('offers the official keys despite an unverified lock and retains the warning after receipt', async () => {
  const v = setup({active: 'test.family', keyStatus: '4', rightsStatus: 'incompatible'});
  await v.view.open('families');
  v.el('families').children[0].fire('click');
  await tick();
  assert.equal(v.el('family-key').hidden, false);
  assert.equal(v.el('family-key-received').hidden, true);
  assert.match(v.el('family-key-unavailable').textContent, /locks or key records could not be verified/);
  v.el('family-key').fire('click');
  await tick();
  assert.equal(v.el('family-key').hidden, true);
  assert.equal(v.el('family-key-received').hidden, false);
  assert.equal(v.el('family-key-unavailable').hidden, false);
  assert.equal(v.el('household-action').hidden, true);
});

test('switches households with an empty new history and keeps the original key', async () => {
  const v = setup({familyIds: ['test.family', 'test.second'], active: 'test.family', revision: 3, recorded: 'test.family', history: 'Old story', hasKey: true, originCleanup: 'Preserved'});
  await v.view.open('families');
  v.el('families').children[1].fire('click');
  await tick();
  assert.equal(v.el('family-history').value, '');
  v.el('family-save').fire('click');
  v.el('family-replace-accept').fire('click');
  await tick();
  assert.equal(v.state.active, 'test.second');
  assert.equal(v.state.history, '');
  assert.equal(v.state.recorded, '');
  assert.equal(v.state.hasKey, true);
  assert.match(v.el('family-feedback').textContent, /origin is active/);
});

test('reports the verified active rank when claim readback initially returns partial', async () => {
  const v = setup({active: 'test.family', revision: 3, claimReply: 'Partial', claimStatus: 'Active'});
  await v.view.open('families');
  v.el('families').children[0].fire('click');
  await tick();
  v.el('household-action').fire('click');
  v.el('household-accept').fire('click');
  await tick();
  assert.equal(v.el('household-status').textContent, 'Active');
  assert.equal(v.el('household-action').textContent, 'Relinquish family rights');
  assert.equal(v.el('household-feedback').textContent, 'Family rights claimed.');
});

test('a failed key status read does not mask a confirmed origin save', async () => {
  const v = setup({keyStatusError: true});
  await v.view.open('families');
  v.el('families').children[0].fire('click');
  await tick();
  v.el('family-save').fire('click');
  await tick();
  assert.equal(v.state.active, 'test.family');
  assert.match(v.el('family-feedback').textContent, /origin is active/);
  assert.equal(v.el('family-key-row').hidden, true);
});

test('an orphaned rights record remains actionable when cleanup fails', async () => {
  const v = setup({recorded: 'missing.family', revision: 6, releaseResult: 'partial'});
  await v.view.open('families');
  assert.equal(v.el('household-recovery').hidden, false);
  v.el('household-recover').fire('click');
  await tick();
  assert.match(v.el('family-feedback').textContent, /record was retained/);
  assert.equal(v.el('household-recovery').hidden, false);
  v.state.releaseResult = 'released';
  v.el('household-recover').fire('click');
  await tick();
  assert.equal(v.el('household-recovery').hidden, true);
});

test('personal backstory survives reopening separately from family history', async () => {
  const v = setup(); await v.view.open('personal');
  v.el('personal-history').value = 'A private past'; v.el('personal-history').fire('input');
  v.el('personal-save').fire('click'); await tick();
  v.view.close(); await v.view.open('personal');
  assert.equal(v.el('personal-history').value, 'A private past'); assert.equal(v.state.shared, '');
});


test('profile is saved separately and preserves unsaved personal edits', async () => {
  const view = setup(); await view.view.open('personal');
  view.el('personal-history').value = 'Unpublished private draft'; view.el('personal-history').fire('input');
  view.el('profile-history').value = 'Public profile'; view.el('profile-history').fire('input');
  view.el('profile-save').fire('click'); await tick();
  assert.equal(view.state.profile, 'Public profile');
  assert.equal(view.state.personal, ''); assert.equal(view.dirty, true);
  view.view.close(); await view.view.open('personal');
  assert.equal(view.el('profile-history').value, 'Public profile');
  assert.equal(view.el('personal-history').value, '');
});

test('navigation preserves drafts and closing clears them for save isolation', async () => {
  const v = setup(); await v.view.open('personal');
  v.el('personal-history').value = 'Personal draft'; v.el('personal-history').fire('input');
  await v.view.open('families'); v.el('families').children[0].fire('click'); await tick();
  v.el('family-history').value = 'Family draft'; v.el('family-history').fire('input');
  v.el('family-back').fire('click'); v.el('families').children[0].fire('click'); await tick();
  assert.equal(v.el('family-history').value, 'Family draft');
  await v.view.open('personal'); assert.equal(v.el('personal-history').value, 'Personal draft');
  v.el('profile-history').value = 'Profile'; v.el('profile-history').fire('input');
  v.el('profile-save').fire('click'); await tick(); assert.equal(v.dirty, true);
  v.view.close(); await v.view.open('personal');
  assert.equal(v.el('personal-history').value, ''); assert.equal(v.dirty, false);
  await v.view.open('families'); v.el('families').children[0].fire('click'); await tick();
  assert.equal(v.el('family-history').value, '');
});


test('returning to the chronicle preserves a draft until the journal closes', async () => {
  const v = setup(); await v.view.open('personal');
  v.el('personal-history').value = 'Unfinished memory'; v.el('personal-history').fire('input');
  v.view.close(true); await v.view.open('families'); await v.view.open('personal');
  assert.equal(v.el('personal-history').value, 'Unfinished memory');
  v.view.close(); await v.view.open('personal');
  assert.equal(v.el('personal-history').value, '');
});

test('cached family list and character are reused until journal closes', async () => {
  const v = setup(); await v.view.open('families'); await v.view.open('personal');
  const before = v.state.calls.length;
  await v.view.open('families'); await v.view.open('personal');
  assert.equal(v.state.calls.length, before);
  v.view.close(); await v.view.open('families');
  assert.ok(v.state.calls.length > before);
});

test('stopping legacy projection requires confirmation and preserves profile', async () => {
  const v = setup({profile: 'Existing profile'}); await v.view.open('personal');
  v.el('profile-stop').fire('click');
  assert.equal(v.state.projectionDisabled, undefined);
  v.el('profile-stop-cancel').fire('click');
  assert.equal(v.state.projectionDisabled, undefined);
  v.el('profile-stop').fire('click'); v.el('profile-stop-accept').fire('click'); await tick();
  assert.equal(v.state.projectionDisabled, true);
  assert.equal(v.state.profile, 'Existing profile');
});

test('edits made during personal save remain unsaved and are preserved', async () => {
  const v = setup(); await v.view.open('personal');
  let release; v.state.holdWrite = new Promise(resolve => { release = resolve; });
  v.el('personal-history').value = 'First version'; v.el('personal-history').fire('input');
  v.el('personal-save').fire('click'); await tick();
  v.el('personal-history').value = 'Later edit'; v.el('personal-history').fire('input');
  release(); await tick();
  assert.equal(v.state.personal, 'First version'); assert.equal(v.el('personal-history').value, 'Later edit'); assert.equal(v.dirty, true);
  await v.view.open('families'); await v.view.open('personal');
  assert.equal(v.el('personal-history').value, 'Later edit');
});

test('edits made during family save are not marked saved', async () => {
  const v=setup(); await v.view.open('families'); v.el('families').children[0].fire('click'); await tick();
  let release; v.state.holdWrite = new Promise(resolve => { release = resolve; });
  v.el('family-history').value='Original'; v.el('family-history').fire('input');
  v.el('family-save').fire('click'); await tick();
  v.el('family-history').value='Newer edit'; v.el('family-history').fire('input');
  release(); await tick();
  assert.equal(v.state.history,'Original'); assert.equal(v.el('family-history').value,'Newer edit'); assert.equal(v.dirty,true);
});

test('edits made during profile save are not marked saved', async () => {
  const v=setup(); await v.view.open('personal');
  let release; v.state.holdWrite = new Promise(resolve => { release = resolve; });
  v.el('profile-history').value='Original profile'; v.el('profile-history').fire('input');
  v.el('profile-save').fire('click'); await tick();
  v.el('profile-history').value='Newer profile'; v.el('profile-history').fire('input');
  release(); await tick();
  assert.equal(v.state.profile,'Original profile'); assert.equal(v.el('profile-history').value,'Newer profile'); assert.equal(v.dirty,true);
});

test('Scribe uses the family in the editor and uses the active origin for personal targets', async () => {
  const v = setup({familyIds:['test.origin','test.other'], familyNames:['Origin','Other'], active:'test.origin', role:'Cousin'});
  await v.view.open('families');
  v.el('families').children[1].fire('click');
  await tick();
  v.el('write-family').fire('click');
  assert.equal(v.state.context.familyId,'test.other');
  assert.equal(v.state.context.familyContext,'A family test.other');
  await v.view.open('personal');
  v.el('write-profile').fire('click');
  assert.equal(v.state.context.familyName,'Origin');
  assert.equal(v.state.context.familyMembers,'Relative test.origin');
  assert.equal(v.state.context.role,'Cousin');

  await v.view.open('families');
  v.el('families').children[1].fire('click');
  await tick();
  v.el('family-save').fire('click');
  v.el('family-replace-accept').fire('click');
  await tick();
  await v.view.open('personal');
  v.el('write-personal').fire('click');
  assert.equal(v.state.context.familyId,'test.other');
  assert.equal(v.state.context.familyContext,'A family test.other');

  await v.view.open('families');
  v.el('families').children[1].fire('click');
  await tick();
  v.el('family-deactivate-accept').fire('click');
  await tick();
  await v.view.open('personal');
  v.el('write-personal').fire('click');
  assert.equal(v.state.context.familyId,'');
  assert.equal(v.state.context.familyMembers,'');

  v.state.active = 'test.origin';
  v.view.close();
  await v.view.open('personal');
  v.el('write-profile').fire('click');
  assert.equal(v.state.context.familyId,'test.origin');
  assert.equal(v.state.context.familyContext,'A family test.origin');
});

test('filters and pages a 100-pack register locally and keeps drafts across a failed refresh', async () => {
  const familyIds = Array.from({length: 100}, (_, index) => 'test.family-' + String(index).padStart(3, '0'));
  const v = setup({familyIds, familyNames:familyIds.map(id=>id.split('.')[1])});
  await v.view.open('families');
  assert.equal(v.state.calls.filter(call=>call==='summary').length,9);
  assert.equal(v.el('family-results').textContent,'100 of 100 families · A–Z');
  const before = v.state.calls.length;
  v.el('family-next').fire('click');
  v.el('family-search').value = 'mare';
  v.el('family-search').fire('input');
  assert.equal(v.el('families').children.length,0);
  v.el('family-search').value = 'family-000';
  v.el('family-search').fire('input');
  assert.equal(v.el('families').children.length,1);
  assert.equal(v.state.calls.length,before);
  v.el('families').children[0].fire('click');
  await tick();
  v.el('family-history').value='Keep this draft';
  v.el('family-history').fire('input');
  v.el('family-back').fire('click');
  v.state.pageFailure=true;
  v.el('family-retry').fire('click');
  await tick();
  assert.match(v.el('family-catalog-problem').textContent,/could not finish/);
  assert.equal(v.dirty,true);
  v.state.pageFailure=false;
  v.el('family-retry').fire('click');
  await tick();
  v.el('families').children[0].fire('click');
  await tick();
  assert.equal(v.el('family-history').value,'Keep this draft');
});

test('opening another chapter during index loading waits for the current transport', async () => {
  let finishPage;
  const v=setup({holdPage:new Promise(resolve=>{finishPage=resolve;})});
  const first=v.view.open('families');
  await tick();
  const next=v.view.open('personal');
  await tick();
  assert.equal(v.state.calls.filter(call=>call==='O').length,1);
  finishPage();
  await Promise.all([first,next]);
  assert.equal(v.el('personal-editor').hidden,false);
});

test('register keeps a verified prefix, resumes the missing page, and drops it on save load', async () => {
  const familyIds = Array.from({length: 25}, (_, index) => 'test.household-' + index);
  const v = setup({familyIds, failAt: 12});
  await v.view.open('families');
  assert.match(v.el('family-catalog-problem').textContent, /12 loaded of 25/);
  assert.deepEqual(v.state.cursors, [0, 12]);
  v.state.failAt = undefined;
  v.el('family-retry').fire('click');
  await tick();
  assert.deepEqual(v.state.cursors, [0, 12, 12, 24]);
  assert.equal(v.el('family-results').textContent, '25 of 25 families · A–Z');
  v.view.close(); await v.view.open('families');
  assert.deepEqual(v.state.cursors, [0, 12, 12, 24]);
  v.view.close(); v.view.invalidateCatalog(); await v.view.open('families');
  assert.deepEqual(v.state.cursors, [0, 12, 12, 24, 0, 12, 24]);
});

test('folder indexing errors leave the personal editor and rights recovery usable', async () => {
  const v=setup({folderUnavailable:true,active:'test.orphan',recorded:'test.orphan'});
  await v.view.open('families');
  assert.match(v.el('family-catalog-problem').textContent,/could not index/);
  assert.equal(v.el('household-recovery').hidden,false);
  assert.equal(v.el('missing-family').hidden,false);
  v.el('household-recover').fire('click');
  await tick();
  assert.deepEqual(v.state.rightsRequests,['release|0|test.orphan']);
  await v.view.open('personal');
  assert.equal(v.el('personal-editor').hidden,false);
});
