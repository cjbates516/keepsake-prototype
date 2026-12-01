const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, webkit } = require(process.env.KP_PLAYWRIGHT || '../../../playwright/node_modules/playwright-core');

const base = (process.env.KP_BASE || 'http://127.0.0.1:19047/').replace(/\/?$/, '/');
const out = process.env.KP_SHOTS || '../collaboration/confetti-picker-20261201/local';
const canonical = 'kp-confetti-party.png';
const legacy = ['kp-ocean-confetti.png', 'kp-pastel-confetti.png', 'kp-jewel-confetti.png'];
const family = [canonical, ...legacy];
const choices = [
  { id: 'original', name: 'Confetti Party' },
  { id: 'c1', name: 'Ocean Confetti' },
  { id: 'c2', name: 'Pastel Confetti' },
  { id: 'c3', name: 'Jewel Confetti' }
];
const model = 'iPhone 18 Pro';
const modelSlug = 'iphone-18-pro';
const store = 'West Chester, PA';
const rims = ['Smoke Frost', 'Clear Frost'];
const results = [];
fs.mkdirSync(out, { recursive: true });

function familySelector(className) {
  return family.map(file => `${className}[data-file="${file}"]`).join(',');
}

async function oneCard(page, className) {
  const card = page.locator(`${className}[data-file="${canonical}"]`);
  await card.waitFor();
  assert.equal(await page.locator(familySelector(className)).count(), 1, 'Confetti must have one browsable family card');
  assert.match(await card.innerText(), /Confetti Paint/);
  return card;
}

async function thumbnailEvidence(page, selector) {
  await page.waitForFunction(selector => {
    const images = [...document.querySelectorAll(selector)];
    return images.length === 4 && images.every(im => im.complete && im.naturalWidth > 0);
  }, selector);
  const evidence = await page.locator(selector).evaluateAll(images => images.map(im => {
    const box = im.getBoundingClientRect();
    const canvas = document.createElement('canvas');
    canvas.width = 32; canvas.height = 48;
    canvas.getContext('2d').drawImage(im, 0, 0, 32, 48);
    return { width: im.naturalWidth, height: im.naturalHeight, displayedWidth: box.width,
      displayedHeight: box.height, dpr: devicePixelRatio, pixels: canvas.toDataURL() };
  }));
  assert.equal(new Set(evidence.map(im => im.pixels)).size, 4, 'Every Confetti color must have distinct thumbnail pixels');
  for (const im of evidence) {
    assert.equal(im.dpr, 2, 'Exercise retina thumbnail sizing');
    assert(im.displayedWidth > 0 && im.displayedHeight > 0, 'Color thumbnails must be visible');
    assert(im.width >= Math.ceil(im.displayedWidth * im.dpr) && im.height >= Math.ceil(im.displayedHeight * im.dpr),
      `Thumbnail ${im.width}×${im.height} is undersized for ${im.displayedWidth}×${im.displayedHeight} CSS pixels at DPR ${im.dpr}`);
  }
  return evidence.map(({ pixels, ...dimensions }) => dimensions);
}

async function galleryLook(page, card, id) {
  await card.locator(`[data-look="${id}"]`).click();
  await page.waitForFunction(({ file, id }) => {
    const canvas = document.querySelector(`.kpCard[data-file="${file}"] canvas`);
    return canvas?.dataset.renderedPreview && JSON.parse(canvas.dataset.renderedPreview)[3] === id;
  }, { file: canonical, id });
  assert.equal(await card.locator(`[data-look="${id}"]`).getAttribute('aria-pressed'), 'true');
  assert.equal(await card.locator('.artwork-thumb[aria-pressed="true"]').count(), 1);
  for (const href of await card.locator('a[href*="customizer.html"]').evaluateAll(links => links.map(a => a.href))) {
    const url = new URL(href);
    assert.equal(url.searchParams.get('design'), canonical);
    assert.equal(url.searchParams.get('colorway'), id, 'Customizer link must track selected color');
    if (url.searchParams.has('model')) assert.equal(url.searchParams.get('model'), modelSlug);
  }
  return card.locator('canvas').evaluate(canvas => canvas.toDataURL());
}

