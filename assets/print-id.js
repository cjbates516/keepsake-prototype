/* Searchable artwork IDs share the existing kiosk registry and frozen colorway codes.
   These identify artwork in Drive, not a phone-sized export or a customer order. */
(function () {
  'use strict';
  var scriptURL = document.currentScript && document.currentScript.src;
  var pending, loaded = false, designs = new Map(), registry = {}, duplicateCodes = new Set();

  function registeredCode(entry) {
    if (!entry || !/^[A-Z0-9]{3}$/.test(entry.c) || !Number.isInteger(entry.n) || entry.n < 1 || entry.n > 9999) return null;
    return entry.c + '-' + String(entry.n).padStart(3, '0');
  }
  function readJSON(url) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null, timer;
    var request = fetch(url.href, {cache:'no-cache', credentials:'same-origin', ...(controller ? {signal:controller.signal} : {})}).then(function (response) {
      if (!response.ok) throw new Error('Print ID registry unavailable');
      return response.json();
    });
    var timeout = new Promise(function (_, reject) {
      timer = setTimeout(function () { if (controller) controller.abort(); reject(new Error('Print ID lookup timed out')); }, 12000);
    });
    return Promise.race([request, timeout]).finally(function () { clearTimeout(timer); });
  }
  function ready() {
    if (pending) return pending;
    if (!scriptURL) return (pending = Promise.resolve(false));
    pending = Promise.all([
      readJSON(new URL('designs/designs.json', scriptURL)),
      readJSON(new URL('../instore/codes.json', scriptURL))
    ]).then(function (data) {
      if (!Array.isArray(data[0]) || !data[1] || !data[1].codes || typeof data[1].codes !== 'object' || Array.isArray(data[1].codes)) throw new Error('Invalid Print ID registry');
      var next = new Map(), seen = new Set(), duplicate = new Set();
      data[0].forEach(function (design) {
        if (!design || typeof design.file !== 'string' || typeof design.title !== 'string' || next.has(design.file)) throw new Error('Invalid design catalog');
        next.set(design.file, design);
      });
      Object.values(data[1].codes).forEach(function (entry) {
        var code = registeredCode(entry);
        if (code) { if (seen.has(code)) duplicate.add(code); seen.add(code); }
      });
      designs = next; registry = data[1].codes; duplicateCodes = duplicate; loaded = true;
      return true;
    }).catch(function () { loaded = false; return false; });
    return pending;
  }
  function choices(file) {
    if (!window.KPDesignColorways || typeof window.KPDesignColorways.choicesFor !== 'function') return [];
    return window.KPDesignColorways.choicesFor({__kpDesignFile:file});
  }
  function selectedChoice(file, colorway) {
    return choices(file).find(function (choice) { return choice.id === colorway && Number.isInteger(choice.code) && choice.code >= 0 && choice.code <= 6; }) || null;
  }
  // Legacy browse aliases can have different palette orders. Match the actual authored
  // asset to the parent palette; never copy a C-number or infer the match from a label.
  function artworkKey(file, choice) {
    var profile = window.KPDesignColorways.profile({__kpDesignFile:file});
    if (!profile || profile.method !== 'assets') return null;
    var asset = choice.code === 0 ? file : profile.variants && profile.variants[choice.code - 1];
    return typeof asset === 'string' ? asset.replace(/\.(?:png|webp|jpe?g)$/i, '') : null;
  }
  function get(file, colorway) {
    if (!loaded || typeof file !== 'string' || !file) return null;
    colorway = colorway === undefined ? 'original' : colorway;
    var design = designs.get(file), choice = selectedChoice(file, colorway), visited = new Set();
    if (!design || !choice) return null;
    while (design.browse_alias_of) {
      if (visited.has(design.file)) return null;
      visited.add(design.file);
      var parent = designs.get(design.browse_alias_of), key = artworkKey(design.file, choice);
      if (!parent || !key) return null;
      var matches = choices(parent.file).filter(function (option) { return artworkKey(parent.file, option) === key; });
      if (matches.length !== 1) return null;
      design = parent; choice = matches[0];
    }
    if (design.hidden || design.active === false || !Object.prototype.hasOwnProperty.call(registry, design.file)) return null;
    var base = registeredCode(registry[design.file]);
    if (!base || duplicateCodes.has(base)) return null;
    return {code:base + (choice.code ? '-C' + choice.code : ''), title:design.title, color:choice.name, file:design.file, variant:choice.id, kind:'case'};
  }
  function getSlate(product) {
    if (!product || typeof product.code !== 'string' || !product.artwork || !window.KPSlates || !window.KPSlates.products) return null;
    var verified = Object.values(window.KPSlates.products).find(function (item) { return item.code === product.code && item.artwork && item.artwork === product.artwork; });
    if (!verified || !/^SL-[A-Z0-9]+-[A-Z0-9]+$/.test(verified.code)) return null;
    return {code:verified.code, title:verified.label, color:'Original', file:verified.artwork, kind:'slate'};
  }
  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (ch) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]; });
  }
  function row(info) {
    if (!info) return '';
    var code = escape(info.code);
    return '<div class="kp-print-id"><span class="kp-print-id-label">Print ID</span><code tabindex="0" aria-label="Print ID ' + code + '">' + code + '</code><button type="button" data-kp-print-copy aria-label="Copy Print ID ' + code + '">Copy</button><span class="kp-print-id-status" role="status" aria-live="polite"></span></div>';
  }
  function markup(file, colorway) { return row(get(file, colorway)); }
  function markupSlate(product) { return row(getSlate(product)); }
  function refresh(container, file, colorway) {
    var info = get(file, colorway);
    if (container) container.innerHTML = row(info);
    return info;
  }
  function refreshSlate(container, product) {
    var info = getSlate(product);
    if (container) container.innerHTML = row(info);
    return info;
  }
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('[data-kp-print-copy]');
    if (!button) return;
    var host = button.closest('.kp-print-id'), codeNode = host && host.querySelector('code'), status = host && host.querySelector('.kp-print-id-status');
    if (!codeNode || !status) return;
    event.preventDefault(); event.stopPropagation();
    var value = codeNode.textContent;
    function current() { return host.isConnected && codeNode.textContent === value; }
    function manual() {
      if (!current()) return;
      codeNode.focus();
      try { var range = document.createRange(); range.selectNodeContents(codeNode); var selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range); } catch (_) {}
      status.textContent = 'ID selected. Press ⌘/Ctrl+C, or touch and hold to copy.';
    }
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') { manual(); return; }
    try {
      Promise.resolve(navigator.clipboard.writeText(value)).then(function () {
        if (current()) { status.textContent = 'Copied ' + value; button.textContent = 'Copied'; }
      }, manual);
    } catch (_) { manual(); }
  }, true);
  window.KPPrintId = {ready:ready, get:get, markup:markup, refresh:refresh, getSlate:getSlate, markupSlate:markupSlate, refreshSlate:refreshSlate};
}());
