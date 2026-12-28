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
      let interrupted = false;
      let bondHistory = 'We met near Whiterun.';
      let bondRevision = 1;
      let sharedHistory = '';
      const rosterTotal = 137;
      const bytes = value => new TextEncoder().encode(value).length;
      const field = value => bytes(value) + ':' + value;
      const fields = values => values.map(field).join('');
      window.magelight = {
        send(channel, frame) {
          if (channel !== 'lpEvent') return;
          const [, id, op, , , ...rest] = frame.split('|');
          const arg = rest.join('|');
          let reply = '';
          let delay = 15;
          if (op === 'O' && arg === 'refresh') recovered = true;
          if (op === 'O') {
            reply = arg === 'home' ? fields(['0', installed[originalIndex].name])
              : arg === 'bonds' ? String(0x02060010)
              : arg === 'personal' ? '-1|1|0|0||-1'
              : [installed.length, 1, 0, 0, fixture === 'missing' ? activeId : '', activeIndex].join('|');
          }
          if (op === 'Q') {
            if (fixture === 'timeout' && Number(arg) > 0 && !interrupted) {
              interrupted = true;
              return;
            }
            if (fixture === 'loading') delay = 350;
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
            selected = arg === 'active' ? activeIndex : Number(arg);
            const pack = installed[selected];
            reply = fields([pack.id, pack.description, pack.home.name, pack.home.key ? '4' : '0', String(pack.members.length), ...pack.members.map(actor => '1|' + actor.name)]);
          }
          if (op === 'G' && arg === 'name') reply = installed[selected].name;
          if (op === 'L') {
            const [name] = arg.split('|');
            const value = { FamilyId:activeId, Role:'Cousin', History:'We shared a home in Whiterun.', SharedPersonal:'', Personal:'', Profile:'' }[name] ?? '';
            reply = bytes(value) + '|' + value;
          }
          if (op === 'H') reply = 'available';
          if (op === 'D') {
            if (arg.startsWith('=BondHistory|')) bondHistory = arg.slice('=BondHistory|'.length);
            reply = arg;
          }
          if (op === 'J') {
            const profile = () => fields([String(bondRevision), '1', 'A traveller', 'friend', 'Childhood friend', bondHistory]);
            if (arg === 'L0') {
              delay = 300;
              reply = fields(['-1', '201:Skyrim.esm', 'A traveller', 'friend', 'Childhood friend']);
            }
            if (arg === 'ZI') reply = '1';
            if (arg.startsWith('ZP')) {
              delay = Number(arg.slice(2)) < 64 ? 120 : 20;
              const start = Number(arg.slice(2));
              const end = Math.min(start + 8, rosterTotal);
              const rows = Array.from({length: end - start}, (_, i) =>
                [String(201 + start + i) + ':Skyrim.esm', 'Traveller ' + (start + i + 1), 'Acquaintance']).flat();
              reply = fields([end < rosterTotal ? String(end) : '-1', String(rosterTotal), '0', ...rows]);
            }
            if (arg.startsWith('R')) reply = profile();
            if (arg.startsWith('S')) { bondRevision++; reply = profile(); }
            if (arg.startsWith('ZG')) reply = fields(['1', 'Acquaintance', sharedHistory, sharedHistory, '0']);
            if (arg.startsWith('ZA')) {
              sharedHistory = 'Childhood friend: ' + bondHistory;
              reply = fields(['1', 'Acquaintance', sharedHistory, sharedHistory, '0']);
            }
          }
          const envelope = ['5',id,op,'S',String(bytes(reply)).padStart(4,'0'),reply].join('|');
          if (fixture === 'loading' && ((op === 'O' && arg === '') || (op === 'Q' && arg === '0'))) {
            const release = op === 'O' ? 'releaseFamilyHeader' : 'releaseFirstFamilyPage';
            window[release] = () => window.lpReceive?.(envelope);
            return;
          }
          if (fixture === 'bonds' && op === 'J' && (arg.startsWith('S') || arg.startsWith('ZA'))) {
            const release = arg.startsWith('S') ? 'releaseBondSave' : 'releaseBondSync';
            window[release] = () => window.lpReceive?.(envelope);
            return;
          }
          setTimeout(() => window.lpReceive?.(envelope), delay);
        }
      };
      addEventListener('load', () => setTimeout(() => window.lpBridgeReady?.(), 25));
    }, packs);
    const open = async (fixture, chapter = 'family') => {
      await page.goto('http://127.0.0.1:' + server.address().port + '/?fixture=' + fixture);
      await page.waitForFunction(() => document.querySelector('#home-character-state').textContent === 'Your story awaits');
      await page.locator('#chapter-' + chapter).click();
    };
    const expectVisible = async locator => locator.waitFor({state:'visible'});
    const sidebar = page.locator('#family-layout .family-sidebar');
    const capture = async name => {
      const layout = await page.evaluate(() => {
        const box = selector => document.querySelector(selector).getBoundingClientRect();
        const outer = box('#family-layout');
        const sidebar = box('#family-layout .family-sidebar');
        const content = box('#family-layout .family-content');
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
    await open('loading', 'character');
    await page.waitForSelector('#personal-editor:not([hidden]) #personal-save:enabled');
    await page.locator('#family-open').click();
    await page.locator('#family-skeleton').waitFor();
    await page.getByText('Indexing family packs… Large collections can take longer.').waitFor();
    const track = page.locator('.register-indexing-track');
    await track.waitFor();
    if (await track.evaluate(element => getComputedStyle(element, '::before').animationName) !== 'register-indexing') {
      throw new Error('The indexing indicator is static during the header wait');
    }
    await capture('loading');
    await page.waitForFunction(() => typeof window.releaseFamilyHeader === 'function');
    await page.evaluate(() => window.releaseFamilyHeader());
    await page.locator('#family-progress[value="0"]').waitFor();
    await track.waitFor({state: 'hidden'});
    await page.waitForFunction(() => typeof window.releaseFirstFamilyPage === 'function');
    await page.evaluate(() => window.releaseFirstFamilyPage());
    await page.getByText(/families loaded so far/).waitFor();
    if (await page.locator('progress').getAttribute('max') !== String(packs.length)) throw new Error('Missing known progress');
    await capture('streaming');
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
    await page.getByRole('button',{name:'Claim family rights'}).waitFor();
    await page.getByRole('button',{name:'Request keys'}).waitFor();
    await page.getByText('Official keys · some locks or key records could not be verified').waitFor();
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
    await page.locator('#family-open-register').click();
    await page.locator('#family-clear-filters').click();
    await page.locator('#family-refresh').click();
    await page.getByText(/Refreshing the register/).waitFor();
    await list.locator('.family-entry').first().waitFor();
    await capture('refreshing');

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

    await open('timeout');
    await page.locator('#family-retry').waitFor();
    if (!(await list.locator('.family-entry').count())) throw new Error('Timeout cleared verified register pages');
    await capture('timeout');
    await page.locator('#family-retry').click();
    await page.getByText(packs.length + ' of ' + packs.length + ' families · A–Z', {exact:true}).waitFor();

    await open('bonds', 'bonds');
    const bondCapture = async name => {
      const layout = await page.locator('#bonds-panel').evaluate(panel => {
        const bounds = panel.getBoundingClientRect();
        return bounds.width > 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight;
      });
      if (!layout) throw new Error('Bond panel clipped in ' + name);
      await page.screenshot({path:join(output,width+'-'+name+'.png'),fullPage:true});
    };
    await page.locator('#bonds-skeleton').waitFor();
    await bondCapture('bonds-loading');
    await page.getByText(/of 137 checked/).first().waitFor();
    await bondCapture('bonds-partial');
    const more = page.locator('#bonds-sync-more');
    await more.click();
    await more.click();
    await page.getByText(/137 linked characters/).first().waitFor();
    await bondCapture('bonds-ready');
    await page.locator('#bonds-established button').first().click();
    await page.locator('#bond-history').fill('We travelled together again.');
    await page.locator('#bond-save').click();
    await page.getByRole('button', {name:'Saving bond…'}).waitFor();
    await bondCapture('bonds-saving');
    await page.waitForFunction(() => typeof window.releaseBondSave === 'function');
    await page.evaluate(() => window.releaseBondSave());
    await page.getByText(/Bond saved locally\. Syncing/).waitFor();
    await bondCapture('bonds-syncing');
    await page.waitForFunction(() => typeof window.releaseBondSync === 'function');
    await page.evaluate(() => window.releaseBondSync());
    await page.getByText(/Synchronized with Relationships/).waitFor();
    await bondCapture('bonds-synchronized');
    if (errors.length) throw new Error(errors.join('\n'));
    await page.close();
    console.log(width + 'px: register production states captured');
  }
} finally {
  await browser.close();
  server.close();
}