async function editorReady(page) {
  await page.waitForFunction(() => window.KPStudioCore?.info().previewReady && !KPStudioCore.info().issue &&
    !__kp.state.libraryLoading && !__kp.state.photoImg?.__kpIsThumb);
}

async function kioskReady(page, colorway) {
  await page.waitForFunction(colorway => {
    const im = document.getElementById('pv');
    return (!colorway || __kpInStore.state.colorway === colorway) &&
      !document.getElementById('showBtn').disabled && !document.getElementById('previewStatus').textContent &&
      im.complete && im.naturalWidth > 0;
  }, colorway);
}

async function assertSelection(page, file, colorway, rim) {
  await editorReady(page);
  const selected = await page.evaluate(() => ({ file: __kp.state.photoImg.__kpDesignFile,
    colorway: __kp.state.variant, model: KPStudioCore.info().model,
    caseType: KPStudioCore.info().caseType, rim: KPStudioCore.info().rim }));
  assert.deepEqual(selected, { file, colorway, model, caseType: 'Rated Case', rim });
}

async function reopen(page, code, file, colorway, rim) {
  await page.goto(base + 'instore/find.html?code=' + encodeURIComponent(code));
  await page.waitForFunction(() => document.getElementById('rimg').naturalWidth > 0);
  await page.locator('#ropen').click();
  await assertSelection(page, file, colorway, rim);
}

async function gallery(page, engine) {
  await page.goto(base + 'gallery.html?cat=Paint%20Party');
  let card = await oneCard(page, '.kpCard');
  await card.scrollIntoViewIfNeeded();
  assert.deepEqual(await card.locator('.artwork-thumb').evaluateAll(buttons => buttons.map(b => ({
    id: b.dataset.look, name: b.querySelector('span').textContent
  }))), choices);
  const thumbnails = await thumbnailEvidence(page, `.kpCard[data-file="${canonical}"] .artwork-thumb img`);
  const previews = [];
  for (const choice of choices) previews.push(await galleryLook(page, card, choice.id));
  assert.equal(new Set(previews).size, 4, 'All four colors must produce different case previews');
  await card.screenshot({ path: path.join(out, `${engine}-mobile-confetti-card.png`) });

  // Search aliases should find the canonical family without reintroducing old cards.
  for (const query of ['Confetti', 'Pastel Confetti', 'Jewel Confetti']) {
    await page.locator('#wizSearch').fill(query);
    await page.waitForFunction(query => new URL(location.href).searchParams.get('q') === query.toLowerCase(), query);
    await oneCard(page, '.kpCard');
  }

  // Pick the phone through the gallery's drawer; preserve the selected artwork.
  card = await oneCard(page, '.kpCard');
  await galleryLook(page, card, 'c2');
  await card.locator('a[data-pick-model]').last().click();
  await page.locator('#galleryPhoneSeries [data-series="iPhone 18 series"]').click();
  await page.locator('#galleryPhoneSeries [data-series-model="iPhone 18 Pro"]').click();
  await editorReady(page);
  assert.equal(await page.evaluate(() => KPStudioCore.info().model), model);
  assert.equal(await page.evaluate(() => __kp.state.variant), 'c2');

  // Enter from the selected-phone gallery for each rim and follow the real counter flow.
  for (const [index, rim] of rims.entries()) {
    const colorway = index ? 'c3' : 'c1';
    await page.goto(base + 'gallery.html?' + new URLSearchParams({ device: modelSlug, cat: 'Paint Party', q: 'Confetti' }));
    card = await oneCard(page, '.kpCard');
    await card.scrollIntoViewIfNeeded();
    await thumbnailEvidence(page, `.kpCard[data-file="${canonical}"] .artwork-thumb img`);
    await galleryLook(page, card, colorway);
    await card.locator('.h-makeone').click();
    await editorReady(page);
    await page.locator('[data-tool="phone"]').click();
    await page.locator(`.studio-rim-chip:has(input[value="${rim}"])`).click();
    assert(await page.locator(`input[name="studioRim"][value="${rim}"]`).isChecked());
    await page.locator('#studioDone').click();
    await assertSelection(page, canonical, colorway, rim);
    await page.locator('#studioNext').click();
    await page.locator('#studioNext').click();
    if (!await page.locator('#storeChips').isVisible()) await page.locator('#studioStorePicker summary').click();
    await page.locator(`#storeChips [data-s="${store}"]`).click();
    await page.locator('#studioNext').click();
    await page.locator('#counterReview[open]').waitFor();
    await page.waitForFunction(() => document.getElementById('reviewCode').textContent.startsWith('Pick code'));
    const code = (await page.locator('#reviewCode').innerText()).replace('Pick code · ', '').trim();
    assert(code.includes(colorway.toUpperCase()), 'Counter code must include the chosen color');
    await page.screenshot({ path: path.join(out, `${engine}-mobile-${rim.split(' ')[0]}-counter.png`) });
    await reopen(page, code, canonical, colorway, rim);
    results.push({ engine, path: 'gallery → customizer → counter → reopen', model, colorway, rim, code });
    console.log('PASS', engine, 'mobile gallery/counter/reopen', rim, colorway);
  }
  results.push({ engine, path: 'gallery family/search/thumbnail checks', thumbnails });
}

