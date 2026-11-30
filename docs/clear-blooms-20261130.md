# Clear Blooms & Hearts

Six original vector patterns, each with three authored palettes. The background is genuinely transparent in all 18 production PNGs and thumbnails. Printed icons can overlap parts of the MagSafe ring; the phone and ring remain visible through the transparent spaces.

| Design | Original | Color 1 | Color 2 | Counter design code |
| --- | --- | --- | --- | --- |
| Petal Parade | Cherry Blossom | Cornflower | Golden Hour | CLR-037 |
| Wildflower Waltz | Lavender Meadow | Peach Garden | Bluebell Garden | CLR-039 |
| Butterfly Drift | Lilac Wings | Blue Morpho | Sunset Wings | CLR-034 |
| Meadow Wings | Mint & Peach | Rose & Honey | Blue & Lavender | CLR-036 |
| Heart Confetti | Cherry Crush | Candy Pastel | Ocean Hearts | CLR-035 |
| Sweetheart Sketch | Rose Ink | Violet Ink | Sea Glass | CLR-038 |

Customers find these under Clear + Icons → Flowers, Botanicals & butterflies, or Hearts. Gallery, editor and kiosk show three named choices. Phone model, finish, frost rim and selected palette persist through the counter code. Existing designs and codes remain unchanged.

## Files and regeneration

- `assets/clear-blooms-20261130.json`: collection metadata, named palettes and exact file paths.
- `assets/designs/source/clear-icons-20261130/`: 18 editable SVG masters, 1000×2000 viewBox.
- `assets/designs/`: six original PNGs, 1600×3200 RGBA.
- `assets/designs/colorways/`: 12 alternative PNGs, same dimensions and alpha as the originals.
- Corresponding `thumbs/` folders: 320×640 transparent previews.
- `tools/build_clear_bloom_collection.cjs`: deterministic original vector artwork and browser rasterization. Run from repository root with the sibling Playwright installation. Does not update manifest hashes or catalog automatically after artwork changes.
- `tools/preview_clear_blooms.cjs`: review sheet from the site's actual case renderer. Defaults to local server port 19131.

Keep production assets transparent. Do not flatten onto white or gray. Digital phone/MagSafe backings belong only in mounted previews, not in print artwork. These designs use Clear Look for every palette, retaining transparent print output; authored color variants preserve full source resolution.

## Validation

`tools/tests/clear_blooms.cjs`: Chromium and WebKit; six gallery cards with three color choices; mobile selected color to counter; 6 designs × 3 colors × 2 rims per engine with transparent print output, identical print alpha across palettes, centered placement and retained Desert Titanium finish; six kiosk selections through code lookup and editor reopening.

Existing Clear + Icons tests also cover 390×844, 1024×768 and 820×1180 browsing, both rims, 34 originals and 34 thumbnails, exact phone-base pixels in clear gaps, and offline catalog navigation. This is digital verification; these new patterns have not yet been physically test-printed.

QR uploads remain on hold. No checkout, customer account or customer storage changes.
