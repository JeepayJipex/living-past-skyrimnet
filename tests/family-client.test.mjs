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


const framed = value => Buffer.byteLength(value) + ':' + value;
const pageReply = (start, end, rows) => framed(String(end)) + rows.slice(start,end).map(row=>framed(row.map(framed).join(''))).join('');
test('family details carry unavailable and unverified key statuses through the bridge', async () => {
  let status = '0';
  const client = new FamilyClient('0123456789abcdef', frame => {
    const [, id] = frame.split('|');
    const payload = ['test.family', 'Description', 'Home', status, '1', '1|Relative'].map(framed).join('');
    queueMicrotask(() => client.receive(`5|${id}|V|S|${String(Buffer.byteLength(payload)).padStart(4, '0')}|${payload}`));
  });
  for (const value of ['0', '1', '2', '3', '4', '5']) {
    status = value;
    assert.equal((await client.familyDetails(0)).keyStatus, value);
  }
  status = '6';
  await assert.rejects(client.familyDetails(0), /Invalid family details/);
  client.close();
});

test('paged catalog preserves 100 UTF-8 entries with bounded replies and rejects skipped indices', async () => {
  const rows = Array.from({length:100},(_,index)=>[String(index),'author.house-'+index,'Famille é '+index,'Vallée','sun','gold','Hjaalmarch','Household','A | B: home','community']);
  let requests=0;
  let max=0;
  const client = new FamilyClient('0123456789abcdef', frame => {
    const [,id,,,...rest] = frame.split('|');
    const start=Number(rest[1]);
    let end=Math.min(start+12,rows.length);
    let payload=pageReply(start,end,rows);
    while(Buffer.byteLength(payload)>4000)payload=pageReply(start,--end,rows);
    max=Math.max(max,Buffer.byteLength(payload));
    requests++;
    queueMicrotask(() => client.receive(`5|${id}|Q|S|${String(Buffer.byteLength(payload)).padStart(4,'0')}|${payload}`));
  });
  const result=[];
  for(let cursor=0;cursor<rows.length;){
    const page=await client.familyPage(cursor,rows.length);
    result.push(...page.entries);
    cursor=page.next;
  }
  assert.deepEqual(result.map(entry=>entry.id),rows.map(row=>row[1]));
  assert.equal(result[0].keywords,'A | B: home');
  assert.equal(requests,9);
  assert.ok(max<4096);
  rows[0][0]='1';
  await assert.rejects(client.familyPage(0,rows.length),/Unexpected family entry/);
});

test('catalog retains good entries beside an unavailable file', async () => {
  const rows=[['0'],['1','test.good','Good','Windhelm','','','','','','community']];
  const payload=pageReply(0,2,rows);
  const client=new FamilyClient('0123456789abcdef',frame=>{
    const id=frame.split('|')[1];
    queueMicrotask(()=>client.receive(`5|${id}|Q|S|${String(Buffer.byteLength(payload)).padStart(4,'0')}|${payload}`));
  });
  const page=await client.familyPage(0,2);
  assert.equal(page.unavailable,1);
  assert.deepEqual(page.entries.map(entry=>entry.id),['test.good']);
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
  await assert.rejects(client.familyPage(0, 1), /Incomplete journal response/);
});

test('busy and out-of-session replies require a new handshake before sending another sequence', async () => {
  const sends = [];
  const first = new FamilyClient('0123456789abcdef', frame => sends.push(frame));
  const open = first.request('O');
  first.receive('5|0123456789abcdef0001|O|S|0000|');
  await open;
  const save = first.request('K');
  assert.equal(first.inFlight, true);
  first.receive('5|0123456789abcdef0002|K|E|0011|BRIDGE_BUSY');
  await assert.rejects(save, /Reopen this chapter to check saved data/);
  assert.equal(first.available, false);
  assert.equal(first.inFlight, false);
  await assert.rejects(first.request('Q'), /bridge unavailable/);
  assert.equal(sends.length, 2);

  const next = new FamilyClient('abcdef0123456789', frame => sends.push(frame));
  const retry = next.request('O', 'bonds');
  next.receive('5|0123456789abcdef0002|K|S|0000|');
  assert.equal(next.inFlight, true);
  next.receive('5|abcdef01234567890001|O|S|0002|-1');
  assert.equal(await retry, '-1');
  const list = next.request('J', 'L0');
  next.receive('5|abcdef01234567890002|J|E|0014|BRIDGE_SESSION');
  await assert.rejects(list, /journal session ended/);
  assert.equal(next.available, false);
});
