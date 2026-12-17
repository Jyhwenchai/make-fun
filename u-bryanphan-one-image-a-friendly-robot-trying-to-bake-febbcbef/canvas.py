"""RGB scanline painting, 2x box filtering, and a minimal truecolor PNG writer."""

from functools import lru_cache
from random import Random
import math
import struct
import zlib


@lru_cache(None)
def rgb(color):
    return bytes.fromhex(color.lstrip("#"))


def ramp(stops, length):
    """Return length + 1 samples including both end stops."""
    out = []
    if isinstance(stops[0], str):
        stops = [(i / (len(stops) - 1), c) for i, c in enumerate(stops)]
    for (a, start), (b, end) in zip(stops, stops[1:]):
        n = round(length * b) - round(length * a)
        p, q = rgb(start), rgb(end)
        for i in range(n):
            out.append(bytes(round(u + (v - u) * i / n) for u, v in zip(p, q)))
    out.append(rgb(stops[-1][1]))
    return out


@lru_cache(512)
def blend_tables(color, a):
    """Cache at the 8-bit precision used for the actual blend."""
    return tuple(bytes((i * (256 - a) + c * a + 128) >> 8 for i in range(256))
                 for c in rgb(color))


class Solid:
    def __init__(self, color, opacity=1):
        self.color = rgb(color)
        self.tables = blend_tables(color, round(256 * opacity)) if opacity < 1 else None

    def span(self, row, y, left, right):
        if self.tables is None:
            row[3*left:3*right] = self.color * (right - left)
        else:
            for k, lut in enumerate(self.tables):
                i, j = 3 * left + k, 3 * right
                row[i:j:3] = row[i:j:3].translate(lut)


class Linear:
    """Project each scanline onto a prepared strip of colors."""
    def __init__(self, start, end, stops, width):
        x, y = start
        dx, dy = end[0] - x, end[1] - y
        d2 = dx*dx + dy*dy
        self.vertical = abs(dx) < .0001
        if self.vertical:
            self.origin, self.sign = y, 1 if dy > 0 else -1
            self.n = max(1, round(abs(dy)))
            self.strip = ramp(stops, self.n)
        else:
            self.slope = dy / dx
            self.origin = x + (y - .5) * self.slope - .5
            # A nearly vertical gradient may require a very long strip.
            self.stride = max(1, math.ceil(abs(d2 / dx) / 8192))
            self.n = max(1, round(abs(d2 / dx) / self.stride))
            strip = ramp(stops, self.n)
            if dx < 0:
                strip.reverse()
                self.origin += d2 / dx
            self.pad = width
            self.strip = (strip[0] * width + b''.join(c * self.stride for c in strip)
                          + strip[-1] * width)

    def span(self, row, y, left, right):
        if self.vertical:
            k = max(0, min(self.n, round((y + .5 - self.origin) * self.sign)))
            row[3*left:3*right] = self.strip[k] * (right - left)
        else:
            k = round(y * self.slope - self.origin)
            k = min(max(k, -self.pad), self.n * self.stride)
            i = 3 * (self.pad + k + left)
            row[3*left:3*right] = self.strip[i:i + 3 * (right - left)]


class Radial:
    """Lookup by squared distance in an ellipse, with an optional rotated axis."""
    N = 2048

    def __init__(self, center, rx, ry, angle, stops, width):
        cx, cy = center
        co, si = math.cos(angle), math.sin(angle)
        a = (co/rx)**2 + (si/ry)**2
        b = si*co*(1/rx**2 - 1/ry**2)
        # Complete the square to get a horizontal offset for each row.
        self.shift = b / a
        self.yy = self.N / (a * rx**2 * ry**2)
        self.x, self.y = cx - .5, cy - .5
        self.extent = min(width, math.ceil(1 / math.sqrt(a)) + 1)
        self.xx = [round(i*i*a*self.N) for i in range(-self.extent, self.extent+1)]
        cols = ramp(stops, 512)
        self.colors = [cols[round(512 * math.sqrt(i/self.N))] for i in range(self.N)]
        self.colors.extend([cols[-1]] * (max(self.xx) + 1))
        self.out = cols[-1]

    def span(self, row, y, left, right):
        v = y - self.y
        offset = round(v*v * self.yy)
        center = round(self.x - self.shift * v)
        lo, hi = max(left, center-self.extent), min(right, center+self.extent+1)
        if offset >= self.N or lo >= hi:
            row[3*left:3*right] = self.out * (right-left)
            return
        if lo > left:
            row[3*left:3*lo] = self.out * (lo-left)
        if hi < right:
            row[3*hi:3*right] = self.out * (right-hi)
        k = self.extent - center
        colors = self.colors
        row[3*lo:3*hi] = b''.join([colors[offset+d] for d in self.xx[k+lo:k+hi]])


