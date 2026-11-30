#!/usr/bin/env python3
"""Techwood Homes (1936), traced from the architects' site plan.

Source: Burge and Stevens, "Site Plan, Techwood Project #1101", sheet A-1,
November 1934, photocopied for the Historic American Buildings Survey,
HABS GA-2257, photograph 10 (Library of Congress, item ga0662;
https://tile.loc.gov/storage-services/master/pnp/habshaer/ga/ga0600/ga0662/photos/042965pu.tif).
The plan's room schedule gives each group's units (Types A, C and D are
apartments; Type B, five and six rooms, are row houses; Group 111 is the
159-room dormitory). HABS GA-2257-C (Building 1) gives three storeys of
9 ft, flat roofs with stone coping and a stone band at the third-floor sills.

How the trace was made (see docs/campus-guidebook.md, "Tracing a lost
place from an old plan"):
  1. The 5000 x 3948 px TIFF was viewed in crops with a labelled 50 px grid.
  2. Seven street crossings that still exist were read off the plan and
     matched to today's OpenStreetMap streets (Techwood Drive is today's
     Centennial Olympic Park Drive; Merritts, Pine, Hunnicutt, Parker and
     the south end of Lovejoy keep their lines). A least-squares affine fit
     maps plan pixels to the map's metres (residuals 0.4-3.1 m; about
     0.155 m per pixel).
  3. Each building, drawn on the plan as a stepped outline of wings, is
     written below as the plan-pixel rectangles of its wings; their union
     is the footprint.
HABS numbers are given where the building's address puts it on a corner
of the plan (e.g. Building 3, 559 Techwood Drive and 129-135 Merritts
Avenue); the rest are left unnumbered.

Writes gatech/js/data/techwood.js.
"""
import json
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'gatech', 'js', 'data', 'techwood.js')

# plan px -> world (x east, z south, metres from Tech Tower)
CONTROL = [
    ((247, 2220), (251, 148)),    # Techwood Dr x North Ave
    ((1975, 2220), (244, 413)),   # Techwood Dr x Merritts Ave
    ((2808, 2050), (266, 535)),   # Techwood Dr x Pine St
    ((3665, 2054), (266, 666)),   # Techwood Dr x Hunnicutt St
    ((4153, 2054), (266, 740)),   # Techwood Dr x Parker St
    ((3665, 2745), (157, 666)),   # Lovejoy St x Hunnicutt St
    ((4153, 2745), (155, 738)),   # Lovejoy St x Parker St
]

