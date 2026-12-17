"""Powder on surfaces, and a few glints in the light."""

import math
from random import Random


def dust(p, x, y, rx, ry, seed, count=55, size=1, angle=0, opacity=1, color='fffef1'):
    rng = Random(seed)
    q = p.local(x, y, angle)
    for _ in range(count):
        a = rng.random() * math.tau
        r = rng.random() ** .68
        u, v = rx * r * math.cos(a), ry * r * math.sin(a)
        radius = (.45 + rng.random()**2 * 1.95) * size
        q.dot(u, v, radius, color, (.4 + .6*rng.random()) * opacity)


def smudge(p, x, y, rx, ry, seed, angle=0, opacity=1):
    """A soft powdery center, some little clumps and loose flour at the edges."""
    rng = Random(seed)
    q = p.local(x, y, angle)
    q.mist(0, 0, rx*1.3, ry*1.6, 'fffefa', .8*opacity, power=1.5)
    for _ in range(28):
        a = rng.uniform(0, math.tau)
        r = rng.random() ** .76
        w = ry * rng.uniform(.12,.49)
        q.oval(rx*r*math.cos(a), ry*r*math.sin(a), w*1.35, w,
               'fffef7', alpha=rng.uniform(.38,.92)*opacity)
    dust(q, 0, 0, rx*1.65, ry*2.3, seed+107, 38, min(1.2,ry/8), opacity=opacity)


def glint(p, x, y, size, angle=0):
    q = p.local(x, y, angle, size/40)
    star = [(0,-40), (4,-11,8,-6,29,0), (9,4,5,10,0,40),
            (-5,11,-8,6,-29,0), (-8,-6,-4,-10,0,-40)]
    q.mist(0, 0, 58, 60, 'ffdf61', .25)
    q.path(star, q.linear((-11,-27), (10,29), 'fffda3','ffda37','ffae2e'),
           'd47a24', 3.8)
    q.path([(0,-26), (0,0), (-17,0), (-5,-4,-3,-7,0,-26)], 'fffcdc')
