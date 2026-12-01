# Confetti Paint browsing and thumbnail fix

The four Confetti Paint artworks previously appeared as four gallery cards, each offering the same four choices. Confetti Paint now appears once in gallery and kiosk browsing, with Confetti Party, Ocean Confetti, Pastel Confetti and Jewel Confetti as named colors. Searching any of these names finds the family.

Existing artwork files, full-resolution colorways, model geometry and pick-code registrations are unchanged. The three sibling catalog records remain active for old links and counter-code lookups; `browse_alias_of` only suppresses redundant browsing cards. Team-member name search includes the alternate color names.

The gallery previously reduced portrait color artwork to 128 pixels on its longest edge, then enlarged it across a wide picker. A shared thumbnail helper now crops from source pixels before resizing to the displayed dimensions at up to 2x density. The four artworks have 640x960 WebP previews, with separate thumbnail cache hashes. Resizing regenerates the picker thumbnails while preserving the selected color. Model-specific print artwork is never resized by this UI helper.

`tools/build_confetti_drop.cjs --thumbnails-only` reproduces preview assets without changing masters or metadata. The regular build emits family grouping and thumbnail metadata. The kiosk worker is v48; updated HTML consumers request the changed modules with the December 1 cache tag.

Validation:
- `tools/tests/confetti_picker.cjs`: Chromium and WebKit, 390x844 mobile and 1024x768 kiosk, DPR2, exact four choices, distinct thumbnail pixels and case previews, family/search behavior, iPhone 18 Pro selection, both frost rims through counter and reopening, and legacy direct links.
- `KP_SCENARIO=desktop tools/tests/confetti_picker.cjs`: fresh 1440x1000 desktop and mobile-to-desktop resize; adequate thumbnail pixels, unchanged selection and case preview.
- `tools/tests/confetti_paint.cjs`: all four original artwork identities, every color and both frost rims retain full-bleed geometry; gallery and kiosk handoffs remain valid.
- `tools/tests/confetti_recovery.cjs`: aborted full artwork requests recover to four distinct thumbnail color previews; all legacy names remain searchable and old pick codes retain their design, color and rim without an incorrect availability warning. Both browser engines passed; independent code review has no remaining actionable findings.
- `tools/instore_codes.py --check`: no live designs without codes. All eight full artwork PNG/WebP files and `instore/codes.json` are byte-identical to the pre-fix versions.

No pricing, customer-data, online checkout or QR-upload changes. QR uploads remain on hold.
