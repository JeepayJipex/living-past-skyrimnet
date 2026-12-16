import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const rights = readFileSync(new URL('../Source/Scripts/LP_HouseholdRights.psc', import.meta.url), 'utf8');
const packs = readFileSync(new URL('../Source/Scripts/LP_FamilyPacks.psc', import.meta.url), 'utf8');
const blackBriar = JSON.parse(readFileSync(new URL('../families/black-briar.json', import.meta.url), 'utf8'));
const lylvieve = JSON.parse(readFileSync(new URL('../families/lylvieve.json', import.meta.url), 'utf8'));
const family = blackBriar.id;

function expression(line) {
  return line.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null')
    .replace(/\.Length\b/g, '.length')
    .replace(/new (?:Int|Faction)\[(\d+)\]/g, 'Array($1).fill(null)')
    .replace(/(\w+) as (Int|Float)/g, 'Number($1)')
    .replace(/([\w.]+\(.*\)) as (Faction|Cell|Key|ObjectReference)$/, (_, value, type) => 'asForm("' + type + '", ' + value + ')')
    .replace(/([\w.]+\(\)) as Door/g, 'asForm("Door", $1)');
}

// Execute the actual ledger and access branches with mocked Papyrus natives.
// The adapter is limited to the syntax in these selected functions.
function papyrus(source, names) {
  const functions = [];
  for (const name of names) {
    const pattern = new RegExp('^\\w+(?:\\[\\])? Function ' + name + '\\(([^\\r\\n]*)\\) Global\\r?\\n([\\s\\S]*?)^EndFunction', 'm');
    const match = source.match(pattern);
    assert.ok(match, name);
    const params = match[1].replace(/\b(?:Int|Bool|String|Actor|Faction|Key|ObjectReference)(?:\[\])? /g, '');
    const lines = match[2].split(/\r?\n/).map(line => expression(line.split(';')[0].trim())).filter(Boolean).map(line => {
      if (/^(If|While|ElseIf) /.test(line)) {
        const [word] = line.split(' ');
        const type = {If: 'if', While: 'while', ElseIf: '} else if'}[word];
        return type + ' (' + line.slice(word.length + 1) + ') {';
      }
      if (line === 'Else') return '} else {';
      if (line === 'EndIf' || line === 'EndWhile') return '}';
      return line.replace(/^Return\b/, 'return').replace(/^(?:String|Int|Bool|Faction|Cell|Key|ObjectReference)(?:\[\])? /, 'let ') + ';';
    });
    functions.push('function ' + name + '(' + expression(params) + ') {\n' + lines.join('\n') + '\n}');
  }
  return functions.join('\n');
}

