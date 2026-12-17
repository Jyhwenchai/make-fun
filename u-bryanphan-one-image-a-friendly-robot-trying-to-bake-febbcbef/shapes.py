"""Paths, clipping, and round strokes in a movable drawing frame."""

from contextlib import contextmanager
from math import ceil, cos, hypot, pi, radians, sin

from canvas import Linear, Mist, Radial, Solid


def flatten(path):
    """A point draws a line. Six numbers give the controls and end of a cubic."""
    points = [path[0]]

    def cubic(x0, y0, x1, y1, x2, y2, x3, y3):
        # Bisect the parameter interval until chord error is subpixel.
        if (max(abs(x0 - 2*x1 + x2), abs(x1 - 2*x2 + x3),
                abs(y0 - 2*y1 + y2), abs(y1 - 2*y2 + y3)) <= .48):
            points.append((x3, y3))
            return
        a, b = (x0+x1)/2, (y0+y1)/2
        c, d = (x1+x2)/2, (y1+y2)/2
        e, f = (x2+x3)/2, (y2+y3)/2
        g, h = (a+c)/2, (b+d)/2
        i, j = (c+e)/2, (d+f)/2
        k, m = (g+i)/2, (h+j)/2
        cubic(x0, y0, a, b, g, h, k, m)
        cubic(k, m, i, j, e, f, x3, y3)

    for segment in path[1:]:
        if len(segment) == 2:
            points.append(segment)
        else:
            cubic(*points[-1], *segment)
    return points


def polygon_spans(points, width, height):
    """Even-odd edge crossings at pixel centers. Half-open at the bottom."""
    y0 = max(0, ceil(min(p[1] for p in points) - .5))
    y1 = min(height, ceil(max(p[1] for p in points) - .5))
    if y0 >= y1:
        return
    cuts = [[] for _ in range(y1 - y0)]
    x, y = points[-1]
    for u, v in points:
        if y != v:
            lo, hi = (y, v) if y < v else (v, y)
            first, last = max(y0, ceil(lo - .5)), min(y1, ceil(hi - .5))
            dx = (u-x) / (v-y)
            start = x + (first+.5-y)*dx - .5
            for j in range(first-y0, last-y0):
                cuts[j].append(ceil(start))
                start += dx
        x, y = u, v
    for j, row in enumerate(cuts, y0):
        row.sort()
        for k in range(1, len(row), 2):
            a, b = max(0, row[k-1]), min(width, row[k])
            if b > a:
                yield j, a, b


def oval_spans(cx, cy, rx, ry, angle, width, height):
    co, si = cos(angle), sin(angle)
    h2 = (rx*si)**2 + (ry*co)**2
    shift = si*co*(rx**2 - ry**2) / h2
    h = h2**.5
    scale = rx*ry/h
    lo = max(0, ceil(cy-h-.5))
    hi = min(height, ceil(cy+h-.5))
    for y in range(lo, hi):
        dy = y + .5 - cy
        dx = scale * max(0, 1 - dy*dy/h2)**.5
        center = cx + shift*dy - .5
        a, b = max(0, ceil(center-dx)), min(width, ceil(center+dx))
        if b > a:
            yield y, a, b


def merge_spans(spans):
    rows = {}
    for y, a, b in spans:
        rows.setdefault(y, []).append((a, b))
    for y, row in rows.items():
        row.sort()
        left, right = row[0]
        for a, b in row[1:]:
            if a > right:
                yield y, left, right
                left, right = a, b
            elif b > right:
                right = b
        yield y, left, right


def stroke_spans(points, radius, width, height):
    """The union of the round joins and rectangles of a stroked polyline."""
    x, y = points[0]
    yield from oval_spans(x, y, radius, radius, 0, width, height)
    for u, v in points[1:]:
        d = hypot(u-x, v-y)
        if d < .00001:
            continue
        a, b = (y-v)*radius/d, (u-x)*radius/d
        yield from polygon_spans([(x+a,y+b), (u+a,v+b), (u-a,v-b), (x-a,y-b)],
                                 width, height)
        yield from oval_spans(u, v, radius, radius, 0, width, height)
        x, y = u, v


