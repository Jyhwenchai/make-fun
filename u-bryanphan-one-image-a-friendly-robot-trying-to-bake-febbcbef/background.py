"""A sunlit kitchen wall and pale wooden floor behind the little baker."""

from random import Random

from flour import dust, smudge
from shapes import rect


def pantry(p):
    p.path([(818,577), (1025,577), (1025,632), (858,624)], 'c59766', alpha=.15)
    p.path(rect(864,590,18,60,5), 'dab387')
    p.path([(867,626), (903,591), (918,591), (880,644)], 'ddb589')
    p.path(rect(817,572,262,27,7), p.linear((0,572),(0,598),'e8c49c','dbab79'),
           'c79768', 3)
    p.line([(826,579),(1024,579)], 'fbe1b5', 4)
    p.line([(971,591),(1005,591)], 'bd8d62', 2, .55)

    def jar(x, height, w, lid, contents):
        q = p.local(x, 573)
        q.oval(6,0,w+5,4,'c69461',alpha=.4)
        a = height
        shape = [(-w+13,-a+3), (-w+13,-a+19),
                 (-w+13,-a+26,-w,-a+24,-w,-a+39), (-w,-13),
                 (-w,-5,-w+5,0,-w+14,0), (w-14,0),
                 (w-4,0,w,-5,w,-13), (w,-a+39),
                 (w,-a+24,w-13,-a+26,w-13,-a+19), (w-13,-a+3)]
        q.path(shape, q.linear((-w,0),(w,0),'fff6d9','f4ebce','dfd5b3'), 'cdb28c', 3)
        q.path([(-w+5,-a*.47), (-14,-a*.52,4,-a*.36,w-5,-a*.49),
                (w-5,-15), (w-5,-9,w-9,-5,w-15,-5),
                (-w+14,-5), (-w+7,-5,-w+5,-8,-w+5,-16)], contents)
        q.path(rect(-w+6,-a,w*2-12,19,5),lid,'c7a881',3)
        q.line([(-w+13,-a+6),(1,-a+6)],'fff5d5',3,.72)
        q.line([(-w+10,-a+43),(-w+10,-25)],'fffbe3',6,.8)
        q.dot(-w+13,-a+35,3,'fffce9',.8)

    jar(872,102,34,'e7b895','f9e9c3')
    jar(962,143,42,'b9cbb0','e6c59a')



def footprint(p, x, y, angle, seed, size):
    q = p.local(x,y,angle,size)
    # Flour pressed into the separate heel and toe, with two tread grooves.
    q.mist(2,0,57,21,'fff8e1',.58)
    heel = rect(-42,-11,22,23,7)
    toe = [(-12,-10),(8,-14,40,-17,42,-2),(46,13,8,15,-12,10)]
    for part in (heel,toe):
        q.path(part,'fffbe6',alpha=.82)
        with q.clip(part):
            dust(q,0,0,60,17,seed,106,1.1)
    for w in (0,10):
        q.line([(w,-5),(w+2,1,w+1,4,w,6)],'eecb90',2.5,.83)
    dust(q,0,0,57,20,seed+43,60,1.16)
    dust(q,38,-4,24,15,seed+60,31,1.1)


def floor(p):
    p.path(rect(0,787,1024,26),p.linear((0,787),(0,813),'f5dcac','f2cf99'))
    p.line([(0,787),(1024,787)],'d5a776',3,.5)
    p.line([(0,791),(1024,791)],'ffedd0',3)
    p.path(rect(0,812,1024,212),
           p.linear((0,812),(0,1024),(0,'db9f6d'),(.05,'eebb83'),
                    (.32,'f3c58c'),(1,'ffd8a2')))
    p.path([(0,813), (185,813), (346,1024), (0,1024)],'fff3bf',alpha=.37)
    p.path([(269,813),(565,813),(732,1024),(430,1024)],'fff7cd',alpha=.5)
    p.path([(853,813),(1024,813),(1024,1024),(1012,1024)],'c58661',alpha=.1)
    seams = [(125,812),(302,812),(510,812),(746,812),(918,812)]
    for x,y in seams:
        e = x + (x-493)*.88
        p.line([(x,y),(e,1024)],'c38d5b',2.8,.44)
        p.line([(x+5,y),(e+6,1024)],'fff1c4',3,.58)
    for y in (866, 931):
        p.line([(0,y),(1024,y)],'c88a5d',3,.35)
        p.line([(0,y+4),(1024,y+4)],'fff2cb',3,.64)
    rng = Random(265)
    for _ in range(49):
        x, y, w = rng.randrange(-48,1015), rng.randrange(826,1024), rng.randrange(16,112)
        p.oval(x,y,w, rng.uniform(.65,1.9), rng.choice(('c8874c','fff3c8')),alpha=.18)
    p.mist(540,950,327,50,'9d5329',.36,power=1.3)
    p.mist(467,953,198,27,'8f4423',.36)
    footprint(p,70,991,-15,93,1.1)
    footprint(p,156,949,-5,32,.95)
    footprint(p,230,982,-10,47,1)
    smudge(p,317,958,48,5,83,0,.73)
    dust(p,418,964,134,18,421,133,1.31)
    dust(p,611,971,74,14,98,45,1.2,angle=3)


def kitchen(p):
    # Distances here are the intercepts of the window edges at the ceiling.
    bands = [(-680,'e6c495'),(-482,'f5d8aa'),(-424,'fff5d6'),(-160,'fff8dc'),
             (-107,'ffe7bc'),(-50,'ffebc5'),(6,'fffce6'),(228,'fff8dc'),
             (304,'ffe6bb'),(385,'ffefd2'),(616,'ffe9c9'),(1060,'eed0a9')]
    beam = p.linear((-680,0),(560,-785.6),
                    *[((x+680)/1740,c) for x,c in bands])
    p.path(rect(0,0,1024,1024),beam)
    pantry(p.local(5,-15))
    floor(p)
    rng = Random(9586)
    for _ in range(64):
        x, y = rng.uniform(30,960), rng.uniform(54,774)
        if x > 770 and y > 415:
            continue
        r = rng.uniform(1.1,3.8)
        if r > 3.2:
            p.mist(x,y,r*4,r*4,'fffefd',.72)
        p.dot(x,y,r,'ffffff',.87)
