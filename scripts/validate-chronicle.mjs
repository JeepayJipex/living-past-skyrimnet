import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createChronicleValidator } from '../ui/portable-format.mjs';

const schema = JSON.parse(await readFile(
  new URL('../docs/portable-chronicle/chronicle-v1.schema.json', import.meta.url), 'utf8',
));
const validateText = createChronicleValidator(schema);
const decoder = new TextDecoder('utf-8', { fatal: true });

function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function validateChronicle(bytes) {
  check(bytes.byteLength <= 4 * 1024 * 1024, 'The document exceeds 4 MiB.');
  return validateText(decoder.decode(bytes));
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
