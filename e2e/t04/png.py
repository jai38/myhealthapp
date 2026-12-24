#!/usr/bin/env python3
"""T04: writes N plain synthetic page pictures (no text, different greys) as PNG files. Usage: png.py <dir> <count>"""
import struct, sys, zlib
d, n = sys.argv[1], int(sys.argv[2])
def png(w, h, shade, band):
    rows = b''.join(b'\x00' + bytes([shade if (y // 40) % 12 != band else 40]) * w for y in range(h))
    def chunk(t, c): return struct.pack('>I', len(c)) + t + c + struct.pack('>I', zlib.crc32(t + c) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 6)) + chunk(b'IEND', b'')
for i in range(n):
    open('%s/t04-page-%02d.png' % (d, i + 1), 'wb').write(png(600, 800, 250 - i * 6, i % 12))
