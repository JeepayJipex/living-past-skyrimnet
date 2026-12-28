import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { inflateSync } from 'node:zlib';

const masters = ['Skyrim.esm', 'Update.esm', 'Dawnguard.esm', 'HearthFires.esm', 'Dragonborn.esm'];
const tags = new Set(['RELA', 'NPC_', 'ACHR', 'CELL', 'LCTN', 'FACT', 'ASTP', 'REFR', 'KEYM']);
const records = new Map();
const housing = process.argv[3] === '--housing';
const conditions = new Map();
const topics = new Map();
const unresolved = new Set();
const pluginNames = new Map(masters.map(plugin => [plugin.toLowerCase(), plugin]));
if (housing) for (const tag of ['DOOR', 'CONT', 'FURN', 'MISC', 'ALCH', 'INGR', 'BOOK', 'ARMO', 'FLST', 'QUST', 'INFO', 'PACK', 'DIAL', 'PERK']) tags.add(tag);
const id = value => value.toString(16).padStart(6, '0');

function subrecords(buffer) {
  const values = new Map();
  let large;
  for (let offset = 0; offset + 6 <= buffer.length;) {
    const tag = buffer.toString('ascii', offset, offset + 4);
    const size = large ?? buffer.readUInt16LE(offset + 4);
    const start = offset + 6;
    if (start + size > buffer.length) throw new Error('Invalid subrecord bounds');
    if (tag === 'XXXX') large = buffer.readUInt32LE(start);
    else {
      (values.get(tag) ?? values.set(tag, []).get(tag)).push(buffer.subarray(start, start + size));
      large = undefined;
    }
    offset = start + size;
  }
  return values;
}

function readPlugin(path) {
  const plugin = basename(path);
  const data = readFileSync(path);
  const header = subrecords(data.subarray(24, 24 + data.readUInt32LE(4)));
  const owners = [...(header.get('MAST') ?? []).map(bytes => bytes.toString('utf8', 0, bytes.length - 1)), plugin]
    .map(name => pluginNames.get(name.toLowerCase()) ?? name);
  function formId(raw, optional = false) {
    if (!raw) return '';
    const owner = owners[raw >>> 24];
    if (!owner) {
      if (!optional) throw new Error(plugin + ' has an unexpected form index ' + raw.toString(16));
      unresolved.add(plugin + ':' + raw.toString(16));
      return '';
    }
    return owner + ':' + id(raw & 0xffffff);
  }
  function visit(start, end, parents) {
    for (let offset = start; offset < end;) {
      const tag = data.toString('ascii', offset, offset + 4);
      const size = data.readUInt32LE(offset + 4);
      const next = offset + (tag === 'GRUP' ? size : size + 24);
      if (next <= offset || next > end) throw new Error('Invalid record bounds in ' + plugin);
      if (tag === 'GRUP') {
        const type = data.readInt32LE(offset + 12);
        const context = [1, 6, 8, 9, 10].includes(type) || (housing && type === 7)
          ? [...parents, [type, formId(data.readUInt32LE(offset + 8), housing)]] : parents;
        visit(offset + 24, next, context);
      } else if (tags.has(tag)) {
        const key = formId(data.readUInt32LE(offset + 12), housing);
        if (!key) {
          offset = next;
          continue;
        }
        const flags = data.readUInt32LE(offset + 8);
        let body = data.subarray(offset + 24, next);
        if (flags & 0x40000) body = inflateSync(body.subarray(4));
        const fields = subrecords(body);
        const get = name => fields.get(name)?.[0];
        const form = name => get(name)?.length >= 4 ? formId(get(name).readUInt32LE(0), housing) : '';
        const editor = get('EDID')?.toString('utf8').replace(/\0$/, '') ?? '';
        const full = get('FULL');
        const record = { tag, key, plugin, editor, name: full?.length === 4 && (data.readUInt32LE(8) & 0x80) ? full.readUInt32LE(0) : full?.toString('utf8').replace(/\0$/, ''), flags, parents };
        if (housing && ['QUST', 'INFO', 'PACK', 'DIAL', 'PERK'].includes(tag)) {
          if (tag === 'DIAL') topics.set(key, { editor, quest: form('QNAM') });
          const uses = (fields.get('CTDA') ?? []).filter(bytes => bytes.length >= 20).flatMap(bytes => {
            const fn = bytes.readUInt16LE(8);
            const runOn = bytes.length >= 24 ? bytes.readUInt32LE(20) : null;
            return [12, 16].map(offset => bytes.readUInt32LE(offset))
              .filter(raw => raw && raw >>> 24 < owners.length).map(raw => [formId(raw), fn, runOn]);
          });
          if (uses.length || tag === 'QUST' || conditions.has(key)) conditions.set(key, { tag, key, plugin, editor, flags, uses, topic: parents.findLast(([type]) => type === 7)?.[1] });
          offset = next;
          continue;
        }
        if (tag === 'ACHR' || tag === 'REFR') {
          record.base = form('NAME');
          record.owner = form('XOWN');
          record.location = form('XLCN');
          record.lock = get('XLOC')?.length >= 8 ? formId(get('XLOC').readUInt32LE(4), housing) : '';
          if (housing) {
            record.destination = form('XTEL');
            record.ownerRank = get('XRNK')?.readInt32LE(0) ?? null;
            record.enableParent = form('XESP');
          }
        } else if (tag === 'RELA') {
          const values = get('DATA');
          if (values?.length >= 13) {
            record.left = formId(values.readUInt32LE(0), housing);
            record.right = formId(values.readUInt32LE(4), housing);
            record.rank = values.readInt32LE(8);
            record.association = values.length >= 16 ? formId(values.readUInt32LE(12), housing) : '';
          }
        } else if (tag === 'NPC_') {
          record.factions = (fields.get('SNAM') ?? []).filter(bytes => bytes.length >= 5).map(bytes => [formId(bytes.readUInt32LE(0), housing), bytes.readInt8(4)]);
        } else if (tag === 'CELL') {
          record.owner = form('XOWN');
          record.location = form('XLCN');
          if (housing) {
            record.interior = Boolean(get('DATA')?.[0] & 1);
            record.ownerRank = get('XRNK')?.readInt32LE(0) ?? null;
          }
        } else if (tag === 'LCTN') {
          record.parent = form('PNAM');
        } else if (tag === 'FACT') {
          record.factionFlags = get('DATA')?.length >= 4 ? get('DATA').readUInt32LE(0) : null;
          record.ranks = (fields.get('RNAM') ?? []).map(bytes => bytes.readInt32LE(0));
          if (housing) record.special = ['XNAM', 'VEND', 'VENC', 'PLVD', 'JAIL', 'CRGR', 'CRVE', 'CRVO', 'CRPT'].filter(name => fields.has(name));
          if (housing) record.relations = (fields.get('XNAM') ?? []).filter(bytes => bytes.length >= 12)
            .map(bytes => ({ target: formId(bytes.readUInt32LE(0), true), modifier: bytes.readInt32LE(4), reaction: bytes.readUInt32LE(8) }));
        } else if (tag === 'FLST') {
          record.items = (fields.get('LNAM') ?? []).map(bytes => formId(bytes.readUInt32LE(0), true));
        }
        records.set(key, record);
      }
      offset = next;
    }
  }
  visit(0, data.length, []);
}

