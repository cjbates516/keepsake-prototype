const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require(process.env.KP_PLAYWRIGHT || '../../../playwright/node_modules/playwright-core');

const base = (process.env.KP_BASE || 'http://127.0.0.1:19151/').replace(/\/?$/, '/');
const canonical = 'kp-confetti-party.png';
const legacy = ['kp-ocean-confetti.png', 'kp-pastel-confetti.png', 'kp-jewel-confetti.png'];
const registry = JSON.parse(fs.readFileSync(path.join(__dirname, '../../instore/codes.json'), 'utf8')).codes;

async function fallbackPreview(page) {
  let blockedMasters = 0;
  await page.route(url => url.pathname.endsWith('/assets/designs/' + canonical), route => {
    blockedMasters++;
    return route.abort('failed');
  });
  await page.goto(base + 'instore/?store=West%20Chester%2C%20PA');
  await page.locator('[data-series="iPhone 18 series"]').click();
  await page.locator('[data-series-model="iPhone 18 Pro"]').click();
  await page.locator('#designSearch').fill('Confetti');
  const card = page.locator('.tile[data-file="' + canonical + '"]');
  await card.waitFor();
  assert.equal(await page.locator([canonical, ...legacy].map(file => '.tile[data-file="' + file + '"]').join(',')).count(), 1);
  await page.evaluate(() => {
    const loadImage = KPI.loadImage;
    window.__recoveryImages = [];
    KPI.loadImage = function (src, opts) {
      return loadImage(src, opts).then(im => {
        __recoveryImages.push({ src: im.src, file: im.__kpDesignFile, width: im.naturalWidth });
        return im;
      });
    };
  });
  await card.locator('.tname').click();
  await page.waitForFunction(() => !document.getElementById('showBtn').disabled &&
    !document.getElementById('previewStatus').textContent && document.getElementById('pv').naturalWidth > 0);
  assert(blockedMasters > 0, 'The full artwork request must fail to exercise thumbnail recovery');
  const loaded = await page.evaluate(() => __recoveryImages);
  assert(loaded.some(im => im.src.includes('/thumbs/kp-confetti-party.webp?') &&
    im.file === 'kp-confetti-party.png' && im.width === 640), 'Fallback thumbnail must retain the master design identity');
  const previews = [];
  for (const look of ['original', 'c1', 'c2', 'c3']) {
    const previous = await page.locator('#pv').getAttribute('src');
    await page.locator('#colorwayButtons [data-colorway="' + look + '"]').click();
    await page.waitForFunction(({ look, previous }) => {
      const im = document.getElementById('pv');
      return __kpInStore.state.colorway === look && im.src !== previous && im.complete && im.naturalWidth > 0 &&
        !document.getElementById('showBtn').disabled && !document.getElementById('previewStatus').textContent;
    }, { look, previous });
    previews.push(await page.locator('#pv').evaluate(im => {
      const canvas = document.createElement('canvas'); canvas.width = 120; canvas.height = 144;
      canvas.getContext('2d').drawImage(im, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL();
    }));
  }
  assert.equal(new Set(previews).size, 4, 'Recovered thumbnails must render four different color choices');
  await page.locator('#showBtn').click();
  assert.match(await page.locator('#code').innerText(), /-C3-/);
  await page.unrouteAll();
}

async function staffSearchAndLegacyCodes(page) {
  await page.goto(base + 'instore/find.html');
  await page.locator('#staffModelSeries').selectOption({ label: 'iPhone 18 series' });
  await page.locator('#staffModel:not([disabled])').waitFor();
  await page.locator('#staffModel').selectOption({ label: 'iPhone 18 Pro' });
  for (const name of ['Confetti Party', 'Ocean Confetti', 'Pastel Confetti', 'Jewel Confetti']) {
    await page.locator('#designName').fill(name);
    await page.locator('#nameForm button').click();
    await page.waitForFunction(() => document.getElementById('nameStatus').textContent === '1 matching design.');
    assert.equal(await page.locator('.name-result').count(), 1, name + ' should find one family');
    assert.equal(await page.locator('.name-result strong').innerText(), 'Confetti Paint');
    const link = new URL(await page.locator('.name-result a').getAttribute('href'), page.url());
    assert.equal(link.searchParams.get('design'), canonical);
  }
  for (const file of legacy) {
    const entry = registry[file];
    const code = '18P-' + entry.c + '-' + String(entry.n).padStart(3, '0') + '-C1-FS';
    await page.goto(base + 'instore/find.html?code=' + encodeURIComponent(code));
    await page.waitForFunction(() => document.getElementById('rimg').naturalWidth > 0 &&
      !document.getElementById('rpreviewStatus').textContent);
    assert.doesNotMatch(await page.locator('#rmodel').innerText(), /not currently offered/);
    const link = new URL(await page.locator('#ropen').getAttribute('href'), page.url());
    assert.equal(link.searchParams.get('design'), file, 'Legacy codes must preserve the original artwork identity');
    assert.equal(link.searchParams.get('colorway'), 'c1');
    assert.equal(link.searchParams.get('rim'), 'Smoke Frost');
  }
}

(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2,
        hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      const page = await context.newPage();
      page.setDefaultTimeout(30000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await fallbackPreview(page);
      await staffSearchAndLegacyCodes(page);
      assert.deepEqual(errors, [], 'Unexpected browser errors');
      console.log('PASS', engine.name(), 'full-image failure with four recovered color previews; four staff aliases; three legacy codes without false availability warnings');
      await context.close();
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
