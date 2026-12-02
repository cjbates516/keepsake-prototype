# Keepsake Printing Co — Prototype

Custom phone case e-commerce prototype. Live site: https://cjbates516.github.io/keepsake-prototype/

- `index.html` — home page (hero, how-it-works, occasions, programs)
- `customizer.html` — phone case customizer and staff print workspace (photo upload, drag/zoom/rotate, print export)
- `checkout / b2b / teachers / account / track / gallery / help` — section pages (in progress)
- `assets/photos/` — case product renders (17 / 17 Air / 17 Pro / 17 Pro Max)
- `assets/masks/` — vector print templates (authoritative customizer geometry)
- `design_handoff/` — full site design references + build spec

## Adding new designs
Drop new pattern images into `~/Desktop/case-photos` on the Mac, then ask Claude to
"sync the designs" — it runs `tools/sync_designs.py` (incremental: content-hash dedupe,
auto-categorize from filename, web-size via sips, regenerate `assets/designs/designs.json`)
and pushes. The Design Library page renders whatever is in the manifest.

## Ordering backend and staff queue (added Oct 2026)

- `assets/kp-config.js` — site config: `ORDERS_ENDPOINT` (Apps Script web app URL), `PRICE` (44.99), `CASE_NAME`.
- `tools/kp-orders-appsscript.js` — the order backend. Paste into a Google Apps Script project, run `setup()` once,
  deploy as a Web app (execute as me, anyone), paste the URL into `kp-config.js`. Orders become rows in the
  "Keepsake Orders" Google Sheet; print files and previews land in Drive, "Keepsake Orders / Print Files";
  files are deleted 90 days after pickup by a daily trigger. The staff PIN prints in the setup log.
- `staff.html` — the print queue for team members (PIN, store filter, New → Printed → Picked Up, print file download).
- `customizer.html` — HEIC converts in the browser (heic2any), photos decode with EXIF rotation applied,
  a green / yellow / red quality light runs after every crop, and "Order" builds the 600 DPI print file,
  assigns a preset (Photo · Graphic · Text · Clear Look) and posts the order. With no endpoint set it falls back
  to a reserve code so the counter can still print from the staff "Download print file" link.
- `window.__kp` — read-only hook for Fit Lab and QA: `__kp.state`, `__kp.dpi()`, `__kp.preset()`, `__kp.buildPrint(cb)`.

## In Store mode (store iPads)

A browse and choose mode for the counter iPad. Customers pick their phone, pick a design, then show a
team member a pick code. No checkout, no uploads, nothing about the customer is collected.

