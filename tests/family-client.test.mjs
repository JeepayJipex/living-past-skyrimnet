import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FamilyClient } from '../ui/family-client.ts';

test('correlates family responses and ignores stale or malformed frames', async () => {
  const frames = [];
  const client = new FamilyClient('0123456789abcdef', frame => frames.push(frame));
  const pending = client.request('O');
  const id = '0123456789abcdef0001';
  client.receive(`5|${id}|F|S|0001|2`);
  client.receive(`5|${id}|O|S|0002|2`);
  client.receive(`5|${id}|O|S|0003|2|0`);
  assert.equal(await pending, '2|0');
  assert.equal(frames[0], `5|${id}|O|Q|0000|`);
  client.close();
});

test('sends bounded Unicode chunks and requires the game to echo each one', async () => {
  const client = new FamilyClient('0123456789abcdef', frame => {
    const match = /^5\|([^|]+)\|([^|]+)\|Q\|\d{4}\|([\s\S]*)$/.exec(frame);
    const payload = match[2] === 'D' ? match[3] : '';
    queueMicrotask(() => client.receive(`5|${match[1]}|${match[2]}|S|${String(Buffer.byteLength(payload)).padStart(4, '0')}|${payload}`));
  });
  await client.write('History', 'é'.repeat(100));
  client.close();
});

test('reads a complete UTF-8 history in one revision-bound reply', async () => {
  const content = 'é'.repeat(200) + '\nLast line';
  const frames = [];
  const client = new FamilyClient('0123456789abcdef', frame => {
    frames.push(frame); const id = frame.split('|')[1];
    const value = Buffer.byteLength(content) + '|' + content;
    queueMicrotask(() => client.receive(`5|${id}|L|S|${String(Buffer.byteLength(value)).padStart(4, '0')}|${value}`));
  });
  assert.equal(await client.read('History', 7), content);
  assert.equal(frames.length, 1); assert.match(frames[0], /\|L\|Q\|0009\|History\|7$/);
});

test('rejects a changed revision while reading a history', async () => {
  const client = new FamilyClient('0123456789abcdef', frame => {
    const id = frame.split('|')[1];
    const message = 'Saved data changed';
    queueMicrotask(() => client.receive(`5|${id}|L|E|${String(message.length).padStart(4, '0')}|${message}`));
  });
  await assert.rejects(client.read('History', 3), /Saved data changed/);
  client.close();
});

test('cancelling an active writing request ignores its late callback and keeps the bridge usable', async () => {
  const frames = [];
  const client = new FamilyClient('0123456789abcdef', frame => frames.push(frame));
  const pending = client.request('N');
  client.cancelWriting();
  await assert.rejects(pending, /cancelled/);
  const next = client.request('O');
  client.receive('5|0123456789abcdef0001|N|S|0004|late');
  client.receive('5|0123456789abcdef0002|O|S|0001|0');
  assert.equal(await next, '0');
  client.close();
});


test('family summary preserves Unicode and delimiters and rejects truncation', async () => {
  const values = ['author.house', 'Famille é', 'Vallée', 'A | B: home', '', 'gold'];
  const payload = values.map(value => Buffer.byteLength(value) + ':' + value).join('');
  const client = new FamilyClient('0123456789abcdef', frame => {
    const id = frame.split('|')[1];
    queueMicrotask(() => client.receive(`5|${id}|Q|S|${String(Buffer.byteLength(payload)).padStart(4,'0')}|${payload}`));
  });
  assert.deepEqual(await client.familySummary(0), values);
});

test('large narrative reply rejects truncated payload even when the frame length matches', async () => {
  const client = new FamilyClient('0123456789abcdef', frame => {
    const id = frame.split('|')[1]; const value = '7|short';
    queueMicrotask(() => client.receive(`5|${id}|L|S|${String(Buffer.byteLength(value)).padStart(4,'0')}|${value}`));
  });
  await assert.rejects(client.read('History', 1), /Invalid saved data response/);
});

test('summary rejects a field cut off at a Unicode boundary', async () => {
  const value = '3:é';
  const client = new FamilyClient('0123456789abcdef', frame => {
    const id = frame.split('|')[1];
    queueMicrotask(() => client.receive(`5|${id}|Q|S|${String(Buffer.byteLength(value)).padStart(4,'0')}|${value}`));
  });
  await assert.rejects(client.familySummary(0), /Incomplete family summary/);
});
