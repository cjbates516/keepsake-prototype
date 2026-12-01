const assert = require('node:assert/strict');
const { chromium, webkit } = require(process.env.PW_CORE || '../../../playwright/node_modules/playwright-core');
const base = (process.env.BASE_URL || 'http://127.0.0.1:19152').replace(/\/$/, '');

(async () => {
  for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await engine.launch();
    try {
      const page = await browser.newPage({ serviceWorkers: 'block' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route(base + '/__colorway-print-test.html', route => route.fulfill({
        contentType: 'text/html', body: '<!doctype html><title>Colorway print resolution</title>'
      }));
      await page.goto(base + '/__colorway-print-test.html');
      await page.addScriptTag({ url: base + '/assets/design-colorways.js' });
      const checks = await page.evaluate(async () => {
        const api = window.KPDesignColorways;
        window.KP_COLORWAY_CATALOG = {};
        const fixtures = [], checks = [];
        const check = (label, condition) => {
          if (!condition) throw new Error(label);
          checks.push(label);
        };
        function fixture(id, width = 1200, height = 600) {
          const canvas = document.createElement('canvas');
          canvas.width = width; canvas.height = height; canvas.__kpDesignFile = id;
          fixtures.push(canvas); return canvas;
        }
        const size = (canvas, w, h) => canvas.width === w && canvas.height === h;
        const pixel = (source, x, y) => {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
          const ctx = canvas.getContext('2d'); ctx.drawImage(source, x, y, 1, 1, 0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data).join(',');
        };

        const original = fixture('raw-photo', 4096, 64);
        check('raw original stays untouched for preview and print', api.source(original, 'original') === original && api.source(original, 'original', 3600) === original);

        const source = fixture('authored');
        const variantPixels = fixture('variant', 4096, 128);
        const ink = variantPixels.getContext('2d');
        ink.fillStyle = '#ff0000'; ink.fillRect(3071, 0, 1, 1);
        ink.fillStyle = '#0000ff'; ink.fillRect(3072, 0, 1, 1);
        const variant = new Image(); variant.src = variantPixels.toDataURL(); await variant.decode();
        source.__kpVariantImages = [variant];
        KP_COLORWAY_CATALOG.authored = { method: 'assets', variantCount: 1, variants: ['variant.png'], variantHashes: ['123456789abc'], colors: [['Blue', '#123456']] };
        check('opaque authored preview retains its existing cap', size(api.source(source, 'c1'), 2048, 64));
        const printVariant = api.source(source, 'c1', 3600);
        check('authored print uses original pixels beyond preview resolution', printVariant === variant && pixel(printVariant, 3071, 0) === '255,0,0,255' && pixel(printVariant, 3072, 0) === '0,0,255,255');
        check('authored original is not resized for print', api.source(source, 'original', 3600) === source);
        KP_COLORWAY_CATALOG.authored.transparentVariants = true;
        check('transparent authored preview remains unchanged', api.source(source, 'c1') === variant);

        const palette = fixture('palette');
        KP_COLORWAY_CATALOG.palette = { method: 'palette', variantCount: 1, colors: [['Blue', '#123456']], background: { transparent: true } };
        check('palette preview retains native-size limit', size(api.source(palette, 'c1'), 1200, 600));
        const printPalette = api.source(palette, 'c1', 3600);
        check('palette print composes background at requested resolution', size(printPalette, 3600, 1800) && pixel(printPalette, 0, 0) === '18,52,86,255');
        check('same print resolution reuses composition', api.source(palette, 'c1', 3600) === printPalette);
        check('changing print resolution invalidates composition cache', size(api.source(palette, 'c1', 4000), 4000, 2000));
        check('returning to preview restores preview dimensions', size(api.source(palette, 'c1'), 1200, 600));

        const poster = fixture('poster');
        KP_COLORWAY_CATALOG.poster = { method: 'palette', caseLayout: 'centered-poster', variantCount: 1, colors: [['Blue', '#123456']], background: { transparent: true, color: [255, 250, 240] } };
        check('poster preview retains existing dimensions', size(api.source(poster, 'original'), 1200, 2400));
        const printPoster = api.source(poster, 'original', 3600);
        check('poster print rerenders at requested dimensions', size(printPoster, 1800, 3600) && pixel(printPoster, 0, 0) === '255,250,240,255');

        const yosemite = fixture('yosemite');
        KP_COLORWAY_CATALOG.yosemite = { method: 'yosemite' };
        check('Yosemite preview retains existing dimensions', size(api.source(yosemite, 'black'), 1000, 2000));
        const printYosemite = api.source(yosemite, 'black', 3600);
        check('Yosemite print rerenders at requested dimensions', size(printYosemite, 1800, 3600) && pixel(printYosemite, 0, 0) === '12,14,16,255');
        check('Yosemite preview cannot reuse the print-sized composition', size(api.source(yosemite, 'black'), 1000, 2000));
        let invalidRejected = false;
        try { api.source(palette, 'c1', Infinity); } catch (_) { invalidRejected = true; }
        check('invalid requested resolution is rejected', invalidRejected);
        api.clear();
        fixtures.forEach(canvas => { canvas.width = canvas.height = 0; });
        return checks;
      });
      assert.equal(errors.length, 0, errors.join('\n'));
      for (const check of checks) console.log('PASS', name, check);
    } finally {
      await browser.close();
    }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
