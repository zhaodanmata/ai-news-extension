#!/usr/bin/env python3
"""
Generate PNG icons for AI Daily Briefing Chrome extension.
Run: python3 create_icons.py
Requires only Python 3 standard library.
"""
import struct, zlib, math, os

def write_png(path, size, pixel_fn):
    rows = b''
    for y in range(size):
        rows += b'\x00'
        for x in range(size):
            r, g, b = pixel_fn(x, y, size)
            rows += bytes([max(0, min(255, int(r))),
                           max(0, min(255, int(g))),
                           max(0, min(255, int(b)))])
    def chunk(tag, data):
        c = tag + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)))
        f.write(chunk(b'IDAT', zlib.compress(rows, 9)))
        f.write(chunk(b'IEND', b''))

def icon_pixel(x, y, size):
    s = float(size)
    cx = cy = (s - 1) / 2.0

    # Normalize to [-1, 1]
    nx = (x - cx) / (s * 0.48)
    ny = (y - cy) / (s * 0.48)
    d  = math.sqrt(nx * nx + ny * ny)

    # Rounded rect clip (squircle-ish)
    rr = 0.22
    ox = max(0.0, abs(nx) - (1.0 - rr))
    oy = max(0.0, abs(ny) - (1.0 - rr))
    if math.sqrt(ox * ox + oy * oy) > 1.02:
        return (0, 0, 0)

    # Background gradient: dark navy -> purple
    t = (x + y) / (2 * s)
    base_r = 14 + t * 18
    base_g = 12 + t * 10
    base_b = 32 + t * 35

    # Radial purple overlay
    glow = max(0.0, 1.0 - d * 0.6)
    base_r += glow * 30
    base_g += glow * 10
    base_b += glow * 60

    # ── Central bright node ──
    if d < 0.18:
        g2 = 1.0 - d / 0.18
        return (
            base_r + g2 * 180,
            base_g + g2 * 100,
            base_b + g2 * 230,
        )

    # ── Cross lines ──
    lw = 0.10
    if abs(nx) < lw and 0.18 < abs(ny) < 0.88:
        alpha = (1.0 - abs(nx) / lw) * 0.85
        return (base_r + alpha * 80, base_g + alpha * 40, base_b + alpha * 200)
    if abs(ny) < lw and 0.18 < abs(nx) < 0.88:
        alpha = (1.0 - abs(ny) / lw) * 0.85
        return (base_r + alpha * 80, base_g + alpha * 40, base_b + alpha * 200)

    # ── Four corner nodes ──
    for ndx, ndy in [(0.68, 0.68), (-0.68, 0.68), (0.68, -0.68), (-0.68, -0.68)]:
        nd = math.sqrt((nx - ndx) ** 2 + (ny - ndy) ** 2)
        if nd < 0.17:
            g2 = 1.0 - nd / 0.17
            return (
                base_r + g2 * 100,
                base_g + g2 * 60,
                base_b + g2 * 220,
            )

    # ── Outer ring ──
    ring_d = abs(d - 0.88)
    if ring_d < 0.06:
        alpha = (1.0 - ring_d / 0.06) * 0.45
        return (base_r + alpha * 60, base_g + alpha * 30, base_b + alpha * 150)

    return (base_r, base_g, base_b)


os.makedirs('icons', exist_ok=True)
for sz in [16, 48, 128]:
    path = f'icons/icon{sz}.png'
    write_png(path, sz, icon_pixel)
    print(f'  Created {path}  ({sz}×{sz})')

print('\nDone! Icons are in the icons/ folder.')
