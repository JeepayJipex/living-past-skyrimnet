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
      const bytes = value => new TextEncoder().encode(value).length;
      const field = value => bytes(value) + ':' + value;
      const fields = values => values.map(field).join('');
      window.magelight = {
        send(channel, frame) {
          if (channel !== 'lpEvent') return;
          const [, id, op, , , ...rest] = frame.split('|');
          const arg = rest.join('|');
          let reply = '';
          if (op === 'O') reply = [installed.length, 1, 0, 0, fixture === 'missing' ? activeId : '', activeIndex].join('|');
          if (op === 'Q') {
            let cursor = Number(arg);
            let rows = '';
            while (cursor < installed.length && cursor < Number(arg) + 12) {
              const pack = installed[cursor];
              const base = [String(cursor), pack.id, pack.name, pack.location, pack.visual?.emblem ?? '', pack.visual?.accent ?? ''];
              const metadata = [pack.catalog?.region ?? '', pack.catalog?.category ?? '', pack.catalog?.keywords ?? '', pack.catalog?.provenance ?? 'community'];
              const row = field(fields(fixture === 'partial' && cursor === missingIndex ? [String(cursor)] : [...base,...metadata]));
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
    const capture = async name => {
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Horizontal overflow in ' + name);
      await page.screenshot({path:join(output,width+'-'+name+'.png'),fullPage:true});
    };
    await open('loading');
    await page.getByText('Loading the register…', { exact:false }).waitFor();
    await capture('loading');
    await page.getByText(packs.length + ' of ' + packs.length + ' families · A–Z', {exact:true}).waitFor();
    await capture('dense');
    await page.locator('#family-region').selectOption('Rift');
    await page.locator('#family-category').selectOption('Farm');
    await page.locator('#family-search').fill('sarethi');
    await page.getByText('1 of ' + packs.length + ' families · A–Z', {exact:true}).waitFor();
    await capture('filtered');
    await page.locator('#family-search').fill('no such origin');
    await page.getByText('No families match these filters.').waitFor();
    await capture('empty');
    await page.locator('#family-open-active').click();
    await page.waitForSelector('#family-editor:not([hidden])');
    await page.getByRole('button',{name:'Members & home'}).click();
    await page.getByRole('button',{name:'Claim household rights'}).waitFor();
    await capture('active');
    await open('partial');
    await page.getByRole('button',{name:'Retry register'}).waitFor();
    await capture('partial');
    await open('missing');
    await page.getByRole('button',{name:'Deactivate saved origin'}).waitFor();
    await page.getByRole('button',{name:'Retry relinquishing rights'}).waitFor();
    await capture('missing');
    if (errors.length) throw new Error(errors.join('\n'));
    await page.close();
    console.log(width + 'px: seven production states captured');
  }
} finally {
  await browser.close();
  server.close();
}