function fixture(pack = blackBriar) {
  const forms = new Map();
  const storage = new Map();
  const ranks = new Map();
  const writes = [];
  const memory = {
    active: pack.id,
    permitStore: () => true,
    permitRank: () => true,
  };
  const path = (file, key) => key.split('.').filter(Boolean).reduce((value, part) => value?.[part], file);
  const nativeGet = (_, key, fallback = null) => storage.has(key) ? storage.get(key) : fallback;
  const nativeSet = (_, key, value) => { if (memory.permitStore(key, value)) storage.set(key, value); };
  const nativeUnset = (_, key) => storage.delete(key);
  const actor = {
    GetFactionRank: faction => ranks.get(faction) ?? -2,
    SetFactionRank(faction, rank) {
      writes.push([faction, rank]);
      if (memory.permitRank(faction, rank)) ranks.set(faction, rank);
    },
    RemoveFromFaction(faction) { this.SetFactionRank(faction, -2); },
  };

  const natives = {
    LP_FamilyState: {Read: () => memory.active},
    StorageUtil: {
      GetIntValue: nativeGet, GetFormValue: nativeGet, GetStringValue: nativeGet,
      SetIntValue: nativeSet, SetFormValue: nativeSet, SetStringValue: nativeSet,
      UnsetIntValue: nativeUnset, UnsetFormValue: nativeUnset, UnsetStringValue: nativeUnset,
    },
    JsonUtil: {
      GetPathStringValue: (file, key, fallback) => typeof path(file, key) === 'string' ? path(file, key) : fallback,
      IsPathString: (file, key) => typeof path(file, key) === 'string',
      IsPathNumber: (file, key) => typeof path(file, key) === 'number',
      IsPathObject: (file, key) => !!path(file, key) && typeof path(file, key) === 'object',
      GetPathIntValue: (file, key, fallback) => path(file, key) ?? fallback,
      GetPathFloatValue: (file, key, fallback) => path(file, key) ?? fallback,
      PathMembers: (file, key) => Object.keys(path(file, key)),
    },
    Game: {GetFormFromFile: (value, plugin) => forms.get(plugin + ':' + value)},
    Resolve: (file, key) => { const form = path(file, key); return forms.get(form?.plugin + ':' + form?.formId); },
    asForm: (type, form) => form?.type === type ? form : null,
  };

  const rightsNames = ['LedgerKey', 'RecordedFamily', 'PropertyRecords', 'ApprovedHousehold', 'AdditionalProperty', 'PropertyPlugin',
    'MatchesPack', 'OwnsInterior', 'VerifiedProperty', 'VerifiedFactions', 'Status', 'StageClaim', 'SetStage', 'Claim',
    'ClearRecord', 'ReleaseProperty', 'Release'];
  const keyNames = ['MatchesIdentity', 'DoorMatchesKey', 'IsEnabledDoor', 'ReferenceMatchesKey', 'AvailableKey', 'MatchesOfficialKey',
    'KeyPlugin', 'KeyIdentity', 'OfficialKey', 'AdditionalOfficialKey', 'AvailableAdditionalKey', 'DoorPairMatchesKey'];

  const scripts = runInNewContext(papyrus(rights, rightsNames) + '\n' + papyrus(packs, keyNames) + '\n' +
    'globalThis.LP_FamilyPacks = {MatchesIdentity}; ({' + [...rightsNames, ...keyNames].join(',') + '})', natives);
  const properties = [scripts.ApprovedHousehold(pack.id), scripts.AdditionalProperty(pack.id)].filter(Boolean);
  const owners = properties.map(records => {
    const plugin = scripts.PropertyPlugin(records);
    const owner = {type: 'Faction', flags: records[4] ? 0xC000 : 0x8000, IsFactionFlagSet(flag) { return !!(this.flags & flag); }};
    const cell = {type: 'Cell', IsInterior: () => true, GetFactionOwner: () => owner};
    forms.set(plugin + ':' + records[0], owner);
    for (const cellId of [records[1], records[3]].filter(Boolean)) forms.set(plugin + ':' + cellId, cell);
    return owner;
  });
  const putForm = (form, value) => forms.set(form.plugin + ':' + form.formId, value);
  return {scripts, actor, memory, storage, ranks, writes, owners, putForm, forms, pack};
}

test('official keys remain available after replacement, while an unapproved or wrong-type key fails closed', () => {
  const f = fixture(lylvieve);
  const {scripts, pack, putForm} = f;
  const key = {type: 'Key'};
  putForm(pack.home.key, key);
  assert.equal(scripts.AvailableKey(pack), key);
  assert.equal(Boolean(scripts.DoorMatchesKey(pack, key)), false);
  const original = {type: 'ObjectReference', IsDeleted: () => false, IsDisabled: () => false,
    GetBaseObject: () => ({type: 'Door'}), GetKey: () => key};
  putForm(pack.home.door, original);
  assert.equal(Boolean(scripts.DoorMatchesKey(pack, key)), false);
  assert.equal(scripts.AvailableKey(pack), key);
  const reviewed = scripts.OfficialKey(pack.id);
  putForm({plugin: 'Skyrim.esm', formId: reviewed[2]}, original);
  assert.equal(Boolean(scripts.DoorMatchesKey(pack, key)), true);

  const changed = structuredClone(pack);
  changed.home.key.formId++;
  putForm(changed.home.key, {type: 'Key'});
  assert.equal(scripts.AvailableKey(changed), null);
  const unapproved = {...pack, id: 'fixture.lylvieve'};
  assert.equal(scripts.AvailableKey(unapproved), null);
  putForm(pack.home.key, {type: 'Faction'});
  assert.equal(scripts.AvailableKey(pack), null);
});

