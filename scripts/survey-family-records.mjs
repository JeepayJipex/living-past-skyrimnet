import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

const masters = ['Skyrim.esm', 'Update.esm', 'Dawnguard.esm', 'HearthFires.esm', 'Dragonborn.esm'];
const tags = new Set(['RELA', 'NPC_', 'ACHR', 'CELL', 'LCTN', 'FACT', 'ASTP', 'REFR', 'KEYM']);
const records = new Map();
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

function readPlugin(directory, plugin) {
  const data = readFileSync(join(directory, plugin));
  const header = subrecords(data.subarray(24, 24 + data.readUInt32LE(4)));
  const owners = [...(header.get('MAST') ?? []).map(bytes => bytes.toString('utf8', 0, bytes.length - 1)), plugin];
  function formId(raw) {
    if (!raw) return '';
    const owner = owners[raw >>> 24];
    if (!owner) throw new Error(plugin + ' has an unexpected form index ' + raw.toString(16));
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
        const context = [1, 6, 8, 9, 10].includes(type)
          ? [...parents, [type, formId(data.readUInt32LE(offset + 8))]] : parents;
        visit(offset + 24, next, context);
      } else if (tags.has(tag)) {
        const key = formId(data.readUInt32LE(offset + 12));
        const flags = data.readUInt32LE(offset + 8);
        let body = data.subarray(offset + 24, next);
        if (flags & 0x40000) body = inflateSync(body.subarray(4));
        const fields = subrecords(body);
        const get = name => fields.get(name)?.[0];
        const form = name => get(name)?.length >= 4 ? formId(get(name).readUInt32LE(0)) : '';
        const editor = get('EDID')?.toString('utf8').replace(/\0$/, '') ?? '';
        const full = get('FULL');
        const record = { tag, key, plugin, editor, name: full?.length === 4 && (data.readUInt32LE(8) & 0x80) ? full.readUInt32LE(0) : full?.toString('utf8').replace(/\0$/, ''), flags, parents };
        if (tag === 'ACHR' || tag === 'REFR') {
          record.base = form('NAME');
          record.owner = form('XOWN');
          record.location = form('XLCN');
          record.lock = get('XLOC')?.length >= 8 ? formId(get('XLOC').readUInt32LE(4)) : '';
        } else if (tag === 'RELA') {
          const values = get('DATA');
          if (values?.length >= 13) {
            record.left = formId(values.readUInt32LE(0));
            record.right = formId(values.readUInt32LE(4));
            record.rank = values.readInt32LE(8);
            record.association = values.length >= 16 ? formId(values.readUInt32LE(12)) : '';
          }
        } else if (tag === 'NPC_') {
          record.factions = (fields.get('SNAM') ?? []).filter(bytes => bytes.length >= 5).map(bytes => [formId(bytes.readUInt32LE(0)), bytes.readInt8(4)]);
        } else if (tag === 'CELL') {
          record.owner = form('XOWN');
          record.location = form('XLCN');
        } else if (tag === 'LCTN') {
          record.parent = form('PNAM');
        } else if (tag === 'FACT') {
          record.factionFlags = get('DATA')?.length >= 4 ? get('DATA').readUInt32LE(0) : null;
          record.ranks = (fields.get('RNAM') ?? []).map(bytes => bytes.readInt32LE(0));
        }
        records.set(key, record);
      }
      offset = next;
    }
  }
  visit(0, data.length, []);
}

const directory = process.argv[2];
const requested = new RegExp(process.argv[3] ?? 'a^', 'i');
if (!directory) throw new Error('Usage: node scripts/survey-family-records.mjs <official master directory>');
for (const plugin of masters) readPlugin(directory, plugin);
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
const output = {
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
console.log(JSON.stringify(output));
