/* Actual staff downloads for Corey's approved iPhone 18 Pro frost blank.
   KP_BASE=http://127.0.0.1:19152/ KP_SHOTS=../collaboration/frost-print-approval-20261201/local600 node tools/tests/frost_print_approval.cjs
   Software evidence only: preserves the existing shared 17/18 Pro geometry. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require(process.env.KP_PLAYWRIGHT || '../../../playwright/node_modules/playwright-core');
const base = (process.env.KP_BASE || 'http://127.0.0.1:19152/').replace(/\/?$/, '/');
const out = path.resolve(process.env.KP_SHOTS || '../collaboration/frost-print-approval-20261201/local600');
const results = [];
fs.mkdirSync(out, { recursive: true });
function record(engine, scenario, evidence) {
  results.push({ engine, scenario, ...evidence });
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
  console.log('PASS', engine, scenario);
}
function link({ model = 'iphone-18-pro', rim = 'Smoke Frost', colorway = 'original', artwork = true } = {}) {
  const q = new URLSearchParams({ staff: '1', model, case: 'rated', rim, colorway });
  if (artwork) q.set('design', 'kp-confetti-party.png');
  return base + 'customizer.html?' + q;
}
function pngInfo(bytes) {
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const info = { density: [], chunks: [] };
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset), type = bytes.toString('ascii', offset + 4, offset + 8);
    assert(offset + length + 12 <= bytes.length, 'Complete PNG chunk');
    info.chunks.push(type);
    if (type === 'IHDR') {
      info.width = bytes.readUInt32BE(offset + 8); info.height = bytes.readUInt32BE(offset + 12);
      info.colorType = bytes[offset + 17];
    }
    if (type === 'pHYs') info.density.push([bytes.readUInt32BE(offset + 8), bytes.readUInt32BE(offset + 12), bytes[offset + 16]]);
    offset += length + 12;
  }
  return info;
}
async function ready(page) {
  await page.waitForFunction(() => window.__kp && window.KPStudioCore?.info().previewReady && !__kp.printIssue(), null, { timeout: 30000 });
  await page.locator('#spDownload:not([disabled])').waitFor({ timeout: 15000 });
}
async function pixelEvidence(page, bytes) {
  return page.evaluate(async dataUrl => {
    const im = new Image(); im.src = dataUrl; await im.decode();
    const canvas = document.createElement('canvas'); canvas.width = im.naturalWidth; canvas.height = im.naturalHeight;
    const ctx = canvas.getContext('2d'); ctx.drawImage(im, 0, 0);
    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const alpha = new Uint8Array(canvas.width * canvas.height);
    let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0, visible = 0;
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = rgba[i * 4 + 3];
      if (alpha[i]) { const x = i % canvas.width, y = Math.floor(i / canvas.width); visible++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    }
    const digest = async data => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(x => x.toString(16).padStart(2, '0')).join('');
    const rendering = await new Promise(resolve => __kp.buildPrint(resolve));
    const renderRgba = rendering.getContext('2d').getImageData(0, 0, rendering.width, rendering.height).data;
    const renderAlpha = new Uint8Array(alpha.length);
    for (let i = 0; i < renderAlpha.length; i++) renderAlpha[i] = renderRgba[i * 4 + 3];
    return { rgbaHash: await digest(rgba), alphaHash: await digest(alpha), renderAlphaHash: await digest(renderAlpha), visible,
      inkBounds: { minX, minY, maxX, maxY }, topLeftAlpha: alpha[0], topCameraAlpha: alpha[100 * canvas.width + Math.floor(canvas.width / 2)],
      centerPanelAlpha: alpha[Math.floor(canvas.height * .7) * canvas.width + Math.floor(canvas.width / 2)] };
  }, 'data:image/png;base64,' + bytes.toString('base64'));
}
async function compareRimPixels(page, first, second) {
  return page.evaluate(async urls => {
    async function pixels(url) {
      const im = new Image(); im.src = url; await im.decode();
      const canvas = document.createElement('canvas'); canvas.width = im.naturalWidth; canvas.height = im.naturalHeight;
      const ctx = canvas.getContext('2d'); ctx.drawImage(im, 0, 0);
      return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    }
    const a = await pixels(urls[0]), b = await pixels(urls[1]);
    let maxRgbDifference = 0, alphaDifferences = 0, changedPixels = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
      maxRgbDifference = Math.max(maxRgbDifference, d); if (d) changedPixels++;
      if (a[i + 3] !== b[i + 3]) alphaDifferences++;
    }
    return { maxRgbDifference, alphaDifferences, changedPixels };
  }, [first, second].map(bytes => 'data:image/png;base64,' + bytes.toString('base64')));
}
async function blocked(page, label) {
  await page.waitForFunction(() => !!window.__kp?.staffPrintIssue());
  await page.waitForFunction(() => document.getElementById('spDownload').disabled);
  const evidence = await page.evaluate(() => ({ issue: __kp.staffPrintIssue(), buildResult: __kp.buildPrint(() => { window.__unexpectedPrint = true; }, { staff: true }), built: !!window.__unexpectedPrint }));
  assert(evidence.issue, label + ' has explanatory status');
  assert.equal(evidence.buildResult, false, label + ' blocks direct staff export too');
  assert.equal(evidence.built, false, label + ' must not hand over a canvas');
  return evidence;
}

(async () => {
  for (const [engine, browserType] of Object.entries({ chromium, webkit }).filter(([name]) => !process.env.KP_ENGINES || process.env.KP_ENGINES.split(',').includes(name))) {
    const browser = await browserType.launch();
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true, serviceWorkers: 'block' });
    const page = await context.newPage(), errors = [], downloads = [], popups = [];
    page.setDefaultTimeout(20000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('download', d => downloads.push(d));
    page.on('popup', p => popups.push(p));
    try {
      const variants = new Map(), rimReferences = new Map();
      for (const rim of ['Smoke Frost', 'Clear Frost']) {
        for (const colorway of ['original', 'c1', 'c2', 'c3']) {
          await page.goto(link({ rim, colorway })); await ready(page);
          assert.equal(await page.evaluate(() => __kp.state.model), 'iPhone 18 Pro');
          assert.equal(await page.evaluate(() => KPStudioCore.info().rim), rim);
          assert.equal(await page.evaluate(() => __kp.state.variant), colorway);
          const before = { pages: context.pages().length, url: page.url(), downloads: downloads.length };
          const event = page.waitForEvent('download'); await page.locator('#spDownload').click(); const download = await event;
          assert.equal(await download.failure(), null);
          const filename = download.suggestedFilename();
          assert.match(filename, /iPhone18Pro.*rated.*1692x3558-600dpi.*kp-confetti-party/);
          assert(filename.endsWith('-' + colorway + '.png'));
          const saved = path.join(out, `${engine}-${rim.split(' ')[0]}-${colorway}.png`); await download.saveAs(saved);
          const bytes = fs.readFileSync(saved), info = pngInfo(bytes), pixels = await pixelEvidence(page, bytes);
          assert.deepEqual([info.width, info.height], [1764, 3630]);
          assert.deepEqual(info.density, [[23622, 23622, 1]], 'Exactly one 600 DPI density chunk');
          const spec = await page.evaluate(() => __kp.printSpec());
          assert.equal(spec.dpi, 600); assert.equal(spec.w, info.width); assert.equal(spec.h, info.height);
          assert.equal(info.width / spec.dpi, 882 / 300, 'Export width in inches stays unchanged');
          assert.equal(info.height / spec.dpi, 1815 / 300, 'Export height in inches stays unchanged');
          assert.equal(info.colorType, 6, 'RGBA transparency preserved');
          assert.equal(pixels.alphaHash, pixels.renderAlphaHash, 'Actual downloaded alpha equals existing renderer');
          assert.equal(pixels.topLeftAlpha, 0); assert.equal(pixels.topCameraAlpha, 0); assert.equal(pixels.centerPanelAlpha, 255);
          assert(pixels.visible > 1600000, 'Substantial full panel artwork, not an empty export');
          assert(pixels.inkBounds.minY > 400, 'Camera/header area contains no baked-in phone');
          assert.equal(context.pages().length, before.pages, 'Download does not open another tab');
          assert.equal(popups.length, 0, 'Download has no popup');
          assert.equal(page.url(), before.url, 'Download does not navigate the print workspace');
          assert.equal(downloads.length, before.downloads + 1, 'One click yields exactly one download');
          assert.equal(await page.evaluate(() => KP_CONFIG.IN_STORE_ONLY), true);
          assert.equal(await page.evaluate(() => KP_CONFIG.ORDERS_ENDPOINT), '');
          let rimComparison;
          if (rim === 'Smoke Frost') { variants.set(colorway, pixels.rgbaHash); rimReferences.set(colorway, { bytes, hash: pixels.rgbaHash }); }
          else {
            const reference = rimReferences.get(colorway);
            rimComparison = pixels.rgbaHash === reference.hash ? { maxRgbDifference: 0, alphaDifferences: 0, changedPixels: 0 } : await compareRimPixels(page, reference.bytes, bytes);
            assert.equal(rimComparison.alphaDifferences, 0, 'Rim choice never changes the printable shape');
            // WebKit can round source-image interpolation one channel level differently between page loads.
            assert(rimComparison.maxRgbDifference <= (engine === 'webkit' ? 1 : 0), 'Rim shell is never baked into production artwork');
          }
          record(engine, `download ${rim} ${colorway}`, { filename, file: saved, bytes: bytes.length, spec, info, pixels, rimComparison });
          if (colorway === 'original') await page.screenshot({ path: path.join(out, `${engine}-${rim.split(' ')[0]}-workspace.png`), fullPage: true });
        }
      }
      assert.equal(new Set(variants.values()).size, 4, 'All four confetti colors produce distinct print pixels');

      // The older link is hidden by the current UI. Activate its wired click handler without unhiding it for customers.
      const legacyUrl = new URL(link()); legacyUrl.searchParams.delete('staff'); legacyUrl.searchParams.set('cal', '1');
      await page.goto(legacyUrl.href);
      await page.waitForFunction(() => window.__kp && !__kp.staffPrintIssue());
      const legacyBefore = { url: page.url(), pages: context.pages().length, downloads: downloads.length };
      const [legacyDownload] = await Promise.all([page.waitForEvent('download'), page.locator('#exportLink').evaluate(e => e.click())]);
      assert.equal(await legacyDownload.failure(), null);
      const legacyPath = path.join(out, `${engine}-legacy-original.png`); await legacyDownload.saveAs(legacyPath);
      const legacyInfo = pngInfo(fs.readFileSync(legacyPath));
      assert.deepEqual([legacyInfo.width, legacyInfo.height], [1764, 3630]);
      assert.deepEqual(legacyInfo.density, [[23622, 23622, 1]]);
      assert.equal(downloads.length, legacyBefore.downloads + 1); assert.equal(context.pages().length, legacyBefore.pages);
      assert.equal(popups.length, 0); assert.equal(page.url(), legacyBefore.url);
      record(engine, 'legacy export link downloads without another tab', { filename: legacyDownload.suggestedFilename(), info: legacyInfo });

      await page.goto(link({ model: 'iphone-18-pro-max' })); await page.waitForFunction(() => window.__kp && !__kp.printIssue());
      record(engine, 'unapproved model remains blocked', await blocked(page, '18 Pro Max'));
      await page.goto(link({ artwork: false })); await page.waitForFunction(() => window.__kp);
      record(engine, 'empty artwork remains blocked', await blocked(page, 'Empty artwork'));
      await page.goto(link()); await ready(page);
      for (const key of ['fullFailed', 'libraryLoading']) {
        await page.evaluate(key => { __kp.state[key] = true; }, key);
        record(engine, `${key} remains blocked`, await blocked(page, key));
        await page.evaluate(key => { __kp.state[key] = false; }, key); await ready(page);
      }
      await page.evaluate(() => { __kp.state.photoImg.__kpIsThumb = true; });
      record(engine, 'thumbnail cannot print', await blocked(page, 'Thumbnail'));
      await page.evaluate(() => { delete __kp.state.photoImg.__kpIsThumb; }); await ready(page);
      await page.evaluate(() => { KP_CONFIG.RATED_PRINT_READY = false; });
      record(engine, 'master print switch remains effective', await blocked(page, 'Master switch'));
      await page.evaluate(() => { KP_CONFIG.RATED_PRINT_READY = true; }); await ready(page);
      for (const field of ['mask', 'pxW', 'rims']) {
        await page.evaluate(field => {
          const a = KP_CONFIG.RATED_PRINT_APPROVALS['iPhone 18 Pro']; window.__savedApprovalField = a[field];
          a[field] = field === 'mask' ? 'wrong-mask.png' : field === 'pxW' ? a[field] + 1 : [];
        }, field);
        record(engine, `${field} approval mismatch blocks export`, await blocked(page, field));
        await page.evaluate(field => { KP_CONFIG.RATED_PRINT_APPROVALS['iPhone 18 Pro'][field] = window.__savedApprovalField; }, field); await ready(page);
      }
      for (const change of ['rim', 'model']) {
        await page.goto(link()); await ready(page);
        await page.evaluate(() => {
          const original = KPPrintPng.encode; KPPrintPng.encode = canvas => new Promise((resolve, reject) => {
            window.__finishHeldPrint = () => original(canvas).then(resolve, reject);
          });
        });
        const before = downloads.length;
        await page.locator('#spDownload').click(); await page.waitForFunction(() => !!window.__finishHeldPrint);
        if (change === 'rim') {
          await page.evaluate(() => KPStudioCore.setRim('Clear Frost'));
          await page.waitForFunction(() => KPStudioCore.info().rim === 'Clear Frost');
        } else {
          await page.locator('#modelSel').selectOption('iPhone 18 Pro Max', { force: true });
          await page.waitForFunction(() => __kp.state.model === 'iPhone 18 Pro Max');
        }
        await page.evaluate(() => __finishHeldPrint());
        await page.waitForFunction(() => !document.getElementById('spStatus').textContent.includes('Preparing your print'));
        await page.waitForTimeout(600);
        assert.equal(downloads.length, before, `Changing ${change} during encoding cancels old print`);
        if (change === 'rim') assert.match(await page.locator('#spStatus').textContent(), /Artwork changed/);
        else assert(await page.evaluate(() => !!__kp.staffPrintIssue()));
        record(engine, `pending ${change} change cancels download`, { status: await page.locator('#spStatus').textContent() });
      }
      assert.deepEqual(errors, []); record(engine, 'no unhandled browser errors', { errors });
    } catch (error) {
      await page.screenshot({ path: path.join(out, `${engine}-failure.png`), fullPage: true }).catch(() => {});
      fs.writeFileSync(path.join(out, `${engine}-failure.txt`), String(error.stack || error));
      throw error;
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