async function kiosk(page, engine) {
  for (const [index, rim] of rims.entries()) {
    await page.goto(base + 'instore/?store=' + encodeURIComponent(store));
    await page.locator('#phones [data-series="iPhone 18 series"]').click();
    await page.locator('#phones [data-series-model="iPhone 18 Pro"]').click();
    await page.locator('#chips button').filter({ hasText: 'Paint Party' }).click();
    await oneCard(page, '.tile');
    for (const query of ['Confetti', 'Pastel Confetti', 'Jewel Confetti']) {
      const previousCard = await page.locator(`.tile[data-file="${canonical}"]`).elementHandle();
      await page.locator('#designSearch').fill(query);
      await page.waitForFunction(previousCard => !previousCard.isConnected, previousCard);
      await previousCard.dispose();
      await oneCard(page, '.tile');
    }
    await page.locator(`.tile[data-file="${canonical}"] .tname`).click();
    await kioskReady(page);
    assert.deepEqual(await page.locator('#colorwayButtons button').evaluateAll(buttons => buttons.map(b => ({
      id: b.dataset.colorway, name: b.textContent.trim()
    }))), choices);
    await thumbnailEvidence(page, '#colorwayButtons img');
    const previews = [];
    for (const choice of choices) {
      await page.locator(`#colorwayButtons [data-colorway="${choice.id}"]`).click();
      await kioskReady(page, choice.id);
      assert.equal(await page.locator(`#colorwayButtons [data-colorway="${choice.id}"]`).getAttribute('aria-pressed'), 'true');
      previews.push(await page.locator('#pv').evaluate(im => {
        const canvas = document.createElement('canvas'); canvas.width = 120; canvas.height = 144;
        canvas.getContext('2d').drawImage(im, 0, 0, 120, 144); return canvas.toDataURL();
      }));
    }
    assert.equal(new Set(previews).size, 4, 'Kiosk colors must produce four different previews');
    const colorway = index ? 'c2' : 'c3';
    await page.locator(`#colorwayButtons [data-colorway="${colorway}"]`).click();
    await page.locator(`#kioskRims [data-rim="${rim}"]`).click();
    await kioskReady(page, colorway);
    await page.locator('#showBtn').click();
    const code = (await page.locator('#code').innerText()).trim();
    assert(code.includes(colorway.toUpperCase()), 'Kiosk counter code must include the chosen color');
    assert(code.endsWith(rim === 'Smoke Frost' ? '-FS' : '-FC'), 'Kiosk counter code must include the chosen rim');
    await page.screenshot({ path: path.join(out, `${engine}-kiosk-${rim.split(' ')[0]}-counter.png`) });
    await reopen(page, code, canonical, colorway, rim);
    results.push({ engine, path: 'kiosk → counter → reopen', model, colorway, rim, code });
    console.log('PASS', engine, 'kiosk/counter/reopen', rim, colorway);
  }
}