def rect(x, y, w, h, r=0):
    if not r:
        return [(x,y), (x+w,y), (x+w,y+h), (x,y+h)]
    r = min(w/2, h/2, r)
    t = r * .44771525
    a, b = x+w, y+h
    return [(x+r,y), (a-r,y), (a-t,y,a,y+t,a,y+r), (a,b-r),
            (a,b-t,a-t,b,a-r,b), (x+r,b), (x+t,b,x,b-t,x,b-r),
            (x,y+r), (x,y+t,x+t,y,x+r,y)]


class Pen:
    """Transform logical coordinates to the canvas and clip every brush to the active mask."""

    def __init__(self, canvas, x=0, y=0, angle=0, scale=2, mask=None):
        self.canvas = canvas
        self.w, self.h = canvas.width, canvas.height
        self.x, self.y = x, y
        self.angle, self.scale = angle, scale
        self.a, self.b = cos(angle)*scale, sin(angle)*scale
        self.mask = mask

    def point(self, x, y):
        return (self.x + self.a*x - self.b*y, self.y + self.b*x + self.a*y)

    def local(self, x, y, degrees=0, scale=1):
        return Pen(self.canvas, *self.point(x, y), self.angle+radians(degrees),
                   self.scale*scale, self.mask)

    def linear(self, start, end, *colors):
        return Linear(self.point(*start), self.point(*end), colors, self.w)

    def radial(self, x, y, rx, ry, *colors, angle=0):
        return Radial(self.point(x, y), rx*self.scale, ry*self.scale,
                      self.angle+radians(angle), colors, self.w)

    def _paint(self, spans, brush, alpha=1):
        if isinstance(brush, str):
            brush = Solid(brush, alpha)
        self.canvas.paint(spans, brush, self.mask)

    def _points(self, path):
        return [self.point(x, y) for x, y in flatten(path)]

    def _stroke(self, points, width, color, alpha):
        spans = stroke_spans(points, width*self.scale/2, self.w, self.h)
        self._paint(merge_spans(spans), color, alpha)

    def path(self, path, fill, edge=None, width=1, alpha=1):
        points = self._points(path)
        if fill:
            self._paint(polygon_spans(points, self.w, self.h), fill, alpha)
        if edge:
            self._stroke(points + [points[0]], width, edge, alpha)

    def line(self, path, color, width, alpha=1):
        self._stroke(self._points(path), width, color, alpha)

    def oval(self, x, y, rx, ry, fill, edge=None, width=1, angle=0, alpha=1):
        cx, cy = self.point(x, y)
        a = self.angle + radians(angle)
        rx, ry = rx*self.scale, ry*self.scale

        def spans(dx, dy):
            return oval_spans(cx, cy, dx, dy, a, self.w, self.h)

        if edge and fill and alpha == 1:
            r = width*self.scale/2
            self._paint(spans(rx+r, ry+r), edge)
            if rx > r and ry > r:
                self._paint(spans(rx-r, ry-r), fill)
        else:
            if fill:
                self._paint(spans(rx, ry), fill, alpha)
            if edge:
                n = max(16, ceil(5*max(rx,ry)**.5))
                points = []
                for i in range(n):
                    u, v = rx*cos(2*pi*i/n), ry*sin(2*pi*i/n)
                    points.append((cx+cos(a)*u-sin(a)*v, cy+sin(a)*u+cos(a)*v))
                self._stroke(points+[points[0]], width, edge, alpha)

    def dot(self, x, y, r, color, alpha=1):
        self.oval(x, y, r, r, color, alpha=alpha)

    def mist(self, x, y, rx, ry, color, alpha, angle=0, power=2):
        brush = Mist(self.point(x,y), rx*self.scale, ry*self.scale,
                     self.angle+radians(angle), color, alpha, power)
        self.oval(x, y, rx, ry, brush, angle=angle)

    @contextmanager
    def clip(self, path):
        prev = self.mask
        mask = {}
        for y, left, right in polygon_spans(self._points(path), self.w, self.h):
            if prev is None:
                mask.setdefault(y, []).append((left, right))
            else:
                for a, b in prev.get(y, ()):
                    if right > a and left < b:
                        mask.setdefault(y, []).append((max(left,a), min(right,b)))
        self.mask = mask
        try:
            yield
        finally:
            self.mask = prev
