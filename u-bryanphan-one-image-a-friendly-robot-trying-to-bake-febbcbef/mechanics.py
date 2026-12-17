"""The baker's articulated arms, accordion tubing and little gripping hands."""

from math import atan2, degrees, hypot

from flour import dust, smudge
from shapes import rect


INK = '482a1c'
SEAM = '795039'
CHINA = ('fffef7','fff5de','eac89f','b98770')
MINT = ('c4f4d5','75d8b6','389f8b','286b60')


def between(p, start, end):
    dx, dy = end[0]-start[0], end[1]-start[1]
    return p.local(*start, degrees(atan2(-dx,dy))), hypot(dx,dy)


def tube(p, start, end, radius, segments):
    q, length = between(p, start, end)
    r = radius
    q.path(rect(-r,0,2*r,length,r*.4),'604a41',INK,8)
    metal = q.linear((-r,0),(r,0),(0,'927263'),(.14,'b9a992'),(.24,'ffffe1'),
                     (.36,'d8d4bf'),(.54,'a5aba2'),(.82,'766265'),
                     (.93,'695658'),(1,'af7e5c'))
    step = length/segments
    for j in range(segments):
        y = j*step
        q.path([(-r,y),(-r+7,y+6,r-7,y+6,r,y),
                (r+2,y+4,r+2,y+step-4,r,y+step),
                (r-7,y+step+6,-r+7,y+step+6,-r,y+step),
                (-r-2,y+step-4,-r-2,y+4,-r,y)],metal, INK, 3.6)
        q.line([(-r+4,y+6),(-8,y+9,-3,y+9,4,y+9)],'fff6cf',1.9,.64)
        q.line([(-r+6,y+step),(-1,y+step+5,7,y+step+4,r-4,y+step)],
               '683623',2.9,.26)
    q.mist(0,22,24,33,'713524',.58)
    q.mist(0,length-18,23,45,'78371c',.4)
    return q


def bolt(p, x, y, radius, angle=32):
    q = p.local(x,y,angle,radius/13)
    q.dot(1,2.2,13,'73543f',.4)
    q.oval(0,0,13,13,q.radial(-6,-4,20,20,'fffcc7','ffc15e','cd7040'),INK,3.6)
    q.line([(-7,0),(7,0)],INK,4)
    q.line([(-6,3),(5,3)],'ffe59b',1.5)


def joint(p, x, y, r, slot):
    q = p.local(x,y,0,r/32)
    q.oval(0,0,32,32,q.radial(-16,-17,55,55,*CHINA),INK,7)
    q.oval(0,0,21,21,q.radial(-8,-11,36,38,*MINT),SEAM,3)
    bolt(q,0,0,10,slot)
    q.oval(-15,-19,6,2,'ffffff',angle=-39)


def cuff(p, wrist, elbow):
    q, _ = between(p,wrist,elbow)
    q.path(rect(-31,-17,62,47,10),q.linear((-32,0),(33,0),*CHINA),INK,7)
    q.path([(-33,-15),(0,-7,18,-12,31,-16),(32,8),
            (25,15,-22,16,-33,7),(-33,-15)],q.linear((-31,0),(32,0),*MINT),INK,5)
    q.line([(-24,-2),(-11,3)],'e1ffda',3.6,.84)
    q.line([(-22,19),(-9,24,2,22,5,22)],'fffefa',3)


def arms(p):
    left, right = (177,663), (750,610)
    upper_l = tube(p, left,(373,789),20,10)
    lower_l = tube(p, (261,444),left,21,11)
    upper_r = tube(p, right,(545,782),20,11)
    lower_r = tube(p, (721,383),right,21,11)
    smudge(lower_l,-2,94,9,16,35,23,.95)
    dust(lower_l,1,95,25,39,9,54,.87)
    smudge(lower_l,8,82,5,7,41,16,.77)
    smudge(upper_l,-1,73,10,8,118,17,.8)
    smudge(lower_r,6,114,10,18,41,-32)
    dust(lower_r,3,118,25,46,43,44,1.2,angle=-12)
    smudge(upper_r,1,106,10,10,19,32,.9)
    joint(p,*left,33,-27)
    joint(p,*right,33,40)
    joint(p,363,781,34,17)
    joint(p,550,776,34,22)
    cuff(p,(261,444),left)
    cuff(p,(721,383),right)
    p.mist(164,641,41,40,'ffd976',.24)
    p.mist(228,478,40,86,'ffce76',.18,19)
    p.mist(711,432,24,74,'ffde8c',.15,-7)
    # Unequal little wobbles at the elbows.
    p.line([(139,592),(125,610,123,632,127,643)],'99552c',6)
    p.line([(118,584),(112,590,107,604,107,608)],'b37641',5)
    p.line([(787,483),(799,499,801,521,798,535)],'99552c',6)
    p.line([(807,474),(815,484,817,490,818,498)],'b37641',5)


def palm(q):
    q.path([(-43,-13),(-45,6,-42,29,-20,38),(-8,45,11,43,25,34),
            (44,23,45,1,42,-12)],q.radial(-25,8,57,49,*CHINA),INK,8)


def palms(p):
    palm(p.local(276,416,13))
    palm(p.local(712,345,-13))


def fingers(q, side):
    # Two fingers curl over the crust, with a thumb opposing them.
    for x,y,angle in [(31*side,-13,side*17),(3*side,-19,side*4)]:
        a = q.local(x,y,angle)
        a.mist(4,-6,24,26,'68210a',.69)
        a.path(rect(-15,-21,30,43,15),a.radial(-7,-10,27,36,*CHINA), INK,6.8)
        a.line([(-8,-8),(-7,-13,-4,-14,0,-14)],'ffffff',3.4)
        a.line([(-6,10),(-3,12,3,12,6,10)],'aa8161',2.5)
    a = q.local(-29*side,-1,36*side)
    a.path(rect(-16,-24,32,51,16),a.radial(-9,-10,31,42,*CHINA),INK,7)
    a.line([(-8,-7),(-8,-14,-4,-17,2,-17)],'ffffff',3.4)
    q.line([(-9,23),(-4,26,4,27,9,23)],'b17f60',2.8)


def grip(p):
    fingers(p.local(276,416,13),-1)
    fingers(p.local(712,345,-13),1)
