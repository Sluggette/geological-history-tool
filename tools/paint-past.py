"""Paints the crust as it looked in each past period, laid out on today's map.

Run only to change the pictures; the site itself has no build step. Run tools/build-plates.py first.
    pip install numpy pillow scipy pygplates netCDF4
    python tools/paint-past.py <data folder> <model folder> <heights zip> <repo root> [period ...]

The data and model folders are the ones build-plates.py reads. The zip holds the ancient heights of
Scotese and Wright (2018), 6-minute version, doi.org/10.5281/zenodo.5460860 (source 567).

How a picture is made, for each pixel of today's map:
  1. the PALEOMAP model says where that ground stood, and the ancient height there is read off;
  2. js/plates.js says at what latitude this globe draws it, and tools/paint-rules.json gives the
     climate belt, the ground that the rocks show was arid, and the shallow seas and ranges;
  3. today's relief supplies the fine texture that a map with 11-kilometre cells cannot hold.
Step 3 is decoration: hills smaller than about 50 kilometres are today's.
"""
import base64, io, json, os, re, sys, zipfile
import netCDF4
import numpy as np
import pygplates
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from heights import heights

SRC, MODEL, DEMS, OUT = sys.argv[1:5]
W, H = 4096, 2048
MA = dict(cam=510, ord=445, sil=425, dev=385, car=310, per=260, tri=220, jur=155, cre=90, pgn=50, fut=-250)
HERE = os.path.dirname(os.path.abspath(__file__))
RULES = json.load(open(os.path.join(HERE, "paint-rules.json")))
COVER = {k: np.array([int(c[i:i+2], 16) for i in (0, 2, 4)], np.float32) for k, c in
         re.findall(r"(\w+):\s*\{ colour:\"#(\w{6})\"", open(os.path.join(OUT, "js/terrain.js")).read())}

lat1 = 90 - (np.arange(H) + .5) * 180 / H; lon1 = (np.arange(W) + .5) * 360 / W - 180
lon0, lat0 = np.meshgrid(np.radians(lon1), np.radians(lat1))
XYZ = np.stack([np.cos(lat0) * np.cos(lon0), np.cos(lat0) * np.sin(lon0), np.sin(lat0)], -1).astype(np.float32)
now = heights(SRC, W, H)
z0 = np.maximum(now, 0)
fine = (z0 - gaussian_filter(z0, 5, mode=("nearest", "wrap"))) * (now > 0)          # today's small hills, about zero on average

def noise(size, seed):                  # smooth noise in space, so it does not streak near today's poles
    r = np.random.default_rng(seed); n = np.zeros((H, W), np.float32)
    for i in range(3):
        g = r.standard_normal((round(2 * 2**i / size) + 4,) * 3).astype(np.float32)
        n += map_coordinates(g, np.moveaxis((XYZ + 1.02) * 2**i / size, -1, 0), order=1, mode="wrap") / 2**i
    return n / n.std()
N1, N2 = noise(.11, 1), noise(.03, 2)

def turned(q, m):                       # rotate every pixel by the quaternion of its piece
    Q = q[m]; u, w = Q[..., :3], Q[..., 3:]
    t = 2 * np.cross(u, XYZ); return XYZ + w * t + np.cross(u, t)
def lonlat(v): return np.degrees(np.arctan2(v[..., 1], v[..., 0])), np.degrees(np.arcsin(np.clip(v[..., 2], -1, 1)))
def quat(rot):
    la, lo, an = rot.get_lat_lon_euler_pole_and_angle_degrees(); a, b, h = np.radians(la), np.radians(lo), np.radians(an) / 2
    return [np.cos(a) * np.cos(b) * np.sin(h), np.cos(a) * np.sin(b) * np.sin(h), np.sin(a) * np.sin(h), np.cos(h)]