async function desktop(page, engine) {
  const url = base + 'gallery.html?' + new URLSearchParams({ device: modelSlug, cat: 'Paint Party', q: 'Confetti' });
  const selector = `.kpCard[data-file="${canonical}"] .artwork-thumb img`;
  await page.goto(url);
  let card = await oneCard(page, '.kpCard');
  await card.scrollIntoViewIfNeeded();
  const desktopThumbnails = await thumbnailEvidence(page, selector);
  await page.screenshot({ path: path.join(out, `${engine}-desktop-confetti.png`) });

  // Load at phone width, then enlarge the same document. Lazy thumbnail caches
  // must refresh after layout changes instead of stretching their first raster.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  card = await oneCard(page, '.kpCard');
  await card.scrollIntoViewIfNeeded();
  const phoneThumbnails = await thumbnailEvidence(page, selector);
  const selectedPreview = await galleryLook(page, card, 'c2');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await card.scrollIntoViewIfNeeded();
  await page.waitForFunction(selector => [...document.querySelectorAll(selector)].every(im => {
    const box = im.getBoundingClientRect();
    return im.complete && im.naturalWidth >= Math.ceil(box.width * devicePixelRatio) &&
      im.naturalHeight >= Math.ceil(box.height * devicePixelRatio);
  }), selector);
  const resizedThumbnails = await thumbnailEvidence(page, selector);
  assert.equal(await card.locator('[data-look="c2"]').getAttribute('aria-pressed'), 'true', 'Resizing must preserve selected color');
  assert.equal(new URL(await card.locator('.h-makeone').getAttribute('href'), base).searchParams.get('colorway'), 'c2');
  assert.equal(await card.locator('canvas').evaluate(canvas => canvas.toDataURL()), selectedPreview, 'Resizing must preserve the selected case preview');
  await page.screenshot({ path: path.join(out, `${engine}-desktop-resized-confetti.png`) });
  results.push({ engine, path: 'desktop / phone → desktop without reload', colorway: 'c2', desktopThumbnails, phoneThumbnails, resizedThumbnails });
}

(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const [name, viewport] of [['mobile', { width: 390, height: 844 }], ['kiosk', { width: 1024, height: 768 }], ['desktop', { width: 1440, height: 1000 }]]) {
        if (process.env.KP_SCENARIO && process.env.KP_SCENARIO !== name) continue;
        const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: name === 'mobile',
          hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
        const page = await context.newPage();
        page.setDefaultTimeout(30000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        try {
          if (name === 'mobile') await gallery(page, engine.name());
          else if (name === 'kiosk') {
            await kiosk(page, engine.name());
            for (const [index, file] of legacy.entries()) {
              const rim = rims[index % rims.length];
              await page.goto(base + 'customizer.html?' + new URLSearchParams({ model: modelSlug, design: file, case: 'rated', rim }));
              await assertSelection(page, file, 'original', rim);
              results.push({ engine: engine.name(), path: 'legacy direct link', file, rim });
            }
          } else await desktop(page, engine.name());
          assert.deepEqual(errors, [], 'Unexpected browser errors');
          console.log('PASS', engine.name(), name, name === 'desktop'
            ? 'retina thumbnails and selected color survive phone → desktop resize'
            : 'Confetti family, colors, retina thumbnails and counter handoffs');
        } catch (error) {
          await page.screenshot({ path: path.join(out, `${engine.name()}-${name}-failure.png`), fullPage: true }).catch(() => {});
          console.error('FAILED', engine.name(), name, page.url());
          throw error;
        } finally { await context.close(); }
      }
    } finally { await browser.close(); }
  }
  const resultFile = process.env.KP_SCENARIO ? process.env.KP_SCENARIO + '-results.json' : 'results.json';
  fs.writeFileSync(path.join(out, resultFile), JSON.stringify(results, null, 2) + '\n');
})().catch(error => { console.error(error); process.exitCode = 1; });