# kind: apts (three storeys), rows (two-storey row houses), dorm, store, garage
B = [
    # group, kind, habs name (or ''), address, rects [x0, y0, x1, y1] in plan px
    (111, 'dorm', 'McDaniel Dormitory', '581–587 Techwood Drive',
     [[708, 1728, 1130, 1815], [708, 1815, 785, 2045], [1055, 1815, 1130, 2045]]),
    (101, 'apts', 'Building 1', '575–579 Techwood Drive',
     [[1270, 1740, 1325, 2050], [1240, 1765, 1270, 1820], [1240, 1970, 1270, 2030]]),
    (101, 'apts', 'Building 2', '569–573 Techwood Drive',
     [[1318, 1630, 1635, 1690], [1343, 1602, 1395, 1630], [1553, 1602, 1600, 1630]]),
    (101, 'apts', 'Building 3', '559 Techwood Drive and 129–135 Merritts Avenue',
     [[1635, 1795, 1680, 2050], [1650, 1970, 1920, 2030], [1840, 1505, 1900, 1970], [1810, 1530, 1840, 1680], [1810, 1835, 1840, 1900]]),
    (101, 'garage', 'Garages', '', [[1215, 1385, 1415, 1425]]),
    (101, 'garage', 'Garages', '', [[1558, 1385, 1897, 1425]]),
    (101, 'garage', 'Garages', '', [[1215, 1478, 1420, 1515]]),
    (101, 'garage', 'Garages', '', [[1558, 1478, 1747, 1515]]),
    (102, 'store', 'Store and Administration Building', '114–138 Merritts Avenue', [[2075, 1430, 2185, 1972]]),
    (103, 'apts', 'Building 4', '489–499 Techwood Drive and 115–119 Pine Street',
     [[2340, 1505, 2398, 1840], [2398, 1530, 2427, 1585], [2398, 1655, 2427, 1710], [2340, 1785, 2720, 1840],
      [2370, 1840, 2690, 1895], [2665, 1505, 2720, 1840], [2630, 1520, 2665, 1550], [2630, 1655, 2665, 1715]]),
    (103, 'garage', 'Garages', '', [[2338, 1385, 2720, 1428]]),
    (104, 'apts', 'Building 5', '467 Techwood Drive and 114–120 Pine Street',
     [[2900, 1495, 2985, 1585], [2980, 1585, 3035, 1890], [3035, 1600, 3070, 1660], [2980, 1810, 3210, 1875], [3115, 1780, 3170, 1810]]),
    (104, 'apts', 'Building 6', '465 Techwood Drive and 119–125 Hunnicutt Street',
     [[3430, 1590, 3490, 1900], [3450, 1495, 3570, 1590], [3400, 1600, 3430, 1660], [3275, 1820, 3490, 1875], [3300, 1780, 3355, 1820]]),
    (104, 'garage', 'Garages', '', [[3010, 1380, 3595, 1420]]),
    (105, 'apts', 'Building 7', '433 Techwood Drive and 120–126 Hunnicutt Street',
     [[3762, 1470, 3815, 1895], [3815, 1600, 3848, 1665], [3762, 1815, 3895, 1895], [3895, 1780, 3975, 1850]]),
    (105, 'apts', 'Building 8', '115–119 Parker Street',
     [[4018, 1465, 4075, 1700], [3985, 1490, 4018, 1550], [3985, 1700, 4075, 1780]]),
    (106, 'rows', 'Building 9', '112–126 Parker Street', [[4230, 1495, 4285, 1815]]),
    (106, 'rows', 'Building 11', '115–119 Mills Street', [[4478, 1495, 4538, 1815]]),
    (106, 'rows', 'Building 10', '403–411 Techwood Drive', [[4290, 1825, 4490, 1885]]),
    (106, 'garage', 'Garages', '', [[4200, 1395, 4555, 1435]]),
    (107, 'rows', 'Building 12', '428–440 Lovejoy Street', [[3765, 2545, 4090, 2605]]),
    (107, 'garage', 'Garages', '', [[3855, 2665, 3995, 2700]]),
    (108, 'apts', 'Building 13', '462–468 Techwood Drive and 157–161 Hunnicutt Street',
     [[3260, 2200, 3580, 2265], [3260, 2265, 3315, 2500], [3315, 2450, 3350, 2500], [3525, 2265, 3580, 2490], [3495, 2450, 3525, 2490]]),
    (108, 'apts', '', '', [[2925, 2200, 2985, 2520], [2895, 2225, 2925, 2290], [2895, 2435, 2925, 2490]]),
    (108, 'apts', '', '', [[2960, 2535, 3285, 2600], [2995, 2600, 3045, 2620], [3205, 2600, 3255, 2620]]),
    (108, 'garage', 'Garages', '', [[3325, 2665, 3580, 2700]]),
    (109, 'rows', 'Building 18', '184–194 Merritts Avenue', [[2055, 2475, 2115, 2700]]),
    (109, 'rows', '', '', [[2100, 2325, 2260, 2385], [2260, 2300, 2345, 2380]]),
    (109, 'rows', '', '', [[2335, 2462, 2615, 2522]]),
    (109, 'garage', 'Garages', '', [[2240, 2670, 2450, 2710]]),
    (110, 'apts', 'Building 20', '570–580 Techwood Drive',
     [[928, 2360, 1455, 2415], [928, 2415, 1010, 2550], [1010, 2465, 1040, 2520], [1165, 2415, 1215, 2450], [1350, 2360, 1455, 2450]]),
    (110, 'apts', 'Building 19', '562–568 Techwood Drive and 189–191 Merritts Avenue',
     [[1640, 2465, 1955, 2540], [1610, 2515, 1660, 2585], [1830, 2540, 1920, 2670]]),
    (110, 'apts', '', '', [[1453, 2560, 1590, 2610], [1480, 2610, 1525, 2650]]),
    (110, 'garage', 'Garages', '', [[1195, 2625, 1370, 2665]]),
]


