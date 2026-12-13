import Ajv2020 from 'ajv/dist/2020.js';
import { visit } from 'jsonc-parser';

const encoder = new TextEncoder();
const maxDocumentBytes = 4 * 1024 * 1024;
const singleLineControls = /[\u0000-\u001f\u007f-\u009f]|\p{Cs}/u;
const multilineControls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]|\p{Cs}/u;

function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function createChronicleValidator(schema) {
  const validateSchema = new Ajv2020({ strictRequired: false }).compile(schema);
  return source => validateDocument(source, validateSchema);
}

function decodeDocument(source) {
  check(source.length <= maxDocumentBytes && encoder.encode(source).length <= maxDocumentBytes,
    'The document exceeds 4 MiB.');
  check(!/\p{Cs}/u.test(source), 'The document contains invalid Unicode.');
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
  const size = encoder.encode(value).length;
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

function validateDocument(source, validateSchema) {
  const doc = decodeDocument(source);
  if (!validateSchema(doc)) {
    const error = validateSchema.errors[0];
    throw new Error((error.instancePath || '/') + ' ' + error.message + '.');
  }

  if (doc.name !== undefined) checkText(doc.name, 'name', 96);
  checkText(doc.character.history, 'character.history', 2048, true);
  checkText(doc.character.profile, 'character.profile', 2048, true);
  if (doc.family) {
    const { role } = doc.family;
    checkText(role, 'family.role', 96, false, role !== '');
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
    if (bond.nature !== undefined) checkText(bond.nature, path + '.nature', 96, false, true);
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
