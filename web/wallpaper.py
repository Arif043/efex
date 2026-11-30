"""Draws the wallpaper of the workspace: ridges of hills behind each other under a low sun, once for the day
and once for the night. Each ridge is a sum of slow waves, so it reads as land and repeats nowhere.

Writes static/img/wall-day.svg and wall-night.svg: python3 web/wallpaper.py web/static/img"""
import math
import random
import sys
from pathlib import Path

WIDE, HIGH = 1600, 1000


def ridge(seed: int, base: float, swing: float) -> str:
    """One ridge as a closed path: a soft line across the picture, filled down to its lower edge."""
    rnd = random.Random(seed)
    waves = [(rnd.uniform(0.6, 1.4) * swing / (n + 1), rnd.uniform(0.7, 1.3) * (n + 1) * 1.1, rnd.uniform(0, math.tau)) for n in range(5)]
    height = lambda x: base + sum(a * math.sin(x / WIDE * math.tau * f + p) for a, f, p in waves)  # noqa: E731
    points = [(x, round(height(x), 1)) for x in range(-40, WIDE + 81, 40)]
    path = f"M{points[0][0]},{points[0][1]}"
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        path += f" Q{x0},{y0} {(x0 + x1) / 2},{(y0 + y1) / 2}"
    return path + f" L{WIDE + 80},{HIGH} L-40,{HIGH} Z"


def picture(sky: list, sun: tuple, ridges: list, stars: int) -> str:
    stops = "".join(f'<stop offset="{at}" stop-color="{colour}"/>' for at, colour in sky)
    land = ""
    for index, (seed, base, swing, top, low) in enumerate(ridges):
        land += (f'<linearGradient id="r{index}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/>'
                 f'<stop offset="1" stop-color="{low}"/></linearGradient><path d="{ridge(seed, base, swing)}" fill="url(#r{index})"/>')
    rnd = random.Random(7)
    sky_dots = "".join(f'<circle cx="{rnd.randrange(WIDE)}" cy="{rnd.randrange(520)}" r="{rnd.choice((0.8, 1, 1.4))}" fill="#fff" opacity="{rnd.uniform(0.25, 0.8):.2f}"/>'
                       for _ in range(stars))
    x, y, size, core, halo = sun
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDE} {HIGH}" preserveAspectRatio="xMidYMax slice">'
            f'<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">{stops}</linearGradient>'
            f'<radialGradient id="glow"><stop offset="0" stop-color="{halo}" stop-opacity="0.9"/><stop offset="1" stop-color="{halo}" stop-opacity="0"/></radialGradient></defs>'
            f'<rect width="{WIDE}" height="{HIGH}" fill="url(#sky)"/>{sky_dots}'
            f'<circle cx="{x}" cy="{y}" r="{size * 5}" fill="url(#glow)"/><circle cx="{x}" cy="{y}" r="{size}" fill="{core}"/>{land}</svg>\n')


DAY = picture(
    sky=[(0, "#dfe9fb"), (0.45, "#eef0f8"), (0.68, "#ffe6d0"), (0.82, "#ffc79a")],
    sun=(1090, 640, 62, "#fff3e0", "#ff9a4d"),
    ridges=[(11, 690, 46, "#f3b79a", "#f7cdb6"), (23, 760, 54, "#d98a78", "#e6a998"), (37, 830, 60, "#8f5f7a", "#b07f93"),
            (41, 895, 50, "#4a3a5e", "#5f4b74"), (53, 950, 40, "#2a2440", "#2a2440")],
    stars=0)
NIGHT = picture(
    sky=[(0, "#070b18"), (0.5, "#131a36"), (0.72, "#3a2447"), (0.86, "#8a4526")],
    sun=(1090, 700, 46, "#ffd9a8", "#ff7a1f"),
    ridges=[(11, 690, 46, "#4a2c44", "#3a2440"), (23, 760, 54, "#2f2140", "#281c38"), (37, 830, 60, "#1c1830", "#17142a"),
            (41, 895, 50, "#100f20", "#0c0b1a"), (53, 950, 40, "#06060e", "#06060e")],
    stars=70)
target = Path(sys.argv[1])
(target / "wall-day.svg").write_text(DAY, encoding="utf-8")
(target / "wall-night.svg").write_text(NIGHT, encoding="utf-8")
