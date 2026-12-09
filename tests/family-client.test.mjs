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

test('reads long UTF-8 histories in revision-bound chunks', async () => {
  const content = 'é'.repeat(200) + '\nLast line';
  const received = [];
  const client = new FamilyClient('0123456789abcdef', frame => {
    const match = /^5\|([^|]+)\|R\|Q\|\d{4}\|History\|(\d+)\|(\d+)$/.exec(frame);
    assert.ok(match); received.push(Number(match[2])); assert.equal(match[3], '7');
    const tail = Buffer.from(content).subarray(Number(match[2]));
    let end = Math.min(128, tail.length);
    while (end < tail.length && (tail[end] & 0xc0) === 0x80) end--;
    const part = tail.subarray(0, end).toString('utf8');
    queueMicrotask(() => client.receive(`5|${match[1]}|R|S|${String(Buffer.byteLength(part)).padStart(4, '0')}|${part}`));
  });
  assert.equal(await client.read('History', 7), content);
  assert.deepEqual(received, [0, 128, 256, 384, Buffer.byteLength(content)]);
  client.close();
});

test('rejects a changed revision while reading a history', async () => {
  const client = new FamilyClient('0123456789abcdef', frame => {
    const id = frame.split('|')[1];
    const message = 'Saved data changed';
    queueMicrotask(() => client.receive(`5|${id}|R|E|${String(message.length).padStart(4, '0')}|${message}`));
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
