import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { visit } from 'jsonc-parser';

const schema = JSON.parse(await readFile(
  new URL('../docs/portable-chronicle/chronicle-v1.schema.json', import.meta.url), 'utf8',
));
const validateSchema = new Ajv2020({ strictRequired: false }).compile(schema);
const decoder = new TextDecoder('utf-8', { fatal: true });
const maxDocumentBytes = 4 * 1024 * 1024;
const singleLineControls = /[\u0000-\u001f\u007f-\u009f]|\p{Cs}/u;
const multilineControls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]|\p{Cs}/u;

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function decodeDocument(input) {
  check(input.byteLength <= maxDocumentBytes, 'The document exceeds 4 MiB.');
  const source = decoder.decode(input);
  const stack = [];
  let problem;
  visit(source, {
    onObjectBegin() { stack.push(new Set()); },
    onObjectEnd() { stack.pop(); },
    onObjectProperty(key, offset) {
      const current = stack.at(-1);
      if (current.has(key)) problem ??= 'Duplicate object member at character ' + offset + '.';
      current.add(key);
    },
    onError(code, offset) {
      problem ??= 'Invalid JSON at character ' + offset + ' (error ' + code + ').';
    },
  }, { disallowComments: true });
  check(!problem, problem);
  return JSON.parse(source);
}

function checkText(value, path, limit, multiline = false, required = false) {
  const size = Buffer.byteLength(value, 'utf8');
  check(size <= limit, path + ' exceeds ' + limit + ' UTF-8 bytes.');
  check(!(multiline ? multilineControls : singleLineControls).test(value),
    path + ' contains unsupported characters.');
  check(!required || value.trim() !== '', path + ' requires text.');
  return size;
}

function checkActor(plugin, localId, path) {
  checkText(plugin, path + '.plugin', 160, false, true);
  const maximum = /\.esl$/i.test(plugin) ? 4095 : 16777215;
  check(localId <= maximum, path + ' exceeds the local FormID range.');
  return localId + ':' + plugin.toLowerCase();
}

export function validateChronicle(input) {
  const doc = decodeDocument(input);
  if (!validateSchema(doc)) {
    const error = validateSchema.errors[0];
    throw new Error((error.instancePath || '/') + ' ' + error.message + '.');
  }

  if (doc.name !== undefined) checkText(doc.name, 'name', 96);
  checkText(doc.character.history, 'character.history', 2048, true);
  checkText(doc.character.profile, 'character.profile', 2048, true);
  if (doc.family) {
    checkText(doc.family.role, 'family.role', 96, true);
    checkText(doc.family.history, 'family.history', 2048, true);
    checkText(doc.family.sharedPersonal, 'family.sharedPersonal', 2048, true);
  }

  const actors = new Set();
  for (const [index, bond] of doc.bonds.entries()) {
    const path = 'bonds[' + index + ']';
    const actor = checkActor(bond.actor.plugin, bond.actor.localFormId, path + '.actor');
    check(!actors.has(actor), path + ' repeats an actor.');
    actors.add(actor);
    if (bond.name !== undefined) checkText(bond.name, path + '.name', 160);
    if (bond.nature !== undefined) checkText(bond.nature, path + '.nature', 96, true, true);
    checkText(bond.history, path + '.history', 2048, true);
  }

  let sharedBytes = 0;
  for (const [index, event] of doc.legacy.entries()) {
    const path = 'legacy[' + index + ']';
    checkText(event.title, path + '.title', 96, false, true);
    checkText(event.truth, path + '.truth', 2048, true);
    for (const [accountIndex, account] of event.accounts.entries()) {
      const accountPath = path + '.accounts[' + accountIndex + ']';
      sharedBytes += checkText(account.text, accountPath + '.text', 320, false, true);
      const identities = new Set();
      for (const audience of account.audienceIds) {
        let identity = audience;
        if (audience.startsWith('@')) {
          const colon = audience.indexOf(':');
          identity = checkActor(audience.slice(colon + 1), Number(audience.slice(1, colon)), accountPath + '.audienceIds');
        }
        check(!identities.has(identity), accountPath + ' repeats an audience.');
        identities.add(identity);
      }
    }
  }
  check(sharedBytes <= 3840, 'Legacy shared accounts exceed 3,840 UTF-8 bytes.');
  return doc;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    check(process.argv.length === 3, 'Usage: node scripts/validate-chronicle.mjs FILE.json');
    const file = await readFile(process.argv[2]);
    validateChronicle(file);
    console.log('Valid Portable Chronicle v1. Pack and actor availability are checked in the target game.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
