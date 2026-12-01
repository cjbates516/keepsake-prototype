#!/usr/bin/env python3
"""Independent native-mask and physical-coordinate reference for present QA files.

Optional second argument is an actual-download results.json from a print test.
Historical metadata without DPI, bleed or an active mask retains 300-DPI defaults.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

root = Path(__file__).resolve().parents[2]
folder = Path(sys.argv[1])
layouts = json.loads((root / 'assets/print-layouts.js').read_text().split(' = ', 1)[1].rsplit(';', 1)[0])
slugs = {''.join(c for c in name if c.isalnum()): name for name in layouts}
results = []
references = {}

for metadata in sorted(folder.glob('*.json')):
    if not metadata.name.startswith(('chromium-', 'webkit-')):
        continue
    meta = json.loads(metadata.read_text())
    if not isinstance(meta, dict) or not all(key in meta for key in ('tpl', 'fit', 'outputs')):
        continue
    engine, slug = metadata.stem.split('-', 1)
    name = meta.get('model', slugs.get(slug, slug))
    t, f = meta['tpl'], meta['fit']
    spec = meta.get('spec', {})
    dpi = spec.get('dpi', 300)
    bleed = spec.get('bleed', math.floor(18 * dpi / 300 + .5))
    pxw = math.floor(t['pxW'] * dpi / 300 + .5)
    pxh = math.floor(t['pxH'] * dpi / 300 + .5)
    w, h = spec.get('w', pxw + 2 * bleed), spec.get('h', pxh + 2 * bleed)
    assert (w, h) == (pxw + 2 * bleed, pxh + 2 * bleed), (name, 'Wrong export dimensions')
    assert abs(pxw / dpi - t['pxW'] / 300) <= .5 / dpi
    assert abs(pxh / dpi - t['pxH'] / 300) <= .5 / dpi
    assert abs(bleed / dpi - 18 / 300) <= .5 / dpi
    mask = meta.get('viewMask') or layouts[name]['mask']
    native = np.array(Image.open(root / 'assets/masks' / mask).getchannel('A')) >= 128
    native_h, native_w = native.shape
    stage = meta.get('stage', {'w': 2500, 'h': 3000})
    mx, my = pxw / t['w'] / f['sx'], pxh / t['h'] / f['sy']
    xs = np.floor(((np.arange(w) + .5 - bleed) / mx + f['x']) * native_w / stage['w']).astype(int)
    ys = np.floor(((np.arange(h) + .5 - bleed) / my + f['y']) * native_h / stage['h']).astype(int)
    trim = native[np.clip(ys, 0, native_h - 1)[:, None], np.clip(xs, 0, native_w - 1)[None, :]]
    trim &= ((ys >= 0) & (ys < native_h))[:, None] & ((xs >= 0) & (xs < native_w))[None, :]
    expect = (distance_transform_edt(~trim) <= bleed).astype(np.uint8) * 255
    actual = np.array(Image.open(folder / f'{engine}-{slug}-mask.png').getchannel('A'))
    assert actual.shape == expect.shape, (name, engine, 'Wrong mask dimensions')
    mismatch = int(np.count_nonzero(actual != expect))
    assert mismatch == 0, (name, engine, mismatch)
    references[(engine, slug)] = (expect, dpi, mask)
    record = {'model': name, 'engine': engine, 'mask': mask, 'dpi': dpi, 'bleed': bleed,
              'sizePx': [w, h], 'sizeMm': [w / dpi * 25.4, h / dpi * 25.4], 'mismatches': mismatch}

    # Derive the known circle's center from the source photo, bounds and rotation.
    box = meta['box']
    base_mx, base_my = t['pxW'] / t['w'] / f['sx'], t['pxH'] / t['h'] / f['sy']
    ratio = base_my / base_mx
    cx, cy = stage['w'] / 2, stage['h'] / 2
    source_x = cx + (box['x'] + box['w'] / 2 - cx) / ratio
    source_y = box['y'] + box['h'] / 2
    cover = max((box['w'] + 36 / base_mx) / ratio / 600, (box['h'] + 36 / base_my) / 1000)
    radius = 65 * cover * my
    circles = []
    for output in meta['outputs']:
        filename = output.get('file') or (f'{engine}-{slug}.png' if output['rot'] == 0 else None)
        if not filename:
            continue
        image = np.array(Image.open(folder / filename).convert('RGBA'))
        # Mid-coverage edge follows the geometric circle; requiring pure red
        # would shrink its antialiased edge by a source pixel after enlargement.
        red = (image[:, :, 0] > 128) & (image[:, :, 1] < 32) & (image[:, :, 2] < 60) & (image[:, :, 3] > 240)
        yy, xx = np.nonzero(red)
        assert len(xx) > 100, (name, engine, output['rot'], 'Missing calibration circle')
        radians = math.radians(output['rot'])
        rx = math.cos(radians) * (source_x - cx) - math.sin(radians) * (source_y - cy)
        ry = math.sin(radians) * (source_x - cx) + math.cos(radians) * (source_y - cy)
        expected_center = [bleed + (cx + rx * ratio - f['x']) * mx,
                           bleed + (cy + ry - f['y']) * my]
        actual_center = [(float(xx.min()) + float(xx.max()) + 1) / 2,
                         (float(yy.min()) + float(yy.max()) + 1) / 2]
        diameter = [int(xx.max() - xx.min() + 1), int(yy.max() - yy.min() + 1)]
        assert max(abs(a - b) for a, b in zip(actual_center, expected_center)) <= 1.5, (name, engine, output['rot'], 'Circle center moved', actual_center, expected_center)
        assert abs(diameter[0] / diameter[1] - 1) < .012, (name, engine, output['rot'], 'Circle distorted')
        assert max(abs(d - radius * 2) for d in diameter) <= 3, (name, engine, output['rot'], 'Circle physical diameter changed', diameter, radius * 2)
        circles.append({'rotation': output['rot'], 'centerPx': actual_center, 'expectedCenterPx': expected_center,
                        'diameterPx': diameter, 'expectedDiameterMm': radius * 2 / dpi * 25.4})
    record['circles'] = circles
    results.append(record)

assert results, 'No fidelity metadata found; refusing an empty pass'
download_results = []
if len(sys.argv) > 2:
    for receipt in json.loads(Path(sys.argv[2]).read_text()):
        if not receipt.get('scenario', '').startswith('download ') or not receipt.get('file'):
            continue
        for (engine, slug), (expect, dpi, mask) in references.items():
            if engine != receipt.get('engine') or f'-{slug}-' not in receipt.get('filename', ''):
                continue
            with Image.open(receipt['file']) as image:
                actual = np.array(image.convert('RGBA'))[:, :, 3]
                assert actual.shape == expect.shape, (receipt['file'], 'Wrong actual-download dimensions')
                mismatch = int(np.count_nonzero(actual != expect))
                assert mismatch == 0, (receipt['file'], 'Actual PNG mask differs', mismatch)
                density = image.info.get('dpi', ())
                assert len(density) == 2 and all(abs(value - dpi) < .01 for value in density), (receipt['file'], 'Wrong PNG density', density)
                download_results.append({'file': receipt['file'], 'mask': mask, 'dpi': density, 'mismatches': mismatch})
    assert download_results, 'No matching actual-download receipts; refusing an empty pass'

print('PASS', len(results), 'exports equal native alpha + SciPy Euclidean dilation; circle physical position and rotation preserved')
if download_results:
    print('PASS', len(download_results), 'actual downloaded PNG masks and density match the independent reference')
(folder / 'independent-mask-reference.json').write_text(json.dumps({'fidelity': results, 'downloads': download_results}, indent=2))