def affine():
    P = np.array([c[0] for c in CONTROL], float)
    W = np.array([c[1] for c in CONTROL], float)
    A = np.c_[P, np.ones(len(P))]
    M, *_ = np.linalg.lstsq(A, W, rcond=None)
    r = A @ M - W
    return M, np.hypot(r[:, 0], r[:, 1])


def union_outline(rects):
    """The outline of a union of axis-aligned rectangles (one ring, the outer one)."""
    xs = sorted({v for r in rects for v in (r[0], r[2])})
    ys = sorted({v for r in rects for v in (r[1], r[3])})
    nx, ny = len(xs) - 1, len(ys) - 1
    full = np.zeros((ny, nx), bool)
    for x0, y0, x1, y1 in rects:
        full[ys.index(y0):ys.index(y1), xs.index(x0):xs.index(x1)] = True
    # directed boundary edges, keeping the filled side on the left (y down)
    edges = {}
    for j in range(ny):
        for i in range(nx):
            if not full[j, i]:
                continue
            if j == 0 or not full[j - 1, i]:
                edges[(xs[i + 1], ys[j])] = (xs[i], ys[j])          # top, right to left
            if j == ny - 1 or not full[j + 1, i]:
                edges[(xs[i], ys[j + 1])] = (xs[i + 1], ys[j + 1])  # bottom, left to right
            if i == 0 or not full[j, i - 1]:
                edges[(xs[i], ys[j])] = (xs[i], ys[j + 1])          # left, down
            if i == nx - 1 or not full[j, i + 1]:
                edges[(xs[i + 1], ys[j + 1])] = (xs[i + 1], ys[j])  # right, up
    # chain from the top-left-most point
    start = min(edges, key=lambda p: (p[1], p[0]))
    ring, p = [start], edges[start]
    while p != start and len(ring) < 10000:
        ring.append(p)
        p = edges[p]
    # drop collinear points
    out = []
    n = len(ring)
    for k in range(n):
        a, b, c = ring[k - 1], ring[k], ring[(k + 1) % n]
        if (a[0] == b[0] == c[0]) or (a[1] == b[1] == c[1]):
            continue
        out.append(b)
    return out


def main():
    M, res = affine()
    print('affine residuals (m):', ' '.join(f'{v:.1f}' for v in res))
    recs = []
    for k, (grp, kind, name, addr, rects) in enumerate(B):
        ring = union_outline(rects)
        world = [[round(float(x * M[0, 0] + y * M[1, 0] + M[2, 0]), 1), round(float(x * M[0, 1] + y * M[1, 1] + M[2, 1]), 1)] for x, y in ring]
        # chimney stacks: one on each wing of the dwellings, two on a long wing
        stacks = []
        if kind in ('apts', 'dorm', 'rows'):
            for x0, y0, x1, y1 in rects:
                w, h = (x1 - x0) * 0.155, (y1 - y0) * 0.155
                if w * h < 120:
                    continue
                pts = [((x0 + x1) / 2, (y0 + y1) / 2)]
                if max(w, h) > 30:
                    if w > h:
                        pts = [(x0 + (x1 - x0) * 0.27, (y0 + y1) / 2), (x0 + (x1 - x0) * 0.73, (y0 + y1) / 2)]
                    else:
                        pts = [((x0 + x1) / 2, y0 + (y1 - y0) * 0.27), ((x0 + x1) / 2, y0 + (y1 - y0) * 0.73)]
                for x, y in pts:
                    stacks.append([round(float(x * M[0, 0] + y * M[1, 0] + M[2, 0]), 1), round(float(x * M[0, 1] + y * M[1, 1] + M[2, 1]), 1)])
        recs.append({'id': f'tw{k}', 'group': grp, 'kind': kind, 'habs': name, 'addr': addr, 'ring': world, 'stacks': stacks})
    src = ('// Generated by tools/gen_techwood.py from the architects\' site plan of Techwood Homes\n'
           '// (Burge and Stevens, November 1934; HABS GA-2257, photograph 10). Do not edit by hand.\n'
           f'export const TECHWOOD_GRID = {round(float(np.arctan2(M[0, 1], M[0, 0])), 4)};   // the plan\'s long axis in the map (radians)\n'
           'export const TECHWOOD_PLAN = ' + json.dumps(recs, ensure_ascii=False) + ';\n')
    open(OUT, 'w').write(src)
    print(len(recs), 'buildings ->', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
