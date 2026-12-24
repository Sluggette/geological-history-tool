"""Turns a published plate model into the moving pieces the globe draws.

Run only to change them; the site itself has no build step.
    pip install numpy pillow scipy contourpy pygplates
    python tools/build-plates.py <data folder> <model folder> <repo root>

The data folder is the one tools/build-textures.py reads (only the height tiles are used).
The model folder must hold two published models, as kept in github.com/GPlates/gplates-web-service:
  MERDITH2021/1000_0_rotfile_Merdith_et_al.rot, MERDITH2021/shapes_static_polygons_Merdith_et_al.gpmlz
  PALEOMAP/PALEOMAP_PlateModel.rot, PALEOMAP/PALEOMAP_PlatePolygons.gpmlz    (its future rotations only)

Writes js/plates.js (motions, mesh, lookup, plain outlines) and img/past/pieces.js (which piece each
pixel of today's map belongs to). Every position from 540 million years ago to today is the 2021 model's.
"""
import base64, collections, io, json, os, sys
import numpy as np
import pygplates
from contourpy import contour_generator
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from heights import heights

SRC, MODEL, OUT = sys.argv[1:4]
W, H = 4096, 2048
OLD, STEP, FUTURE = 540, 10, 250
MERGE = .35                         # degrees: plates that stay closer than this all the way are drawn as one
CELL = 3                            # degrees: size of the mesh the pieces are cut from

def rasterise(path):
    """Which polygon covers each pixel of today's map: ocean floor first, continents over it."""
    wrap, items = pygplates.DateLineWrapper(0), []
    for f in pygplates.FeatureCollection(path):
        born, dies = f.get_valid_time()
        if dies > .01: continue
        items.append((str(f.get_feature_type()) != "gpml:Basin", -min(born, 9999), f))
    items.sort(key=lambda t: t[:2])
    im = Image.new("I", (W, H)); d = ImageDraw.Draw(im); table = [(0, 0, 0)]
    for land, born, f in items:
        table.append((f.get_reconstruction_plate_id(), -born, land))
        for g in f.get_geometries():
            if not isinstance(g, pygplates.PolygonOnSphere): continue
            for p in wrap.wrap(g, 2.0):
                d.polygon([((q.get_longitude() + 180) / 360 * W, (90 - q.get_latitude()) / 180 * H)
                           for q in p.get_exterior_points()], fill=len(table) - 1)
    return np.asarray(im), np.array(table).round().astype(int)

def quat(rot):
    lat, lon, ang = rot.get_lat_lon_euler_pole_and_angle_degrees()
    a, b, h = np.radians(lat), np.radians(lon), np.radians(ang) / 2
    q = np.array([np.cos(a) * np.cos(b) * np.sin(h), np.cos(a) * np.sin(b) * np.sin(h), np.sin(a) * np.sin(h), np.cos(h)])
    return q if q[3] >= 0 else -q
def apart(p, q): return np.degrees(2 * np.arccos(np.clip(np.abs((p * q).sum(-1)), 0, 1)))

z = heights(SRC, W, H)
index, table = rasterise(os.path.join(MODEL, "MERDITH2021/shapes_static_polygons_Merdith_et_al.gpmlz"))
past = pygplates.RotationModel(os.path.join(MODEL, "MERDITH2021/1000_0_rotfile_Merdith_et_al.rot"))
land = table[index, 2] == 1
keep = (land & (z > -2600)) | (~land & (z > -120))           # continents to the foot of the shelf, and young islands
area = np.cos(np.radians(90 - (np.arange(H) + .5) * 180 / H))[:, None] * np.ones((1, W))

# ---------- one motion for each family of plates that never part ----------
ages = list(range(0, OLD + 1, STEP))
plate, born = table[index, 0], np.minimum(table[index, 1], 600)
# The model joins two older ones at 410 million years ago, and some of its outlines start at the join. On the
# old cores of North America, Greenland and East Antarctica that date is an artefact, so the ground is kept.
born = np.where((born >= 400) & (born <= 420) & np.isin(plate, (101, 102, 802)), 600, born)
size = collections.Counter()
for p, w in zip(plate[keep], area[keep]): size[int(p)] += w
size = {p: s for p, s in size.items() if s > 25}
track = {p: np.array([quat(past.get_rotation(float(t), p, 0.0, anchor_plate_id=0)) for t in ages]) for p in size}
oldest = {p: 0 for p in size}
for k in np.unique(index[keep]):
    p, b, _ = table[k]
    if p in oldest: oldest[p] = max(oldest[p], min(b, 600))
