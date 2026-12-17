import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True

from background import kitchen
from canvas import Canvas, png
from loaf import bread
from mechanics import arms, grip, palms
from outfit import feet, outfit
from robot import head
from shapes import Pen


def render():
    canvas = Canvas(1024, 1024)
    p = Pen(canvas)
    kitchen(p)
    feet(p)
    arms(p)
    outfit(p)
    head(p)
    # Three layers share the tilt so the fingertips wrap over the crust.
    prize = p.local(7, -22, 1.3)
    palms(prize)
    bread(prize)
    grip(prize)
    return png(canvas.downsample())


def main():
    data = render()
    path = '/output/entry.png'
    try:
        os.makedirs('/output', exist_ok=True)
        with open(path, 'wb') as out:
            out.write(data)
    except OSError:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'entry.png')
        with open(path, 'wb') as out:
            out.write(data)
    print(f'{path}  1024x1024  {len(data)} bytes')


if __name__ == '__main__':
    main()