# ---------- this globe's pieces ----------
P = json.loads(re.search(r"PLATE_MODEL = (.*);", open(os.path.join(OUT, "js/plates.js")).read())[1])
unpack = lambda s, t: np.frombuffer(base64.b64decode(s), t)
turns = unpack(P["turns"], "<i2").reshape(-1, len(P["ages"]), 4) / 32767
runs = unpack(P["look"], "<u2").reshape(-1, 2)
look = np.repeat(runs[:, 0], runs[:, 1]).reshape(360, 720)
motion = np.array([0] + P["piece"][::2])
png = base64.b64decode(re.search(r"base64,([^\"]+)", open(os.path.join(OUT, "img/past/pieces.js")).read())[1])
px = np.asarray(Image.open(io.BytesIO(png)).convert("RGB")).astype(int)
piece = px[..., 0] + 256 * px[..., 1]
piece = np.where(piece > 0, piece, look[(np.arange(H) * 360 // H)][:, (np.arange(W) * 720 // W)])
crust = px[..., 2] > 60
def turn_at(age):
    a = np.array(P["ages"], float); i = min(max(np.searchsorted(a, age) - 1, 0), len(a) - 2); t = (age - a[i]) / (a[i+1] - a[i])
    p, q = turns[:, i], turns[:, i+1]; q = q * np.where((p * q).sum(-1, keepdims=True) < 0, -1, 1)
    r = p * (1 - t) + q * t; return (r / np.linalg.norm(r, axis=-1, keepdims=True)).astype(np.float32)

# ---------- ancient heights, through the model they were made in ----------
old_model = pygplates.RotationModel(os.path.join(MODEL, "PALEOMAP/PALEOMAP_PlateModel.rot"))
def old_plates():
    wrap, items = pygplates.DateLineWrapper(0), []
    for f in pygplates.FeatureCollection(os.path.join(MODEL, "PALEOMAP/PALEOMAP_PlatePolygons.gpmlz")):
        b, e = f.get_valid_time()
        if e <= .01: items.append((min(b, 9999), f))
    items.sort(key=lambda t: t[0])                                     # oldest crust on top
    im = Image.new("I", (W, H)); d = ImageDraw.Draw(im)
    for _, f in items:
        for g in f.get_geometries():
            if isinstance(g, pygplates.PolygonOnSphere):
                for p in wrap.wrap(g, 2.0):
                    d.polygon([((q.get_longitude() + 180) / 360 * W, (90 - q.get_latitude()) / 180 * H) for q in p.get_exterior_points()],
                              fill=f.get_reconstruction_plate_id())
    return np.asarray(im)
OLD = old_plates()
def ancient(age):
    names = [n for n in zipfile.ZipFile(DEMS).namelist() if n.endswith("_%dMa.nc" % age) and "MACOSX" not in n]
    d = netCDF4.Dataset("m", memory=zipfile.ZipFile(DEMS).read(names[0]))
    e = np.asarray(d.variables["z"][:], np.float32)
    if d.variables["latitude"][0] < 0: e = e[::-1]
    ids, inv = np.unique(OLD, return_inverse=True)
    q = np.array([quat(old_model.get_rotation(float(age), int(i), 0.0, anchor_plate_id=0)) for i in ids], np.float32)
    lo, la = lonlat(turned(q, inv.reshape(OLD.shape)))
    return map_coordinates(e, [(90 - la) * 10, (lo + 180) * 10], order=1, mode="nearest")

def shape(polys):                       # soft mask of modern lon, lat polygons, with a ragged edge
    im = Image.new("L", (W, H)); d = ImageDraw.Draw(im)
    for p in polys: d.polygon([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in p], fill=255)
    m = gaussian_filter(np.asarray(im, np.float32) / 255, 16)
    return np.clip((m - .5 + N1 * .10 + N2 * .05) * 5 + .5, 0, 1)
def ridge(lines, width):
    im = Image.new("L", (W, H)); d = ImageDraw.Draw(im)
    for p in lines: d.line([((x + 180) / 360 * W, (90 - y) / 180 * H) for x, y in p], fill=255, width=width, joint="curve")
    m = gaussian_filter(np.asarray(im, np.float32) / 255, width * .55); return m / max(m.max(), 1e-6)
def ramp(v, stops):
    return np.stack([np.interp(v, [s[0] for s in stops], [int(s[1][i:i+2], 16) for s in stops]) for i in (1, 3, 5)], -1).astype(np.float32)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def paint(pid):
    age = MA[pid]
    if pid == "fut": e = now.copy()
    else:
        e = ancient(age)
        e = np.where(e > 5500, 5500, e)
        # rough ground grows out of high ground; plains keep only a hint of today's detail
        rough = np.clip(.10 + e / 2200, .10, .9)
        e = e + fine * rough * (e > 0) + N2 * np.clip(e * .06, 2, 45) * (e > -60)
    lat = lonlat(turned(turn_at(age), motion[piece]))[1]
    order = RULES["order"]
    k = order.index(pid) if pid in order else len(order)
    # belts, with a wavering edge and a gradual change
    belts = RULES["belts"][pid]; w = lat + N1 * 2.2 + N2 * .8
    col = np.zeros((H, W, 3), np.float32); tot = np.zeros((H, W, 1), np.float32)
    for a, b, name in belts:
        m = (smooth(a - 3, a + 3, w) if a > -90 else 1) * (1 - smooth(b - 3, b + 3, w) if b < 90 else 1)
        m = np.broadcast_to(m, (H, W))[..., None]; col += COVER[name] * m; tot += m
    col /= np.maximum(tot, 1e-4)
    arid = RULES["arid"].get(pid, [])
    if arid: m = shape([o["pts"] for o in arid])[..., None] * .92; col = col * (1 - m) + COVER["aridRock"] * m
    # seas and ranges that the height maps miss, or draw faintly
    seas = RULES["seas"].get(pid, [])
    if seas: m = shape([s["pts"] for s in seas]); e = np.where(m > .5, np.minimum(e, -40 - 60 * m + N2 * 12), e)
    rise = [r["pts"] for r in RULES["ranges"] if order.index(r["from"]) <= k <= order.index(r.get("to", "pgn"))] if pid != "fut" else []
    if rise: m = ridge(rise, 26); e = np.where(e > -40, np.maximum(e, m * (1500 + 500 * N2 * .6) * (e > -40)), e)
    green = pid not in ("cam", "ord", "sil")
    # colour varies with height, slope and chance, as real ground does
    lum = 1 + N1[..., None] * .045 + N2[..., None] * .05
    low = np.clip(1 - e / 500, 0, 1)[..., None] * (.10 if green else .05)
    col = col * lum; col = col * (1 - low) + col * np.array([.88, .97, .86], np.float32) * low
    line = 4300 - np.abs(lat) * 38                                        # where high ground turns bare, then white, in metres
    high = smooth(.38, .85, e / np.maximum(line, 500))[..., None]
    col = col * (1 - high * .75) + np.array([134, 118, 100], np.float32) * lum * high * .75
    snow = smooth(1.05, 1.5, e / np.maximum(line, 900))[..., None] * (0 if pid == "fut" else 1)
    col = col * (1 - snow) + np.array([232, 238, 242], np.float32) * snow
    sea = ramp(np.minimum(e, 0), [(-5000, "#0a1e3b"), (-3500, "#0f2f52"), (-2000, "#17456c"), (-700, "#2a6a90"), (-200, "#3d86a8"), (-60, "#4c9ab6"), (0, "#64adbf")])
    sea *= 1 + N1[..., None] * .03
    wet = smooth(8, -8, gaussian_filter(e, .6))[..., None]
    rgb = col * (1 - wet) + sea * wet
    # relief: slope to the east, slope to the north, and water
    s = gaussian_filter(np.where(e > 0, e, e * .25), .8, mode=("nearest", "wrap")); cell = 40075000 / W
    dx = (np.roll(s, -1, 1) - np.roll(s, 1, 1)) / (2 * cell * np.maximum(np.cos(np.radians(lat1)), .12))[:, None]
    dy = -np.gradient(s, axis=0) / cell
    rel = np.stack([128 + 127 * np.tanh(dx * 14), 128 + 127 * np.tanh(dy * 14), 255 * wet[..., 0]], -1)
    # nothing is drawn away from the crust, so leave it plain and small
    off = gaussian_filter((~crust).astype(np.float32), 3)[..., None]; off = np.where(off > .98, 1, 0)
    rgb = np.where(off, np.array([15, 47, 82]), rgb); rel = np.where(off, np.array([128, 128, 255]), rel)
    out = []
    for im, q in ((rgb, 74), (rel, 68)):
        b = io.BytesIO(); Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(b, "WEBP", quality=q, method=4); out.append(b.getvalue())
    with open(os.path.join(OUT, "img/past", pid + ".js"), "w") as f:
        f.write("/* Built by tools/paint-past.py: colour, then relief. Data URIs, so that the page also works from file://. */\n"
                "TEXTURES.%s = %s;\n" % (pid, json.dumps(["data:image/webp;base64," + base64.b64encode(b).decode() for b in out])))
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((1024, 512)).save("/tmp/past-" + pid + ".jpg")
    print(pid, "land %.0f%% of the crust" % (100 * (e[crust] > 0).mean()), [len(b) // 1024 for b in out], "KB", flush=True)

for pid in sys.argv[5:] or list(MA): paint(pid)
