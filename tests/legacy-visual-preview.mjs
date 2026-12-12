import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const [playwright, chrome, evidence = 'build/legacy-visual'] = process.argv.slice(2);
if (!playwright) throw new Error('Provide the path to the Playwright index.mjs and optionally a Chromium executable');
const { chromium } = await import(pathToFileURL(resolve(playwright)).href);
const root = resolve('build/Data/Magelight/LivingPast/views/spike');
const output = resolve(evidence);
await mkdir(output, { recursive: true });
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  try {
    const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname));
    const file = path === root ? join(root, 'index.html') : path;
    if (!file.startsWith(root + sep)) throw new Error('Unexpected request');
    res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.statusCode = 404;
    res.end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

function fixture() {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const bytes = value => encoder.encode(value).length;
  const fields = values => values.map(value => bytes(value) + ':' + value).join('');
  function decode(value) {
    const input = encoder.encode(value);
    const out = [];
    let at = 0;
    while (at < input.length) {
      const colon = input.indexOf(58, at);
      const end = colon + 1 + Number(decoder.decode(input.slice(at, colon)));
      out.push(decoder.decode(input.slice(colon + 1, end)));
      at = end;
    }
    return out;
  }

  window.legacyFixture = { closes: 0, rejectSave: false, loseSaveAck: false, sent: [] };
  let revision = 0;
  let staged = '';
  const events = new Map();
  window.magelight = {
    send(channel, frame) {
      if (channel === 'lpClose') { window.legacyFixture.closes++; return; }
      const [, id, op, , , ...tail] = frame.split('|');
      const arg = tail.join('|');
      window.legacyFixture.sent.push({ op, command: arg[0], size: bytes(arg) });
      let reply = '';
      let status = 'S';
      let delay = 50;
      if (op === 'O' && arg === 'home') reply = fields(['0', '']);
      if (op === 'E') {
        const command = arg[0];
        if (command === 'L') reply = fields([String(revision), ...[...events].flatMap(([id, event]) => [id, event[0], String(event.slice(2).filter(Boolean).length / 2)])]);
        if (command === 'R' || command === 'A') {
          const event = events.get(arg.slice(1));
          reply = fields([String(revision), arg.slice(1), ...(command === 'R' ? event.slice(0, 2) : event.slice(2))]);
        }
        if (command === 'G') reply = fields(['jeepayjipex.battle-born', 'Whiterun', 'Whiterun', '1']);
        if (command === 'Q') reply = fields(['ready', '687:Skyrim.esm', 'Ysolda', 'ready']);
        if (command === 'T') reply = fields(['-1', '688:Skyrim.esm', 'Carlotta', 'friend', 'Old friend']);
        if (command === 'N') reply = arg.endsWith('687:Skyrim.esm') ? 'Ysolda' : 'Carlotta';
        if (command === 'B') staged = '';
        if (command === 'D') { reply = arg.slice(1); staged += reply; }
        if (command === 'S') {
          if (window.legacyFixture.rejectSave) {
            window.legacyFixture.rejectSave = false;
            status = 'E';
            reply = 'The game could not stage the register.';
          } else {
            const [, priorId, ...event] = decode(staged);
            revision++;
            const saved = priorId || String(revision);
            events.set(saved, event);
            reply = fields([String(revision), saved]);
            if (window.legacyFixture.loseSaveAck) {
              window.legacyFixture.loseSaveAck = false;
              delay = 25000;
            } else delay = 210;
          }
        }
        if (command === 'X') {
          const [, deleted] = decode(arg.slice(1));
          events.delete(deleted);
          reply = fields([String(++revision), deleted]);
        }
      }
      setTimeout(() => window.lpReceive?.('5|' + id + '|' + op + '|' + status + '|' + String(bytes(reply)).padStart(4, '0') + '|' + reply), delay);
    },
  };
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });
try {
  for (const [width, height] of [[800, 600], [1120, 720], [1280, 720], [1920, 1080], [2560, 1440]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', error => errors.push(error));
    await page.addInitScript(fixture);
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(() => window.lpBridgeReady());
    await page.locator('#home-character-state').getByText('Your story awaits').waitFor();
    assert.equal(await page.locator('.chapter').count(), 4);
    if (width === 1120) await page.screenshot({ path: join(output, 'legacy-home.png') });
    await page.locator('#chapter-legacy').click();
    await page.getByText('Reading the register…').waitFor();
    await page.getByText('Create your first event', { exact: false }).waitFor();
    if (width === 1120) await page.screenshot({ path: join(output, 'legacy-empty.png') });
    await page.locator('#legacy-new').click();
    await page.locator('#legacy-title').fill('A private debt');
    await page.locator('#legacy-truth').fill('I owe a debt to a traveler.\nThe story stays in my journal.');
    await page.locator('#close').click();
    await page.locator('#discard-cancel').click();
    assert.equal(await page.evaluate(() => window.legacyFixture.closes), 0);
    assert.equal(await page.locator('#legacy-title').inputValue(), 'A private debt');
    assert.equal(await page.evaluate(() => window.legacyFixture.sent.filter(call => call.op === 'E' && ['S', 'D'].includes(call.command)).length), 0);
    await page.locator('#legacy-save').click();
    await page.getByText('Saving the event…').waitFor();
    assert.equal(await page.locator('#legacy-save').isDisabled(), true);
    await page.getByText('Event saved.').waitFor();
    await page.locator('#legacy-new').click();
    await page.locator('#legacy-title').fill('The broken oath');
    await page.locator('#legacy-truth').fill('I left my company after discovering the commander was selling prisoners.\nI chose to break my oath.');
    await page.locator('#legacy-add').click();
    await page.locator('#legacy-account-0').fill('The player abandoned a mercenary company before a battle.');
    const picker = page.getByRole('dialog', { name: 'Who knows this account?' });
    const search = picker.getByLabel('Find a knowledge circle');
    const accountOne = page.getByRole('button', { name: 'Edit audiences for account 1' });
    await accountOne.click();
    assert.equal(await search.evaluate(node => node === document.activeElement), true);
    await picker.locator('#legacy-audience-suggestions').getByText('My family', { exact: true }).click();
    if (width === 1120) await page.screenshot({ path: join(output, 'circles-picker-1120x720.png') });
    await search.fill('whiterun');
    await picker.locator('#legacy-audience-results').getByText('Whiterun local ties', { exact: true }).click();
    await search.fill('nonexistent circle');
    await picker.getByText('No circles match your search.').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await picker.isVisible(), false);
    assert.equal(await page.getByRole('button', { name: 'Remove My family from account 1' }).count(), 0);
    await accountOne.click();
    await picker.locator('#legacy-audience-suggestions').getByText('My family', { exact: true }).click();
    await search.fill('whiterun');
    await picker.locator('#legacy-audience-results').getByText('Whiterun local ties', { exact: true }).click();
    await search.fill('companions');
    await picker.getByRole('checkbox', { name: 'The Companions' }).check();
    await search.fill('specific characters');
    await picker.getByRole('button', { name: 'Find target and nearby characters' }).click();
    await search.fill('ysolda');
    await picker.getByRole('checkbox', { name: 'Ysolda' }).check();
    await search.fill('everyone');
    assert.equal(await picker.getByRole('checkbox', { name: 'Everyone' }).isDisabled(), true);
    for (const label of ['Done', 'Cancel']) {
      const box = await picker.getByRole('button', { name: label }).boundingBox();
      assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    }
    await picker.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Remove Ysolda from account 1' }).waitFor();
    await page.locator('#legacy-add').click();
    await page.locator('#legacy-account-1').fill('The player left after uncovering corruption among company leaders.');
    await page.getByRole('button', { name: 'Edit audiences for account 2' }).click();
    await picker.getByRole('checkbox', { name: 'Everyone' }).check();
    await search.fill('circle');
    assert.equal(await picker.getByRole('checkbox', { name: 'The Circle' }).isDisabled(), true);
    await picker.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('button', { name: 'Remove Everyone from account 2' }).waitFor();
    const footer = await page.locator('#legacy-footer').boundingBox();
    await page.locator('#legacy-scroll').evaluate(node => { node.scrollTop = node.scrollHeight; });
    assert.deepEqual(await page.locator('#legacy-footer').boundingBox(), footer);
    for (const id of ['legacy-delete', 'legacy-discard', 'legacy-save', 'close', 'legacy-open']) {
      const box = await page.locator('#' + id).boundingBox();
      if (id === 'legacy-delete') continue;
      assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, id);
    }
    await page.locator('#legacy-scroll').evaluate(node => { node.scrollTop = 0; });
    await page.evaluate(() => { window.legacyFixture.rejectSave = true; });
    await page.locator('#legacy-save').click();
    await page.getByText('The game could not stage the register.').waitFor();
    assert.equal(await page.locator('#legacy-title').inputValue(), 'The broken oath');
    await page.locator('#legacy-save').click();
    await page.getByText('Event saved.').waitFor();
    await page.locator('#legacy-title').fill('The broken oath remembered');
    const deletion = await page.locator('#legacy-delete').boundingBox();
    assert.ok(deletion && deletion.y + deletion.height <= height);
    await page.screenshot({ path: join(output, 'legacy-editor-' + width + 'x' + height + '.png') });
    if (width === 1120) {
      await page.locator('#legacy-scroll').evaluate(node => { node.scrollTop = node.scrollHeight; });
      await page.screenshot({ path: join(output, 'legacy-accounts.png') });
    }
    await page.locator('#legacy-discard').click();
    await page.locator('#discard-accept').click();
    await page.getByRole('heading', { name: 'The broken oath', exact: true }).waitFor();
    await page.getByRole('button', { name: 'A private debt Private event' }).click();
    await page.getByRole('heading', { name: 'A private debt', exact: true }).waitFor();
    assert.match(await page.locator('#legacy-truth').inputValue(), /traveler/);
    await page.locator('#legacy-delete').click();
    await page.locator('#discard-accept').click();
    await page.getByText('Event deleted.').waitFor();
    if (width === 1120) {
      await page.getByRole('button', { name: 'The broken oath 2 accounts' }).click();
      await page.getByRole('heading', { name: 'The broken oath', exact: true }).waitFor();
      await page.locator('#legacy-title').fill('The oath remembered');
      await page.locator('#legacy-discard').click();
      await page.locator('#discard-accept').click();
      await page.getByRole('heading', { name: 'The broken oath', exact: true }).waitFor();
      assert.equal(await page.locator('#legacy-title').inputValue(), 'The broken oath');
      await page.clock.install();
      await page.locator('#legacy-title').fill('The oath remembered');
      await page.evaluate(() => { window.legacyFixture.loseSaveAck = true; });
      await page.locator('#legacy-save').click();
      await page.clock.runFor(250);
      await page.clock.fastForward(20100);
      await page.getByText('No response; reopen to check saved data').waitFor();
      assert.equal(await page.locator('#legacy-title').inputValue(), 'The oath remembered');
      await page.locator('#legacy-retry').click();
      await page.clock.runFor(5000);
      await page.getByText('Event saved.').waitFor();
      assert.equal(await page.getByRole('button', { name: 'The oath remembered 2 accounts' }).count(), 1);
    }
    const title = width === 1120 ? 'The oath remembered' : 'The broken oath';
    await page.locator('#close').click();
    await page.locator('#legacy-panel').waitFor({ state: 'hidden' });
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.getByRole('button', { name: title + ' 2 accounts' }).click();
    await page.getByRole('heading', { name: title, exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.legacyFixture.closes), 1);
    assert.equal(errors.length, 0, errors.map(String).join('\n'));
    const counts = await page.evaluate(() => window.legacyFixture.sent.reduce((result, item) => {
      const key = item.op + item.command;
      result[key] = (result[key] ?? 0) + 1;
      return result;
    }, {}));
    console.log(width + '×' + height, JSON.stringify(counts));
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
