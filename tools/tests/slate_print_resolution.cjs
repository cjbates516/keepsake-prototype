/* Staff slate downloads: original artwork, verified physical size, and 600 DPI.
   KP_BASE=http://127.0.0.1:19152/ node tools/tests/slate_print_resolution.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require(process.env.KP_PLAYWRIGHT || '../../../playwright/node_modules/playwright-core');
const base = (process.env.KP_BASE || 'http://127.0.0.1:19152/').replace(/\/?$/, '/');
const out = path.resolve(process.env.KP_SHOTS || '../collaboration/frost-print-approval-20261201/slates');
const results = [];
fs.mkdirSync(out, { recursive: true });
function record(engine, scenario, evidence) {
  results.push({ engine, scenario, ...evidence });
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
  console.log('PASS', engine, scenario);
}
function pngInfo(bytes) {
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const info = { density: [] };
  for (let at = 8; at + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(at), type = bytes.toString('ascii', at + 4, at + 8);
    assert(at + length + 12 <= bytes.length, 'Complete PNG chunk');
    if (type === 'IHDR') { info.width = bytes.readUInt32BE(at + 8); info.height = bytes.readUInt32BE(at + 12); }
    if (type === 'pHYs') info.density.push([bytes.readUInt32BE(at + 8), bytes.readUInt32BE(at + 12), bytes[at + 16]]);
    at += length + 12;
  }
  return info;
}
async function fixture(page, width = 2400, height = 3600) {
  const data = await page.evaluate(({ width, height }) => {
    const c = document.createElement('canvas'); c.width = width; c.height = height;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#164d32'; ctx.fillRect(0, 0, width, height);
    // One-pixel detail cannot survive a round trip through the 650-pixel preview.
    for (let x = 0; x < width; x++) { ctx.fillStyle = x % 2 ? '#000' : '#fff'; ctx.fillRect(x, height / 6, 1, height / 6); }
    const result = c.toDataURL('image/png').split(',')[1]; c.width = c.height = 1; return result;
  }, { width, height });
  return { name: 'original-detail.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}
async function sample(page, bytes, points) {
  return page.evaluate(async ({ encoded, points }) => {
    const raw = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([raw], { type: 'image/png' })), im = new Image();
    try {
      im.src = url; await im.decode();
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const ctx = c.getContext('2d'); ctx.drawImage(im, 0, 0);
      const pixels = points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
      // Count white text within the caption band, away from the fixture's stripe patch.
      const caption = ctx.getImageData(0, Math.floor(c.height * .81), c.width, Math.floor(c.height * .12)).data;
      let white = 0; for (let i = 0; i < caption.length; i += 4) if (caption[i] > 240 && caption[i + 1] > 240 && caption[i + 2] > 240) white++;
      c.width = c.height = 1; return { pixels, captionWhitePixels: white };
    } finally { URL.revokeObjectURL(url); }
  }, { encoded: bytes.toString('base64'), points });
}
async function download(page, context, downloads, engine, label, width, height) {
  assert(await page.locator('#save').isDisabled(), 'Each crop requires staff approval');
  await page.locator('#approved').check();
  assert(await page.locator('#save').isEnabled());
  const before = { url: page.url(), pages: context.pages().length, count: downloads.length };
  const event = page.waitForEvent('download'); await page.locator('#save').click(); const file = await event;
  assert.equal(await file.failure(), null);
  assert.match(file.suggestedFilename(), new RegExp(`-${width * 600}x${height * 600}-600dpi-\\d+\\.png$`));
  const saved = path.join(out, `${engine}-${label}.png`); await file.saveAs(saved);
  const bytes = fs.readFileSync(saved), info = pngInfo(bytes);
  assert.deepEqual([info.width, info.height], [width * 600, height * 600]);
  assert.deepEqual(info.density, [[23622, 23622, 1]], 'Exactly one 600 DPI pHYs chunk');
  assert(Math.abs(info.width / info.density[0][0] / .0254 - width) < .001, 'Physical width unchanged');
  assert(Math.abs(info.height / info.density[0][1] / .0254 - height) < .001, 'Physical height unchanged');
  assert.equal(page.url(), before.url); assert.equal(context.pages().length, before.pages);
  assert.equal(downloads.length, before.count + 1, 'One file, no popup or second tab');
  assert.match(await page.locator('#status').textContent(), /at 600 DPI/);
  record(engine, label, { file: saved, filename: file.suggestedFilename(), bytes: bytes.length, info });
  return bytes;
}

(async () => {
  for (const [engine, browserType] of Object.entries({ chromium, webkit }).filter(([name]) => !process.env.KP_ENGINES || process.env.KP_ENGINES.split(',').includes(name))) {
    const browser = await browserType.launch();
    try {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' });
      const page = await context.newPage(), errors = [], posts = [], downloads = [], popups = [];
      page.on('pageerror', e => errors.push(e.message)); page.on('download', d => downloads.push(d)); page.on('popup', p => popups.push(p));
      page.on('request', r => { if (r.method() === 'POST') posts.push(r.url()); });
      const original = await fixture(page);
      await page.goto(base + 'instore/slate.html?code=SL-810');
      assert(await page.locator('#save').isDisabled());
      await page.locator('#file').setInputFiles(original); await page.locator('#preview').waitFor({ state: 'visible' });
      await page.locator('#width').fill('4'); await page.locator('#height').fill('6');
      assert.match(await page.locator('#status').textContent(), /2400 × 3600 px at 600 DPI\. Source photo: 600 PPI/);
      assert(!(await page.locator('#status').textContent()).includes('exceeds the listed blank size'));
      const portrait = await download(page, context, downloads, engine, 'portrait-4x6', 4, 6);
      const portraitPixels = await sample(page, portrait, [[1000, 800], [1001, 800], [1002, 800], [1000, 2000]]);
      assert.deepEqual(portraitPixels.pixels, [[255, 255, 255, 255], [0, 0, 0, 255], [255, 255, 255, 255], [22, 77, 50, 255]], 'Export retains original one-pixel detail, not the preview raster');
      record(engine, 'original detail preserved', portraitPixels);
      await page.locator('#orientation').selectOption('landscape');
      assert.equal(await page.locator('#width').inputValue(), '6'); assert.equal(await page.locator('#height').inputValue(), '4');
      assert(!(await page.locator('#approved').isChecked()), 'Changing orientation clears approval');
      await page.locator('#caption').fill('Printed in our store');
      assert.match(await page.locator('#status').textContent(), /3600 × 2400 px at 600 DPI\. Source photo: 400 PPI/);
      const landscape = await download(page, context, downloads, engine, 'landscape-6x4-caption', 6, 4);
      const landscapePixels = await sample(page, landscape, [[1800, 1200]]);
      assert.deepEqual(landscapePixels.pixels[0], [22, 77, 50, 255]);
      assert(landscapePixels.captionWhitePixels > 1000, 'Caption is rendered into the full-resolution PNG');
      record(engine, 'caption rendered at export resolution', landscapePixels);

      await page.locator('#width').fill('11'); await page.locator('#height').fill('4');
      assert.match(await page.locator('#status').textContent(), /exceeds the listed blank size/);
      await page.locator('#width').fill('6');
      await page.locator('#approved').check();
      await page.evaluate(() => {
        const encode = KPPrintPng.encode;
        KPPrintPng.encode = (canvas, dpi) => new Promise((resolve, reject) => { window.finishHeldPrint = () => encode(canvas, dpi).then(resolve, reject); });
      });
      const count = downloads.length; await page.locator('#save').click();
      await page.waitForFunction(() => !!window.finishHeldPrint); await page.locator('#caption').fill('Changed after approval');
      await page.evaluate(() => finishHeldPrint());
      await page.waitForFunction(() => document.getElementById('status').textContent.includes('changed'));
      assert.equal(downloads.length, count, 'A changed crop cannot download using stale approval');
      assert(await page.locator('#save').isDisabled());

      await page.reload(); await page.locator('#product').selectOption('SL-810-YOS');
      await page.locator('#preview').waitFor({ state: 'visible' });
      assert(await page.locator('#file').isDisabled()); assert(await page.locator('#orientation').isDisabled());
      assert.equal(await page.locator('#orientation').inputValue(), 'landscape');
      assert.match(await page.locator('#status').textContent(), /5775 × 4575 px at 600 DPI/);
      await page.locator('#width').fill('6'); await page.locator('#height').fill('4');
      await download(page, context, downloads, engine, 'park-landscape-6x4', 6, 4);

      await page.locator('#product').selectOption('SL-810');
      await page.locator('#file').setInputFiles(await fixture(page, 600, 900));
      await page.locator('#width').fill('4'); await page.locator('#height').fill('6');
      await page.locator('#zoom').fill('200');
      assert.match(await page.locator('#status').textContent(), /at 600 DPI\. Source photo: 75 PPI at this crop\. This crop has limited detail/);
      await page.locator('#clear').click(); assert(await page.locator('#preview').isHidden()); assert.equal(await page.locator('#file').inputValue(), '');
      await page.goto(base + 'instore/slate.html?kiosk=1');
      assert(await page.locator('#file').isDisabled()); assert(await page.locator('#job').evaluate(e => e.disabled));
      assert(await page.locator('#save').isDisabled());
      assert.deepEqual(errors, []); assert.deepEqual(posts, []); assert.equal(popups.length, 0);
      record(engine, 'source PPI, approval, cleanup, kiosk block and no uploads', { errors, posts, popups: popups.length });
      await context.close();
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