class Mist:
    """Soft transparent elliptical dab, falling to zero at its rim."""
    def __init__(self, center, rx, ry, angle, color, opacity, power):
        self.x, self.y = center[0] - .5, center[1] - .5
        co, si = math.cos(angle), math.sin(angle)
        a = (co/rx)**2 + (si/ry)**2
        self.shift = si*co*(1/rx**2 - 1/ry**2) / a
        self.yy = 1024 / (a * rx**2 * ry**2)
        self.extent = math.ceil(1 / math.sqrt(a))
        self.xx = [round(i*i*a*1024) for i in range(-self.extent, self.extent+1)]
        self.alpha = [round(opacity * 256 * (1-i/1024)**power) for i in range(1024)]
        self.alpha.extend([0] * (max(self.xx) + 1))
        self.color = rgb(color)

    def span(self, row, y, left, right):
        v = y - self.y
        offset = round(v*v*self.yy)
        center = round(self.x - self.shift * v)
        left, right = max(left, center-self.extent), min(right, center+self.extent+1)
        if offset >= 1024 or left >= right:
            return
        r, g, b = self.color
        alpha = self.alpha
        k = self.extent - center
        i = left*3
        for d in self.xx[k+left:k+right]:
            a = alpha[offset + d]
            if a:
                row[i] += ((r-row[i])*a + 128) >> 8
                row[i+1] += ((g-row[i+1])*a + 128) >> 8
                row[i+2] += ((b-row[i+2])*a + 128) >> 8
            i += 3


class Grain:
    """Fine pigment variation. Each 2x2 group receives the same tint."""
    def __init__(self, width, seed, strength):
        self.rng = Random(seed)
        self.width = width // 2
        self.last = -1
        palette = bytes(128) + bytes(range(256)) + bytes([255])*128
        # A triangular distribution keeps most of the changes very subtle.
        self.shades = []
        for i in range(256):
            k = 128 + round(((i&15)+(i>>4)-15) * (strength/15))
            self.shades.append(palette[k:k+256])

    def span(self, row, y, left, right):
        if self.last != y//2:
            self.last = y//2
            r = self.rng.randbytes(self.width)
            self.swatches = [self.shades[v] for v in r]
        swatches = self.swatches
        for x in range(left//2, (right+1)//2):
            i, j = max(3*left,6*x), min(3*right,6*x+6)
            row[i:j] = row[i:j].translate(swatches[x])


class Canvas:
    def __init__(self, width, height):
        self.width, self.height = width*2, height*2
        self.rows = [bytearray(3*self.width) for _ in range(self.height)]

    def paint(self, spans, brush, mask=None):
        draw = brush.span
        rows = self.rows
        if mask is None:
            for y, x0, x1 in spans:
                draw(rows[y], y, x0, x1)
        else:
            for y, x0, x1 in spans:
                for a, b in mask.get(y, ()):
                    if x1 > a and x0 < b:
                        draw(rows[y], y, max(a,x0), min(b,x1))

    def downsample(self):
        """Sum four samples in parallel in 16-bit lanes, then round."""
        n = self.width * 3
        lanes = bytearray(n)
        bias = int.from_bytes(b'\x02\x00' * (n//2), 'little')
        result = []
        for y in range(0, self.height, 2):
            sums = bias
            for row in self.rows[y:y+2]:
                for offset in (0, 3):
                    for c in range(3):
                        lanes[2*c::6] = row[offset+c::6]
                    sums += int.from_bytes(lanes, 'little')
            result.append((sums >> 2).to_bytes(n, 'little')[::2])
        return result


def png(rows):
    """Encode non-interlaced RGB8. Filter each row with PNG Sub."""
    def chunk(tag, data):
        return (struct.pack('>I', len(data)) + tag + data
                + struct.pack('>I', zlib.crc32(tag + data)))

    width = len(rows[0]) // 3
    header = struct.pack('>IIBBBBB', width, len(rows), 8, 2, 0, 0, 0)
    # Extra high byte per channel prevents borrows crossing channel boundaries.
    lanes = bytearray(width*6)
    bias = int.from_bytes(b'\x01\x00' * (width*3), 'big')
    filtered = bytearray()
    for row in rows:
        lanes[1::2] = row
        line = int.from_bytes(lanes, 'big')
        diff = (line + bias - (line >> 48)).to_bytes(len(lanes), 'big')
        filtered.append(1)
        filtered.extend(diff[1::2])
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header)
            + chunk(b'IDAT', zlib.compress(filtered, 9)) + chunk(b'IEND', b''))
