import { readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isCrestMotif, isCrestAccent } from '../ui/heraldry.ts';

const byteLength = value => Buffer.byteLength(value, 'utf8');
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value, limit) => typeof value === 'string' && value.trim().length > 0 && byteLength(value) <= limit && !/[\x00-\x1f\x7f]/.test(value);
const identity = value => object(value) && text(value.plugin, 128) && /^[^\\/:*?"<>|]+\.(?:esm|esp|esl)$/i.test(value.plugin) && Number.isInteger(value.formId) && value.formId > 0 && value.formId <= 0xffffff;

export function validatePack(pack) {
  const errors = [];
  if (!object(pack)) return ['Pack must be an object'];
  if (pack.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (!text(pack.id, 96) || !/^[a-z0-9][a-z0-9_-]*\.[a-z0-9][a-z0-9._-]*$/.test(pack.id)) errors.push('id must be a lowercase author-qualified identifier');
  for (const [field, max] of [['name', 96], ['description', 1024], ['location', 128]]) {
    if (!text(pack[field], max)) errors.push(`${field} must be nonempty text of at most ${max} UTF-8 bytes`);
  }
  if (pack.visual !== undefined) {
    if (!object(pack.visual)) errors.push('visual must be an object');
    else {
      if (pack.visual.emblem !== undefined && (typeof pack.visual.emblem !== 'string' || !isCrestMotif(pack.visual.emblem))) errors.push('Unknown visual.emblem');
      if (pack.visual.accent !== undefined && (typeof pack.visual.accent !== 'string' || !isCrestAccent(pack.visual.accent))) errors.push('Unknown visual.accent');
    }
  }
  if (pack.catalog !== undefined) {
    if (!object(pack.catalog)) errors.push('catalog must be an object');
    else {
      for (const [field, max] of [['region', 32], ['category', 24], ['keywords', 128]]) {
        if (pack.catalog[field] !== undefined && !text(pack.catalog[field], max)) errors.push('catalog.' + field + ' exceeds its UTF-8 limit or is invalid');
      }
      if (pack.catalog.provenance !== undefined && !['official', 'community'].includes(pack.catalog.provenance)) errors.push('Invalid catalog.provenance');
      if (pack.catalog.provenance === 'official' && !pack.id?.startsWith?.('jeepayjipex.')) errors.push('Official provenance is reserved for the bundled namespace');
    }
  }
  if (!Array.isArray(pack.requiredPlugins) || pack.requiredPlugins.length > 8 || pack.requiredPlugins.some(plugin => !text(plugin, 128) || !/^[^\\/:*?"<>|]+\.(?:esm|esp|esl)$/i.test(plugin))) errors.push('requiredPlugins must contain at most eight plugin filenames');
  if (!Array.isArray(pack.members) || pack.members.length < 1 || pack.members.length > 16) errors.push('members must contain one to sixteen entries');
  else for (const [index, member] of pack.members.entries()) {
    if (!object(member) || !text(member.name, 96) || !identity(member.base) || !identity(member.reference)) errors.push(`members[${index}] requires a name and qualified base and reference forms`);
  }
  if (!object(pack.home) || !text(pack.home.name, 128)) errors.push('home requires a name');
  else if ((pack.home.key !== undefined || pack.home.door !== undefined) && (!identity(pack.home.key) || !identity(pack.home.door))) errors.push('home key and door must both be qualified forms');
  if (object(pack.home) && Object.hasOwn(pack.home, 'rights')) {
    const rights = pack.home.rights;
    if (!object(rights) || Object.keys(rights).some(field => !['faction', 'cell', 'witness', 'rank'].includes(field)) ||
        !identity(rights.faction) || !identity(rights.cell) || ('witness' in rights && !identity(rights.witness)) || rights.rank !== 0) {
      errors.push('home.rights requires qualified faction and cell forms, an optional qualified witness, and rank 0');
    }
  }
  return errors;
}

export async function validateDirectory(directory) {
  const files = (await readdir(directory)).filter(name => name.toLowerCase().endsWith('.json')).sort();
  const results = [];
  for (const file of files) {
    const result = {file, errors: []};
    try {
      const content = await readFile(join(directory, file));
      if (content.length > 16384) throw new Error('File exceeds 16384 bytes');
      const decoded = new TextDecoder('utf-8', {fatal: true}).decode(content);
      result.pack = JSON.parse(decoded);
      result.errors.push(...validatePack(result.pack));
    } catch (error) { result.errors.push(error.message); }
    results.push(result);
  }
  const counts = new Map();
  for (const result of results) if (!result.errors.length) counts.set(result.pack.id, (counts.get(result.pack.id) ?? 0) + 1);
  for (const result of results) if (!result.errors.length && counts.get(result.pack.id) > 1) result.errors.push(`Duplicate family id ${result.pack.id}`);
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const directory = process.argv[2];
  if (!directory) { console.error(`Usage: node ${basename(process.argv[1])} <family directory>`); process.exitCode = 1; }
  else {
    const results = await validateDirectory(directory);
    for (const result of results) console.log(`${result.file}: ${result.errors.length ? result.errors.join('; ') : 'valid'}`);
    if (results.some(result => result.errors.length)) process.exitCode = 1;
  }
}