- Open it at `instore/` (live: https://cjbates516.github.io/keepsake-prototype/instore/), or tap the
  In Store button in the site header (shown on iPad and desktop, hidden on phones).
- Three screens: Your phone, Your design (filter chips by collection, plus a Use your own photo tile that
  tells the customer to ask a team member), Show us (big preview, price, Show a team member reveals the pick code).
- After 75 seconds with no taps while browsing (five minutes while a pick code is displayed), it goes back to the first screen and clears the pick. Back swipes step back
  one screen and never leave the page. If the design list cannot load, the page says to ask a team member and
  retries by itself every 20 seconds.
- Design thumbnails, case photos, masks and the DM Sans font are cached by `instore/sw.js`, so a slow or dropped
  connection does not leave blank tiles. The design list and settings are network first with a cached fallback.
  The worker only touches caches named `kp-instore-*`.
- Pick codes look like `17P-FLR-012`: phone id, collection code, design number. Team members type the code into
  `instore/find.html` on the print computer; it opens that design on that phone in the customizer, ready to export.
  A code ending in -FS or -FC is a frost (Rated) case in that rim; a code without one is the clear case.

Settings, no code changes needed:
- `instore/models.json`: phones. Set `active` to true only when we stock the blank and have the print mask.
  Samsung entries are there and switched off. Phones that come in the Rated Case only have no row (not stocked); kiosk
  customers reach them in the editor's Phone tool.
- `instore/config.json`: price, idle seconds, displayed-code hold seconds, `assets_version` (raise it after replacing a mask or case photo so
  iPads fetch the new file), collection chips (order, label, 3 letter code), and an optional `exclude_files`
  list that keeps designs off the iPad only (empty unless Corey asks).
- `instore/codes.json`: pick code numbers, made by `tools/instore_codes.py`, which `tools/sync_designs.py` now runs
  after every sync. Numbers never change and are never reused; if a design moves collection it gets a new code and
  the old one stays findable. The iPad only shows codes from this file: if it fails to load, no code is shown at all,
  and a design without a number shows "Show this to a team member" instead of a code.
  Check: `python3 tools/instore_codes.py --check` exits 1 if a live design has no code.
- Designs come from `assets/designs/designs.json`. Hidden designs never show. An optional `compatible_models`
  list (phone ids) limits a design to certain phones.

Tests: `tools/tests/instore_e2e.cjs` runs the whole flow in WebKit and Chromium (iPad portrait and landscape,
pick code lookup, customizer load, print export, idle reset, offline, failures). See the comment at its top.

Lock the store iPad with Guided Access (an iPad setting, not code): Settings, Accessibility, Guided Access,
turn it on and set a passcode. Open the In Store page in Safari, triple click the side or top button, tap Start.
Add the page to the Home Screen first if you want it full screen. Triple click again and enter the passcode to leave.

## Storefront and design colorways

Every case design is $44.99 on the clear case; the Rated Case, offered on the phones listed under Case options below, is $44.99. Tempered glass is $29.99 separately, with $10 off when added to a case ($19.99 glass; $64.98 bundle with the clear case, $64.98 with the Rated Case, before any other applicable promotion). Runtime prices live in `assets/kp-config.js`; storefront copy mirrors those prices.

Phones on the storefront: the kits in `customizer.html` are the one list. `tools/build_print_layouts.cjs` writes `assets/rated-phones.js` from them (Rated only phones with their brand, mask, back color, drop rating and rims, and the phones that come in both cases), and `gallery.html` builds its Rated only phones, brands (Apple, Samsung, Google, Motorola), prices and wording from it. `assets/frost-cases.js` reads the same file for every frost preview, rim and counter code (`config`), and keeps the store iPad on the phones it showed in frost before (`counter`; every other phone there stays on the clear case). Rated only cards say "Frost case · $44.99" and "Rim color", their links carry `case=rated&rim=<name>`, and the panel shows the phone's back color like the editor's `drawRatedPanel` (nothing is drawn until the mask loads, so the white print area guide never shows as the product). A phone in `COMING_SOON` is not in the gallery or the finder, and `gallery.html?device=` for a phone without a case says so. The home phone finder (`#homeDevice` in `index.html`) is plain HTML that `tools/build_print_layouts.cjs` keeps in step with the kits (a newly offered phone joins its brand's list; `--check` fails until it has). With a phone chosen, the gallery's Use your own photo and Design your case links open the editor on that phone. `tools/tests/rated_everywhere.cjs` compares the gallery, finder, menu and editor with the kits, phone by phone.

Colorways preserve the focal artwork while changing the surrounding background. Every active library design has five alternatives plus the original. Each design has a frozen palette in `assets/colorway-catalog.js`; ordinary uploaded photos are not recolored. Neon Doodles adds six original neon patterns. Detailed scenery uses a framed treatment that preserves the full image. `assets/design-colorways.js` is the shared local composition renderer. Selected colorways must travel with the design into preview, staff handoff and print export.

Generated lifestyle scenes are removed. Physical printer alignment still needs a store hardware check.

Layouts: on the photo path only (never on library designs or the sky and drawing studios), the customizer lazy loads `assets/collage/templates.json` and shows a "Choose a layout" strip: Single photo, then the words templates (marked Aa), then the photo collages. Every thumbnail is photo free; no sample stock photos ship. Words templates add a "Your words" field per caption (names and dates start empty and show a faded sample on the stage only; phrases start filled and print exactly as typed, so a cleared box prints nothing). Caption fonts are self hosted under `assets/fonts` with their licenses in `assets/fonts/LICENSES`; the print export waits until every needed face has loaded. A print quality pill under the preview rates each customer photo, and for collages the softest spot. In the touch editor (`assets/design-editor.js`) the strip is the **Layouts** tool and the caption fields are the **Words** tool, which replaces Name while a words template is active; kiosks (`?kiosk=1`) show no Layouts because personal photos stay staff assisted there, and `?staff=1` keeps the classic rail picker. Undo covers names and words but never layouts or photos (a layout change starts a fresh history). Browsing layouts never loses work: photos a smaller layout cannot hold are saved for the next layout with room, photos still loading follow the customer, words are kept per layout and carried by key (name to name), and Single photo gets back its placement and full 3072 px copy. Every spot also has a button in the Photo tool (Add or Replace photo N) for keyboard and screen reader users; the softest photo is outlined on the case. Remove all photos asks first. Words are checked against each phone's print mask: a field that would run off the case or under the camera moves and shrinks inside its own box, and one that would print below 55% of the size its longest words print at is not shown on that phone (the Words tool, Preview, counter review and staff details say so), so a short word is never hidden where a longer one would print. The Rated Case panel is checked the same way. A label for one photo (Photo Dump) prints only once that photo is added. Photo credits for library designs sit under the case on the web editor (above it on short phone screens), so a CC BY credit link is visible without opening a tool; on kiosks the credit link stays in the Photo tool with its attribution href but is hidden (`.studio-kiosk #cityPhotoCredit` in `assets/design-editor.css`), so a credits page can never become a way out of the kiosk editor. The staff workspace offers a credit slip link for any design whose colorway catalog entry names a `creditSlip` PDF. Credit lines and slips from designs.json entries (`credit`, `license`, `creditSlip`) are supported but switched off while no entry carries them, so designs.json is not fetched for them: set `KP_DESIGN_CREDITS` in `customizer.html` to true when a collection ships those fields. `tools/tests/collage_captions.cjs` drives both editor tools at 390 and 1440 px in Chromium and WebKit and the classic staff picker; `tools/tests/collage_review_fixes.cjs` covers the behaviour above, and `tools/tests/collage_words_fit.cjs` checks every words field on every phone kit for ink outside the print trim. Template art sources and edits: `docs/COLLAGE-TEMPLATE-SOURCES.md`.

Case options: the generated catalog covers 57 phones: 29 have a clear case and 54 have a frost case, with 28 frost-only phones including iPhone Duo. `KITS` in `customizer.html` is the source of truth; `tools/build_print_layouts.cjs` derives `assets/rated-phones.js`, print layout metadata, and the homepage phone finder. Frost case prices use `KP_CONFIG.RATED_PRICE`; clear prices use `KP_CONFIG.PRICE`. The customer label names the selected rim. Explicit clear links stay clear where that case exists. Frost-only phones offer their supported rim choices and an illustrative phone finish when no separate device photo exists. Duo has no offered glass or portrait collage layouts. Customer designs can be reviewed at the counter; production exports require `KP_CONFIG.RATED_PRINT_READY` and either a measured template or an explicit owner approval matching the selected phone, frost rim, panel mask and print dimensions. Corey approved iPhone 18 Pro downloads for both frost rims on December 1, 2026; `KP_CONFIG.RATED_PRINT_APPROVALS` records that approval without changing measurement provenance. Its established shared 17/18 Pro template and mask are unchanged. QR uploads remain on hold and there is no online checkout.

Frost case viewer: **See case** beside Enlarge case opens the frost case photos. **Your phone** starts with a mounted digital preview generated by `KPStudioCore.caseSample` (each rim in the selected phone finish, with the editor's own mask and camera composition), then product photos of that phone's case: front and back, both side views and the front (`assets/cases/rated-photos/`, built by `tools/build_rated_photos.py`). **On other phones** shows the same case on other phones and colors. The blank's white print guide is never shown: the build fills it in every photo with one of the site's own Liquid Prism designs, in perspective, and the viewer names that sample design. Phones with no separate device photo use a clearly labeled illustrative finish. The facts beside the photos carry the 20 ft drop rating (`KITS[model].rated.dropFt`, none on the iPhone Duo). The viewer preserves selection until Choose is pressed; Close, Escape, browser Back, and kiosk purge restore the editor. Blob previews are released when the phone changes or the session is cleared. Sources, exclusions and the sample design rule are in `docs/RATED-CASE-PHOTOS.md`. Tests: `tools/tests/rated_photos.cjs` and `tools/tests/frost_mounted_viewer.cjs`.

Colorway maintenance:
- `python3 tools/build_colorway_catalog.py` registers new designs and preserves existing palette slots.
- `node tools/prepare_colorways.cjs` samples new source art and prepares per-design palettes; set `PW_CORE` if playwright-core is installed elsewhere. Review generated artwork before release. Designs without prepared palettes show Original only.
- `node tools/export_colorways.cjs /absolute/output/path` exports individual PNG masters and manifests, plus visual review sheets; `CATEGORY="Neon Doodles"` limits a batch.
- Save every batch to Keepsake Printing Co / Design Colorways in Google Drive, including the manifest. Drive uploads in this workflow run through the connected agent, not a background daemon. Split archives below 100 MiB and verify returned file IDs/sizes.
- Pick-code suffixes `-C1` through `-C5` identify the frozen colorway slots; the original retains its existing code. Changing palette order after release would change old codes, so never reorder existing slots.
- When changing the colorway renderer or catalog, bump `instore/sw.js`'s shell version so store iPads refresh the precached scripts.

Software verification for the print-fidelity release: 127/127 browsing, lookup, reset and offline checks; 78/78 staff workspace checks; 205/205 geometry checks across all 29 customizer kits; 42/42 targeted recovery/privacy/order-encoding checks in Chromium and WebKit. All 58 exported mask PNGs also match an independent Pillow/NumPy/SciPy reference pixel for pixel. Synthetic order tests intercept all traffic locally; the production order backend is not certified by these tests. Actual print exports confirm that iPhone 18 Pro and Pro Max reuse their respective 17 print geometry. No production customer orders or physical prints were created by these checks.

## Print counter workspace

`instore/find.html` supports pick codes, name search with colorways, and a required phone selector for customer-photo or name-only jobs. It opens `customizer.html?staff=1`, a local print workspace with retail checkout disabled in both presentation and code. It shows the model, artwork, colorway, print preset and actual export dimensions.

`assets/print-png.js` embeds the export resolution as pHYs metadata (600 DPI for current phone and slate downloads; legacy callers default to 300 DPI) without changing image pixels. `assets/staff-print.js` prepares identifiable downloads, blocks unready or empty prints and resets the status when artwork changes. Next customer clears the current photo and name.

Read [the store printing guide](instore/PRINT-GUIDE.md) for the complete workflow and physical acceptance checks. Downloads do not communicate with the printer or ring a sale. Hardware validation remains required.

Tests: `node tools/tests/instore_workspace.cjs <outDir>` covers the staff workflow and actual PNG downloads in Chromium and WebKit. The in-store suite covers the five-minute code hold, 75-second browse reset and offline flow.

## Print fidelity and next iterations

The exporter preserves artwork proportions, uses exact source-derived mask geometry, and adds bleed without stretching the rendered canvas. Kiosk/gallery preview proportions match the customizer. See [print fidelity](docs/PRINT-FIDELITY.md) for test commands, generated-data maintenance and explicit hardware limitations. See [next iterations and private customer file intake](docs/NEXT-ITERATIONS.md) for the prioritized roadmap, proposed QR upload workflow and retention choices. Physical jig/camera validation remains required.

## Photo slates

`slates.html` lists the approved in-store slate prices: 4 × 6 inches $29.99,
5.9 × 7.9 inches $39.99, and 8 × 10 inches $49.99. The holiday pair is two
4 × 6 slates for $49.99. Stands, basic cropping and an optional name/date are included.
The homepage and gift guide link to this page. A size choice produces a counter
selection summary, not a submitted order, reservation or payment. Customers bring
their original photo to staff; the private QR upload service is not deployed.
The page uses two labeled digital slate composites made with licensed family stock photos and supplier slate references, with complete stone edges and display supports visible. These are AI-assisted mockups, not photographs of finished Keepsake prints. Photo provenance and permitted marketing-only use are recorded in `docs/SLATE-PHOTO-SOURCES.md`.
No slate print masks or physical dimensions are inferred by this storefront feature.

Run `node tools/tests/slates.cjs <output-directory>` against a local server on port8766,
or set `KP_BASE` to a deployed base URL. Checks cover Chromium/WebKit, mobile/desktop,
all prices, loaded sample photos and labels, illustration ratios, summary focus, links and the no-JavaScript fallback at 320, 390, 768 and 1440 px in Chromium and WebKit.

### Pending print exports

Staff downloads are canceled if the model, crop, name, colorway or photo changes while PNG encoding is pending. Encoder failures release the button so staff can retry without clearing the customer. `node tools/tests/print_pending.cjs` (local server on port 8766, or `KP_BASE`) deliberately delays encoding and injects synchronous, rejected and invalid-output failures in Chromium and WebKit. This is software validation only; printer, blank and jig acceptance remains separate.

### Counter discovery and recovery

Staff design-name results include original-artwork thumbnails, explicitly labeled so a selected colorway is not confused with the thumbnail. Phone lists recover after an initial fetch failure with a retry button or a successful pick-code lookup. Retry preserves keyboard focus; incompatible design/phone combinations are blocked, and designs no longer offered in store are marked for staff. `tools/tests/counter_recovery.cjs` verifies failure/retry, compatibility, handoff links and 320–1440 px layouts in Chromium/WebKit.

The slate page also shows the exact 8×10 supplier’s product detail image with a full-size link, distinct from the stock-family digital examples. No supplier measurements are used as production masks.

### Homepage storefront

The homepage uses `assets/homepage.css` and `assets/homepage.js`: a responsive product hero, curated case designs, photo-slate feature, in-store steps, glass bundle and store navigation. Product renders and the AI-assisted slate composite are explicitly labeled. Case designs are $44.99 on the clear case ($44.99 on the Rated Case where offered); the glass bundle total is $64.98 before tax with the clear case. Photo selection in the customizer is local; this change does not deploy private QR intake.

Run `node tools/tests/homepage.cjs` with the local server on port 8766, or set `KP_BASE` to the deployed base URL. It checks Chromium and WebKit at 320, 390, 760, 820 and 1440 px, images, overflow, catalog links, pricing, menu keyboard/focus behavior, and the no-JavaScript menu. Physical print validation remains pending.

### Gallery and design studio refresh

`assets/shop-refresh.css` applies the homepage visual language to the gallery and customizer without changing canvas geometry. `assets/shop-dialogs.js` adds keyboard focus/escape handling to existing phone selectors. Gallery finish swatches are buttons and retain explicit selection after hover. With no configured order backend, the public customizer shows a counter-review message without collecting contact details or pretending to submit an order. Private QR deployment remains held.

The homepage now includes a GET-only phone finder and visual collection cards. `tools/tests/shop_refresh.cjs` checks search/empty recovery, keyboard finish controls, phone selector dialogs, colorways/name editing, counter-review behavior and the homepage handoff in Chromium/WebKit at 320/390/820/1440 px. Run the existing staff workspace suite separately for print exports and customer cleanup.

Personal photo uploads: screening uses local `assets/photo-screening-worker.js` so model initialization and classification do not block the editor. Pixels stay on the device. Stale results cannot affect a replacement photo; purge terminates the worker. A single-photo upload opens Adjust. Tests: `tools/tests/upload_worker.cjs` and `tools/tests/steady_workspace.cjs`.

## Clear + Icons (November 30, 2026)

`gallery.html?cat=Clear` exposes the transparent collection with Flowers, Botanicals & butterflies,
Hearts and Playful icons. Add `&motif=flowers`, `botanicals`, `hearts` or `playful` for a direct link.
The shared shop menu links to these groups. The store kiosk places Clear + Icons immediately after
All designs and uses the same groups. Selected phones and editor return links retain the gallery filter.

`assets/clear-icons.js` owns presentation groups; `clear-icons.css` supplies wrapping touch controls.
Keep the manifest category `Clear`, collection code `CLR`, filenames, and existing counter indices stable.
New transparent designs need real PNG alpha and should be checked against this module's filename rules.
All 28 currently visible designs were verified to have transparent gaps. Gallery shading preserves their
alpha so these gaps show the underlying phone. Existing solid background variations remain available.

Checks: `node tools/tests/clear_icons.cjs`, `clear_icons_alpha.cjs`, and `clear_icons_offline.cjs`
(in the same tools/tests directory; set `KP_BASE` to your local preview). They cover Chromium and WebKit,
phone/iPad filters, phone and rim retention, counter codes, transparent preview pixels and cached kiosk filters.
Service worker v46 caches both new collection files. QR uploads remain on hold; no checkout is introduced.