const directory = process.argv[2];
const requested = new RegExp(housing ? 'a^' : process.argv[3] ?? 'a^', 'i');
if (!directory) throw new Error('Usage: node scripts/survey-family-records.mjs <official master directory> [selector | --housing [ordered plugin paths file]]');
const extra = housing && process.argv[4] ? readFileSync(process.argv[4], 'utf8').split(/\r?\n/).filter(Boolean) : [];
for (const path of extra) pluginNames.set(basename(path).toLowerCase(), basename(path));
for (const plugin of masters) readPlugin(join(directory, plugin));
for (const path of extra) readPlugin(path);
const placements = new Map();
for (const actor of records.values()) {
  if (actor.tag !== 'ACHR' || actor.flags & 0x20) continue;
  (placements.get(actor.base) ?? placements.set(actor.base, []).get(actor.base)).push(actor);
}

const relations = [...records.values()].filter(record => record.tag === 'RELA' && !(record.flags & 0x20));
const ownedCells = new Map();
const witnesses = new Map();
for (const record of records.values()) {
  if (!record.owner || record.flags & 0x20) continue;
  if (record.tag === 'CELL') {
    (ownedCells.get(record.owner) ?? ownedCells.set(record.owner, []).get(record.owner)).push(record);
  } else if (record.tag === 'REFR') {
    const cellKey = record.parents.findLast(([type]) => type === 6 || type === 8 || type === 9)?.[1];
    const pair = record.owner + '|' + cellKey;
    (witnesses.get(pair) ?? witnesses.set(pair, []).get(pair)).push(record);
  }
}
function familySurvey() {
  return {
    masters,
    requested: [...records.values()].filter(record => requested.test(record.editor) || requested.test(record.key)).map(record => ({ ...record, placements: placements.get(record.key) })),
    locations: [...records.values()].filter(record => record.tag === 'LCTN' && !(record.flags & 0x20)),
    counts: Object.fromEntries([...tags].map(tag => [tag, [...records.values()].filter(record => record.tag === tag).length])),
    relations: relations.map(relation => ({ ...relation, associationName: records.get(relation.association)?.editor, endpoints: [relation.left, relation.right].map(key => {
      const base = records.get(key);
      return base && { ...base, placements: (placements.get(key) ?? []).map(actor => ({
        ...actor,
        cell: records.get(actor.parents.findLast(([type]) => type === 6 || type === 8 || type === 9)?.[1])?.editor
      })) };
    }) })),
    ownership: [...records.values()].filter(record => record.tag === 'FACT' && record.factionFlags & 0x8000).map(faction => ({
      ...faction,
      cells: (ownedCells.get(faction.key) ?? []).map(cell => ({
        ...cell,
        witnesses: witnesses.get(faction.key + '|' + cell.key) ?? []
      }))
    }))
  };
}
if (housing) {
  const live = [...records.values()].filter(record => !(record.flags & 0x20));
  const actors = live.filter(record => record.tag === 'NPC_');
  const refs = live.filter(record => record.tag === 'REFR');
  const cellKey = ref => ref.parents.findLast(([type]) => [6, 8, 9, 10].includes(type))?.[1];
  const doors = refs.filter(ref => records.get(ref.base)?.tag === 'DOOR').map(ref => {
    const target = records.get(ref.destination);
    const lock = records.get(ref.lock);
    return { ...ref, baseEditor: records.get(ref.base).editor, cell: cellKey(ref), targetCell: target && cellKey(target), keyRecord: lock?.tag === 'KEYM' ? lock : undefined };
  });
  const usesByFaction = new Map();
  const listsByFaction = new Map();
  const scopes = new Map();
  const outsideInterior = new Map();
  for (const list of live.filter(record => record.tag === 'FLST')) {
    for (const key of list.items) {
      if (records.get(key)?.tag !== 'FACT') continue;
      (listsByFaction.get(key) ?? listsByFaction.set(key, []).get(key)).push({ key: list.key, editor: list.editor, plugin: list.plugin });
    }
  }
  for (const ref of refs) {
    if (records.get(ref.owner)?.tag !== 'FACT') continue;
    const cell = cellKey(ref);
    const counts = scopes.get(ref.owner) ?? scopes.set(ref.owner, new Map()).get(ref.owner);
    counts.set(cell, (counts.get(cell) ?? 0) + 1);
    const parent = records.get(cell);
    if (parent?.interior && parent.owner !== ref.owner) {
      (outsideInterior.get(ref.owner) ?? outsideInterior.set(ref.owner, []).get(ref.owner)).push({
        key: ref.key, plugin: ref.plugin, editor: ref.editor, base: ref.base, baseEditor: records.get(ref.base)?.editor,
        cell: parent.key, cellEditor: parent.editor, flags: ref.flags, enableParent: ref.enableParent,
      });
    }
  }
  for (const condition of conditions.values()) {
    if (condition.flags & 0x20) continue;
    for (const [key, fn, runOn] of condition.uses) {
      if (records.get(key)?.tag !== 'FACT') continue;
      const topic = topics.get(condition.topic);
      (usesByFaction.get(key) ?? usesByFaction.set(key, []).get(key)).push({
        key: condition.key, plugin: condition.plugin, tag: condition.tag, editor: condition.editor, fn, runOn,
        topic: condition.topic, quest: topic?.quest, questEditor: conditions.get(topic?.quest)?.editor,
      });
    }
  }
  const ownerFactions = live.filter(record => record.tag === 'FACT' && record.factionFlags & 0x8000);
  console.log(JSON.stringify({
    plugins: [...masters, ...extra.map(path => basename(path))],
    unresolved: [...unresolved],
    cells: live.filter(record => record.tag === 'CELL' && record.interior),
    doors: doors.filter(door => door.lock || records.get(door.cell)?.interior || records.get(door.targetCell)?.interior),
    otherLocks: refs.filter(ref => records.get(ref.base)?.tag !== 'DOOR' && records.get(ref.lock)?.tag === 'KEYM').map(ref => ({
      ...ref, baseEditor: records.get(ref.base)?.editor, cell: cellKey(ref),
    })),
    ownership: ownerFactions.map(faction => ({
      ...faction,
      cells: (ownedCells.get(faction.key) ?? []).map(cell => ({
        ...cell,
        witnesses: (witnesses.get(faction.key + '|' + cell.key) ?? []).map(ref => ({ ...ref, baseEditor: records.get(ref.base)?.editor })),
      })),
      actors: actors.flatMap(actor => actor.factions.filter(([key]) => key === faction.key).map(([, rank]) => [actor.key, actor.editor, rank, actor.plugin])),
      conditions: usesByFaction.get(faction.key) ?? [],
      lists: listsByFaction.get(faction.key) ?? [],
      explicitOwnership: [...(scopes.get(faction.key) ?? [])],
      outsideInterior: outsideInterior.get(faction.key) ?? [],
    })),
  }));
} else {
  console.log(JSON.stringify(familySurvey()));
}