heads, group = [], {}
for p in sorted(size, key=lambda p: -size[p]):
    n = min(len(ages), int(np.ceil(oldest[p] / STEP)) + 1)
    for i, h in enumerate(heads):
        m = min(n, int(np.ceil(oldest[h] / STEP)) + 1)
        if m >= n and apart(track[p][:n], track[h][:n]).max() < MERGE: group[p] = i; break
    else: group[p] = len(heads); heads.append(p)
print(len(size), "plates,", len(heads), "motions")

# ---------- the future, from the PALEOMAP model ----------
pindex, ptable = rasterise(os.path.join(MODEL, "PALEOMAP/PALEOMAP_PlatePolygons.gpmlz"))
ahead = pygplates.RotationModel(os.path.join(MODEL, "PALEOMAP/PALEOMAP_PlateModel.rot"))
gmap = np.full(int(plate.max()) + 2, -1); 
for p, g in group.items(): gmap[p] = g
gid = np.where(keep, gmap[plate], -1)
later_ages = list(range(50, FUTURE + 1, 50)); later = []
for g in range(len(heads)):
    votes = collections.Counter(); m = gid == g
    for k, w in zip(ptable[pindex[m], 0], area[m]): votes[int(k)] += w
    best = [k for k, _ in votes.most_common() if k][:1] or [0]
    later.append([quat(ahead.get_rotation(-float(t), best[0], 0.0, anchor_plate_id=0)) for t in later_ages])

# ---------- pieces: a motion and the age at which the crust first appears ----------
bucket = np.where(born >= OLD, 600, (born / 10).round() * 10).astype(int)
code = np.where(gid >= 0, gid * 1000 + bucket, -1)
tally = collections.Counter()
for c, w in zip(code[gid >= 0], area[gid >= 0]): tally[int(c)] += w
pieces = sorted(c for c, s in tally.items() if s > 12)
number = {c: i + 1 for i, c in enumerate(pieces)}
lut = np.zeros(max(tally) + 2, np.int32)
for c, i in number.items(): lut[c] = i
piece = np.where(code >= 0, lut[code], 0)
# slivers too small to keep take the nearest piece
near = distance_transform_edt(piece == 0, return_distances=False, return_indices=True)
filled = piece[near[0], near[1]]
piece = np.where(keep, filled, 0)
print(len(pieces), "pieces")
soft = np.clip((gaussian_filter(z, 2) + 2600) / 2300, 0, 1); soft = np.where(land | (z > -120), soft, 0)
soft = gaussian_filter((keep * soft).astype(np.float32), 2)
# let the piece number run a little past the edge of the crust, so that the fade has something to sit on
grown = np.where((distance_transform_edt(piece == 0) < 7), filled, 0); grown = np.where(piece > 0, piece, grown)
rgb = np.stack([grown & 255, grown >> 8, np.clip(soft * 255, 0, 255)], -1).astype(np.uint8)
rgb[..., 2] &= 0xF0                                          # sixteen steps are plenty and compress far better
b = io.BytesIO(); Image.fromarray(rgb).save(b, "PNG", optimize=True)
os.makedirs(os.path.join(OUT, "img/past"), exist_ok=True)
with open(os.path.join(OUT, "img/past/pieces.js"), "w") as f:
    f.write("/* Built by tools/build-plates.py. A data URI, so that the page also works from file://. */\n"
            'TEXTURES.pieces = "data:image/png;base64,%s";\n' % base64.b64encode(b.getvalue()).decode())