test('a second official key is independently available when its door and the primary key are missing', () => {
  const {scripts, putForm} = fixture();
  const extra = scripts.AdditionalOfficialKey(family);
  const key = {type: 'Key'};
  putForm({plugin: 'Skyrim.esm', formId: extra[0]}, key);
  assert.equal(scripts.AvailableKey(blackBriar), null);
  assert.equal(scripts.AvailableAdditionalKey(blackBriar, extra), key);
  assert.equal(Boolean(scripts.DoorPairMatchesKey(extra, key)), false);
  const modified = structuredClone(blackBriar);
  modified.home.key.formId++;
  assert.equal(scripts.AvailableAdditionalKey(modified, extra), null);
});

test('both properties must have compatible loaded ownership before a new claim', () => {
  const f = fixture();
  const {scripts, owners, actor, forms} = f;
  const second = scripts.AdditionalProperty(family);
  forms.get('Skyrim.esm:' + second[1]).GetFactionOwner = () => owners[0];
  assert.equal(scripts.Claim(actor, blackBriar, family), 'incompatible');
  assert.equal(f.writes.length, 0);
  assert.equal(scripts.RecordedFamily(actor), '');
});

test('a reviewed vendor can claim family rights and a crime flag stops a subsequent claim', () => {
  const pack = JSON.parse(readFileSync(new URL('../families/frostfruit-inn-family.json', import.meta.url), 'utf8'));
  const {scripts, owners, actor, writes} = fixture(pack);
  assert.equal(scripts.Claim(actor, pack, pack.id), 'active');
  assert.equal(scripts.Release(actor, pack.id), 'released');
  owners[0].flags |= 0x40;
  const count = writes.length;
  assert.equal(scripts.Claim(actor, pack, pack.id), 'incompatible');
  assert.equal(writes.length, count);
});

test('legacy single-property ledger remains releasable and expands only on a fresh claim', () => {
  const {scripts, actor, owners, ranks, storage} = fixture();
  const field = scripts.LedgerKey;
  storage.set(field('Family'), family);
  storage.set(field('Faction'), owners[0]);
  storage.set(field('Before'), -2);
  storage.set(field('Applied'), 0);
  storage.set(field('Stage'), 2);
  ranks.set(owners[0], 0);
  assert.equal(scripts.Status(actor, blackBriar, family), 'upgrade');
  assert.equal(scripts.Claim(actor, blackBriar, family), 'upgrade');
  assert.equal(actor.GetFactionRank(owners[1]), -2);
  assert.equal(scripts.Release(actor, family), 'released');
  assert.equal(actor.GetFactionRank(owners[0]), -2);
  assert.equal(scripts.Claim(actor, blackBriar, family), 'active');
  assert.deepEqual(owners.map(actor.GetFactionRank), [0, 0]);
});

test('restores a prior negative rank while preserving a preexisting sufficient rank', () => {
  const {scripts, actor, owners, ranks} = fixture();
  ranks.set(owners[0], -1);
  ranks.set(owners[1], 2);
  assert.equal(scripts.Claim(actor, blackBriar, family), 'active');
  assert.deepEqual(owners.map(actor.GetFactionRank), [0, 2]);
  assert.equal(scripts.Release(actor, family), 'preserved');
  assert.deepEqual(owners.map(actor.GetFactionRank), [-1, 2]);
});

test('partial release retries only the unsettled property and preserves subsequent external ranks', () => {
  const {scripts, memory, actor, owners, ranks} = fixture();
  assert.equal(scripts.Claim(actor, blackBriar, family), 'active');
  memory.permitRank = faction => faction !== owners[1];
  assert.equal(scripts.Release(actor, family), 'partial');
  assert.deepEqual(owners.map(actor.GetFactionRank), [-2, 0]);
  assert.equal(scripts.Status(actor, blackBriar, family), 'partial');
  ranks.set(owners[0], 0);
  memory.permitRank = () => true;
  assert.equal(scripts.Release(actor, family), 'released');
  assert.deepEqual(owners.map(actor.GetFactionRank), [0, -2]);
});

test('an interrupted membership write stays ambiguous and never becomes a confirmed rollback', () => {
  const {scripts, memory, actor, owners} = fixture();
  memory.permitStore = (key, value) => key !== scripts.LedgerKey('Stage', 1) || value !== 2;
  assert.equal(scripts.Claim(actor, blackBriar, family), 'partial');
  assert.deepEqual(owners.map(actor.GetFactionRank), [0, 0]);
  memory.permitStore = () => true;
  assert.equal(scripts.Release(actor, family), 'preserved');
  assert.deepEqual(owners.map(actor.GetFactionRank), [-2, 0]);
});
