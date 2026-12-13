import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const [playwright, chrome, evidence = 'build/portable-visual'] = process.argv.slice(2);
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
  const size = value => new TextEncoder().encode(value).length;
  const fields = values => values.map(value => size(value) + ':' + value).join('');
  const test = window.portableFixture = {
    requests: [], records: [], missing: true, rejectAt: 0,
    state: '0|0|0|0|0|1|1|1|1', delay: 0,
  };
  let draft = '';
  window.magelight = {
    send(channel, frame) {
      if (channel !== 'lpEvent') return;
      const [, id, op, , , ...tail] = frame.split('|');
      const arg = tail.join('|');
      test.requests.push({ op, command: arg[0], size: size(arg) });
      let answer = '', status = 'S';
      if (op === 'O' && arg === 'home') answer = fields(['0', '']);
      if (op === 'L') {
        const value = arg.startsWith('Personal') ? 'Les joies d’une nuit à 10%.\n"Je me souviens."' : '';
        answer = size(value) + '|' + value;
      }
      if (op === 'J' && arg === 'L0') answer = fields(['-1']);
      if (op === 'E' && arg === 'L') answer = fields(['0']);
      if (op === 'C') {
        const command = arg[0], value = arg.slice(1);
        if (command === 'I') answer = test.state;
        if (command === 'P') answer = '1';
        if (command === 'N') answer = test.missing ? '0' : '1';
        if (command === 'A') {
          if (test.state !== value.slice(4)) { status = 'E'; answer = 'The journal changed. Review the pasted chronicle again.'; }
        }
        if (command === 'B') draft = '';
        if (command === 'D') { draft += value; answer = value; }
        if (command === 'S') {
          if (value === 'J' && test.rejectAt === test.records.length) {
            status = 'E'; answer = 'A bond character is unavailable.';
          } else test.records.push({ chapter: value, draft });
        }
        if (command === 'W') test.records.push({ chapter: 'legacy publish', draft: '' });
      }
      setTimeout(() => window.lpReceive?.('5|' + id + '|' + op + '|' + status + '|' +
        String(size(answer)).padStart(4, '0') + '|' + answer), test.delay);
    },
  };
}

const sample = await readFile(new URL('../docs/portable-chronicle/example.json', import.meta.url), 'utf8');
const book = JSON.parse(sample);
const large = {
  ...book,
  bonds: Array.from({ length: 128 }, (_, index) => ({
    ...book.bonds[0], actor: { plugin: 'Skyrim.esm', localFormId: index + 1 },
    history: 'é'.repeat(1024),
  })),
};
const browser = await chromium.launch({ executablePath: chrome || undefined, headless: true });
try {
  for (const [width, height] of [[1280, 720], [1920, 1080], [2560, 1440]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(fixture);
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(() => window.lpBridgeReady());
    await page.locator('#portable-import').click();
    const text = page.locator('#portable-json');
    await text.fill(sample);
    await page.locator('#portable-validate').click();
    await page.locator('#portable-apply').waitFor();
    assert.equal(await page.locator('#portable-review input:enabled').count(), 2);
    assert.ok(await page.locator('#portable-review').textContent().then(value => value.includes('Unavailable references')));
    const footer = await page.locator('#portable-apply').boundingBox();
    assert.ok(footer && footer.y >= 0 && footer.y + footer.height <= height);
    const checkbox = await page.locator('#portable-review input:enabled').first().boundingBox();
    assert.ok(checkbox && checkbox.width >= 12 && checkbox.width < 28);
    await page.screenshot({ path: join(output, 'portable-import-' + width + '.png') });

    if (width === 1280) {
      await text.fill(sample + '\n');
      assert.equal(await page.locator('#portable-apply').isVisible(), false);
      assert.equal(await page.evaluate(() => window.portableFixture.records.length), 0);
      await page.locator('#portable-validate').click();
      await page.locator('#portable-apply').waitFor();
      await page.locator('#portable-review input:enabled').first().check();
      await page.evaluate(() => { window.portableFixture.state = '1|0|0|0|0|1|0|1|1'; });
      await page.locator('#portable-apply').click();
      await page.waitForFunction(() => document.getElementById('portable-feedback').textContent.includes('journal or a dependency changed'));
      assert.equal(await page.evaluate(() => window.portableFixture.records.length), 0);

      await page.evaluate(() => {
        Object.assign(window.portableFixture, { state: '0|0|0|0|0|1|1|1|1', missing: false, rejectAt: 2 });
      });
      await text.fill(JSON.stringify(large));
      await page.locator('#portable-validate').click();
      await page.locator('#portable-apply').waitFor();
      await page.locator('#portable-review input').nth(2).check();
      await page.locator('#portable-apply').click();
      await page.waitForFunction(() => document.getElementById('portable-feedback').textContent.includes('2 of 128 bonds confirmed'));
      assert.equal(await page.evaluate(() => window.portableFixture.records.length), 2);

      await page.evaluate(() => { Object.assign(window.portableFixture, { records: [], rejectAt: -1 }); });
      await page.locator('#portable-validate').click();
      await page.locator('#portable-apply').waitFor();
      await page.locator('#portable-review input').nth(2).check();
      await page.locator('#portable-review input').nth(3).check();
      await page.locator('#portable-apply').click();
      await page.waitForFunction(() => document.getElementById('portable-feedback').textContent.includes('Imported My Bonds, My Legacy'));
      const measured = await page.evaluate(() => ({
        records: window.portableFixture.records.map(row => row.chapter),
        largestFrame: Math.max(...window.portableFixture.requests.map(row => row.size)),
      }));
      assert.equal(measured.records.filter(value => value === 'J').length, 128);
      assert.equal(measured.records.filter(value => value === 'legacy publish').length, 1);
      assert.ok(measured.largestFrame <= 1200);
    }
    await page.keyboard.press('Escape');
    assert.equal(await text.inputValue(), '');
    await page.locator('#portable-export').click();
    await page.waitForFunction(() => document.getElementById('portable-feedback').textContent.includes('ready to copy'));
    assert.equal(JSON.parse(await text.inputValue()).character.history, 'Les joies d’une nuit à 10%.\n"Je me souviens."');
    await page.locator('#portable-select').click();
    assert.equal(await text.evaluate(node => node.selectionEnd - node.selectionStart), (await text.inputValue()).length);
    await page.screenshot({ path: join(output, 'portable-export-' + width + '.png') });
    await page.evaluate(() => window.lpGameLoaded());
    assert.equal(await text.inputValue(), '');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Passed at ' + width + '×' + height);
  }
} finally {
  await browser.close();
  server.close();
}
