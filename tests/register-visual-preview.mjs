import { createServer } from 'node:http';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const [playwrightModule, chrome] = process.argv.slice(2);
if (!playwrightModule) throw new Error('Provide the path to the Playwright index.mjs and optionally a Chromium executable');
const { chromium } = await import(pathToFileURL(resolve(playwrightModule)).href);
const root = resolve('build/Data/Magelight/LivingPast/views/spike');
const output = resolve('build/register-visual');
await mkdir(output, { recursive: true });
const familyFiles = (await readdir('families')).filter(file => file.endsWith('.json')).sort();
const packs = await Promise.all(familyFiles.map(async file => JSON.parse(await readFile(join('families', file), 'utf8'))));
const contentTypes = {'.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.png':'image/png'};
const server = createServer(async (req, res) => {
  try {
    const path = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (path !== root && !path.startsWith(root + sep)) throw new Error();
    const file = path === root ? join(root, 'index.html') : path;
    res.setHeader('content-type', contentTypes[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.statusCode = 404;
    res.end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ executablePath: chrome, headless: true });
try {
  for (const [width, height] of [[1280,720], [1920,1080], [2560,1440]]) {
    const page = await browser.newPage({ viewport: {width,height} });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(installed => {
      const fixture = new URL(location.href).searchParams.get('fixture');
      const originalId = 'jeepayjipex.battle-born';
      const originalIndex = installed.findIndex(pack => pack.id === originalId);
      const activeId = fixture === 'missing' ? 'community.missing' : originalId;
      const activeIndex = fixture === 'missing' ? -1 : originalIndex;
      const missingIndex = installed.findIndex(pack => pack.id === 'jeepayjipex.gray-mane');
      let selected = -1;
      let recovered = false;
      const bytes = value => new TextEncoder().encode(value).length;
      const field = value => bytes(value) + ':' + value;
      const fields = values => values.map(field).join('');
      window.magelight = {
        send(channel, frame) {
          if (channel !== 'lpEvent') return;
          const [, id, op, , , ...rest] = frame.split('|');
          const arg = rest.join('|');
          let reply = '';
          if (op === 'O' && arg === 'refresh') recovered = true;
          if (op === 'O') reply = [installed.length, 1, 0, 0, fixture === 'missing' ? activeId : '', activeIndex].join('|');
          if (op === 'Q') {
            let cursor = Number(arg);
            let rows = '';
            while (cursor < installed.length && cursor < Number(arg) + 12) {
              const pack = installed[cursor];
              const base = [String(cursor), pack.id, pack.name, pack.location, pack.visual?.emblem ?? '', pack.visual?.accent ?? ''];
              const metadata = [pack.catalog?.region ?? '', pack.catalog?.category ?? '', pack.catalog?.keywords ?? '', pack.catalog?.provenance ?? 'community'];
              const row = field(fields(fixture === 'partial' && !recovered && cursor === missingIndex ? [String(cursor)] : [...base,...metadata]));
              if (bytes(rows) + bytes(row) > 4000) break;
              rows += row;
              cursor++;
            }
            reply = field(String(cursor)) + rows;
          }
          if (op === 'V') {
            selected = Number(arg);
            const pack = installed[selected];
            reply = fields([pack.id, pack.description, pack.home.name, pack.home.key ? '1' : '0', String(pack.members.length), ...pack.members.map(actor => '1|' + actor.name)]);
          }
          if (op === 'G' && arg === 'name') reply = installed[selected].name;
          if (op === 'L') {
            const [name] = arg.split('|');
            const value = { FamilyId:activeId, Role:'Cousin', History:'We shared a home in Whiterun.', SharedPersonal:'', Personal:'', Profile:'' }[name] ?? '';
            reply = bytes(value) + '|' + value;
          }
          if (op === 'H') reply = 'available';
          const envelope = ['5',id,op,'S',String(bytes(reply)).padStart(4,'0'),reply].join('|');
          setTimeout(() => window.lpReceive?.(envelope), fixture === 'loading' && op === 'Q' ? 350 : 15);
        }
      };
      addEventListener('load', () => setTimeout(() => window.lpBridgeReady?.(), 25));
    }, packs);
    const open = async fixture => {
      await page.goto('http://127.0.0.1:' + server.address().port + '/?fixture=' + fixture);
      await page.waitForFunction(() => document.querySelector('#status').textContent === 'Your journal');
      await page.locator('#chapter-family').click();
    };
    const expectVisible = async locator => locator.waitFor({state:'visible'});
    const sidebar = page.locator('.family-sidebar');
    const capture = async name => {
      const layout = await page.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect();
        const outer = box('.family-layout');
        const sidebar = box('.family-sidebar');
        const content = box('.family-content');
        return {
          sidebar: sidebar.width / outer.width,
          overlap: sidebar.right >= content.left || sidebar.top !== content.top,
          overflow: document.documentElement.scrollWidth > innerWidth || content.right > innerWidth,
          clipped: sidebar.bottom > innerHeight || content.bottom > innerHeight,
        };
      });
      if (layout.sidebar < 0.22 || layout.sidebar > 0.26 || layout.overlap || layout.overflow || layout.clipped) {
        throw new Error('Invalid desktop composition in ' + name + ': ' + JSON.stringify(layout));
      }
      await page.screenshot({path:join(output,width+'-'+name+'.png'),fullPage:true});
    };
    await open('loading');
    await page.getByText('Loading the register…', { exact:false }).waitFor();
    if (await page.locator('progress').getAttribute('max') !== String(packs.length)) throw new Error('Missing known progress');
    await capture('loading');
    await page.getByText(packs.length + ' of ' + packs.length + ' families · A–Z', {exact:true}).waitFor();
    await capture('dense');
    const list = page.locator('#families');
    const cards = list.locator('.family-entry');
    if (await cards.count() !== 6) throw new Error('Unexpected page size');
    for (const card of await cards.all()) {
      await card.focus();
      const bounds = await card.evaluate(element => {
        const card = element.getBoundingClientRect();
        const list = element.parentElement.getBoundingClientRect();
        return card.top >= list.top - 1 && card.bottom <= list.bottom + 1;
      });
      if (!bounds) throw new Error('Focused card was clipped by the result list');
    }
    const next = page.locator('#family-next');
    await next.focus();
    await page.keyboard.press('Enter');
    if ((await page.locator('#family-page').textContent()).split(' / ')[0] !== '2') throw new Error('Keyboard pagination failed');
    await cards.first().click();
    await page.waitForSelector('#family-editor:not([hidden])');
    if (await page.locator('#family-nav-origin').getAttribute('aria-current') === 'page') throw new Error('Viewed family falsely shown as active');
    await page.locator('#family-open-register').click();
    if ((await page.locator('#family-page').textContent()).split(' / ')[0] !== '2') throw new Error('Sidebar return reset page');
    if (!(await page.locator('#family-search').evaluate(element => document.activeElement === element))) throw new Error('Register focus was not restored');

    await page.locator('#family-category').selectOption('Clan');
    const expected = new Set(['sun', 'briar', 'waves']);
    const motifs = await list.locator('svg').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-motif')));
    if ([...expected].some(motif => !motifs.includes(motif))) throw new Error('Clan page has missing or repeated artwork: ' + motifs);
    const paths = await list.locator('svg .crest-device').evaluateAll(nodes => nodes.map(node => node.getAttribute('d')));
    if (new Set(paths).size < 3) throw new Error('Clan page lacks distinct SVG device paths');
    await capture('clan-heraldry');
    const major = new Map([
      ['Battle-Born','sun'], ['Gray-Mane','anvil'], ['Black-Briar','briar'],
      ['Cruel-Sea','waves'], ['Shatter-Shield','split-shield'], ['Snow-Shod','snowflake'],
    ]);
    const rendered = new Set();
    for (const [family, motif] of major) {
      await page.locator('#family-search').fill(family);
      const card = list.getByRole('button', {name:new RegExp(family, 'i')}).first();
      const svg = card.locator('svg');
      if (await svg.getAttribute('data-motif') !== motif) throw new Error('Wrong crest for ' + family);
      rendered.add(await svg.locator('.crest-device').getAttribute('d'));
    }
    if (rendered.size !== major.size) throw new Error('Major families do not have six distinct motifs');
    await page.locator('#family-search').fill('');
    await page.locator('#family-sort').selectOption('za');
    await page.getByText(/families · Z–A/).waitFor();
    await page.locator('#family-clear-filters').click();
    await page.locator('#family-region').selectOption('Rift');
    await page.locator('#family-category').selectOption('Farm');
    await page.locator('#family-search').fill('sarethi');
    await page.getByText('1 of ' + packs.length + ' families · A–Z', {exact:true}).waitFor();
    await capture('filtered');
    await page.locator('#family-search').fill('no such origin');
    await page.getByText('No families match these filters.').waitFor();
    await capture('empty');
    await page.locator('#family-nav-origin').click();
    await page.waitForSelector('#family-editor:not([hidden])');
    if (await page.locator('#family-nav-origin').getAttribute('aria-current') !== 'page') throw new Error('Active origin link is not current');
    await page.getByRole('button',{name:'Members & home'}).click();
    await page.getByRole('button',{name:'Claim household rights'}).waitFor();
    const save = page.getByRole('button', {name:'Save and activate'});
    await save.focus();
    if (!(await save.evaluate(button => {
      const area = button.closest('.family-content').getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      return rect.top >= area.top && rect.bottom <= area.bottom;
    }))) throw new Error('Detail action falls outside the scroll viewport');
    await page.locator('#family-detail-scroll').evaluate(pane => { pane.scrollTop = 0; });
    await capture('active');
    await expectVisible(sidebar);
    await page.locator('#family-open-register').click();
    if (await page.locator('#family-search').inputValue() !== 'no such origin') throw new Error('Sidebar return reset filters');
    await page.locator('#family-open-active').click();
    await page.getByRole('button',{name:'History & role'}).click();
    await page.locator('#family-history').fill('Unsaved family history.');
    await page.locator('#family-open-register').click();
    await page.locator('#family-open-active').click();
    await page.waitForFunction(() => document.querySelector('#family-history').value === 'Unsaved family history.');

    await open('partial');
    await page.getByText((packs.length - 1) + ' loaded of ' + packs.length + ' · 1 skipped.').waitFor();
    await capture('partial');
    await page.locator('#family-retry').click();
    await page.waitForFunction(count => document.querySelector('#family-results').textContent === count + ' of ' + count + ' families · A–Z', packs.length);
    await open('missing');
    for (const name of ['Deactivate saved origin', 'Retry relinquishing rights']) {
      const recovery = sidebar.getByRole('button',{name});
      await recovery.focus();
      await expectVisible(recovery);
    }
    await capture('missing');
    if (errors.length) throw new Error(errors.join('\n'));
    await page.close();
    console.log(width + 'px: eight production states captured');
  }
} finally {
  await browser.close();
  server.close();
}