print("pieces.png", len(b.getvalue()) // 1024, "KB")

# ---------- mesh: which cells of a grid on today's map each piece needs, and how full each is ----------
gw, gh = 360 // CELL, 180 // CELL
row = (np.arange(H) * gh // H)[:, None] * np.ones((1, W), int); col = (np.arange(W) * gw // W)[None] * np.ones((H, 1), int)
cells, starts = [], []
flat = (row * gw + col)
for i in range(1, len(pieces) + 1):
    starts.append(len(cells)); cells += sorted(set(flat[grown == i].tolist()))
starts.append(len(cells))
print(len(cells), "cells")

# ---------- lookup from a modern place to its motion ----------
look = np.array([[filled[int((r + .5) * H / 360), int((c + .5) * W / 720)] for c in range(720)] for r in range(360)]).ravel()
runs, prev, n = [], look[0], 0
for v in look:
    if v == prev: n += 1
    else: runs += [int(prev), n]; prev, n = v, 1
runs += [int(prev), n]

# ---------- plain outlines of today's land, cut by piece ----------
def simplify(p, tol):
    keepp = np.zeros(len(p), bool); keepp[[0, -1]] = True; st = [(0, len(p) - 1)]
    while st:
        a, c = st.pop()
        if c - a < 2: continue
        q, v = p[a+1:c] - p[a], p[c] - p[a]; L = np.hypot(*v)
        dd = np.hypot(*q.T) if L < 1e-9 else np.abs(q[:, 0] * v[1] - q[:, 1] * v[0]) / L
        i = int(dd.argmax())
        if dd[i] > tol: keepp[a+1+i] = True; st += [(a, a+1+i), (a+1+i, c)]
    return p[keepp]
dry = np.where(z > 0, filled, 0)[::4, ::4]; hh, ww = dry.shape
lon, lat = (np.arange(ww) + .5) * 360 / ww - 180, 90 - (np.arange(hh) + .5) * 180 / hh
outlines = []
for i in range(1, len(pieces) + 1):
    m = (dry == i).astype(float)
    if m.sum() < 6: continue
    m = np.pad(m, 1); x = np.concatenate([[-180.], lon, [180.]]); y = np.concatenate([[90.], lat, [-90.]])
    for l in contour_generator(x, y, m).lines(.35):
        l = simplify(np.asarray(l), .35)
        if len(l) > 4 and np.ptp(l, 0).max() > 1.2: outlines.append([i] + [round(float(v), 1) for v in l[:-1].ravel()])
print(len(outlines), "outlines,", sum(len(o) // 2 for o in outlines), "points")

pack = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()
q = np.array([track[h] for h in heads])                      # motions x ages x 4
q = np.concatenate([np.array(later)[:, ::-1], q], 1)         # future first, oldest last
with open(os.path.join(OUT, "js/plates.js"), "w") as f:
    f.write("/* Built by tools/build-plates.py from Merdith et al. (2021), and for the future from Scotese's PALEOMAP\n"
            "   model. js/motion.js reads this; the numbers are packed as base64 to keep the file small.\n"
            "   ages: when each stored position applies, in millions of years ago (negative is the future)\n"
            "   turns: a unit quaternion for each motion at each age, x y z w, as 16-bit integers\n"
            "   piece: for each piece of crust, its motion and the age at which it first exists (600: always)\n"
            "   cells, starts: the grid cells of today's map that each piece touches\n"
            "   look: run lengths of the piece under each half degree of today's map\n"
            "   outlines: today's coast cut by piece, for browsers that cannot draw the imagery */\n")
    f.write("const PLATE_MODEL = " + json.dumps(dict(
        cell=CELL, ages=[-t for t in later_ages[::-1]] + ages, turns=pack(np.round(q * 32767), "<i2"),
        piece=[v for c in pieces for v in (c // 1000, c % 1000)], ids=[int(h) for h in heads],
        cells=pack(cells, "<u2"), starts=starts, look=pack(runs, "<u2"), outlines=outlines), separators=(",", ":")) + ";\n")
print("js/plates.js", os.path.getsize(os.path.join(OUT, "js/plates.js")) // 1024, "KB")
np.savez_compressed("/tmp/pieces.npz", filled=filled, piece=piece, motion=np.array([-1] + [c // 1000 for c in pieces]),
                    first=np.array([0] + [c % 1000 for c in pieces]), q=q, ages=np.array([-t for t in later_ages[::-1]] + ages))
