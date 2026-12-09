import { readFile, writeFile } from 'node:fs/promises';

// Add the callback script to the existing quest without changing its form ID or alias.
const [source, destination] = process.argv.slice(2);
if (!source || !destination) throw new Error('Usage: node attach-writing-quest.mjs <source ESP> <output ESP>');
const file = await readFile(source);
const signature = text => Buffer.from(text, 'ascii');
const group = file.indexOf(signature('GRUP'));
const quest = file.indexOf(signature('QUST'), group + 24);
if (quest < 0 || file.readUInt32LE(quest + 12) !== 0x01000d62) throw new Error('Expected Living Past quest was not found');
const vmad = file.indexOf(signature('VMAD'), quest + 24);
const size = file.readUInt16LE(vmad + 4);
const data = file.subarray(vmad + 6, vmad + 6 + size);
if (data.readUInt16LE(0) !== 5 || data.readUInt16LE(2) !== 2 || data.readUInt16LE(4) !== 0) throw new Error('Unexpected quest VMAD header');
const name = Buffer.from('LP_WritingQuest', 'utf8');
const script = Buffer.alloc(2 + name.length + 3);
script.writeUInt16LE(name.length, 0); name.copy(script, 2);
const updated = Buffer.concat([data.subarray(0, 4), Buffer.from([1, 0]), script, data.subarray(6)]);
const header = Buffer.alloc(6); header.write('VMAD'); header.writeUInt16LE(updated.length, 4);
const before = Buffer.from(file.subarray(0, vmad));
if (group < 0 || group + file.readUInt32LE(group + 4) < quest + 24 + file.readUInt32LE(quest + 4)) throw new Error('Quest group not found');
const delta = updated.length - data.length;
before.writeUInt32LE(file.readUInt32LE(group + 4) + delta, group + 4);
before.writeUInt32LE(file.readUInt32LE(quest + 4) + delta, quest + 4);
await writeFile(destination, Buffer.concat([before, header, updated, file.subarray(vmad + 6 + size)]));
