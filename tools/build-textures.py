"""Builds the three map textures of today's globe, the coastline and the plate boundaries.

Run only to change them; the site itself has no build step.
    pip install numpy pillow pyshp scipy
    python tools/build-textures.py <data folder> <repo root>

The data folder must hold (sources are listed in js/sources.js, group "today"):
  bmng.jpg                NASA Blue Marble Next Generation, 5400 x 2700 (from the PyPI package basemap-data)
  tiles/<x>_<y>.png       zoom 5 of the Terrain Tiles on AWS, "terrarium" encoding
                          (ocean floor from ETOPO1, land mostly from SRTM and GMTED2010)
  Ecoregions2017.shp      RESOLVE Ecoregions 2017
  ne_10m_land, ne_50m_land, ne_50m_lakes, ne_50m_rivers_lake_centerlines,
  ne_50m_antarctic_ice_shelves_polys  (.geojson, Natural Earth)
  steps.json              PB2002_steps.json from github.com/fraxen/tectonicplates
"""
import base64, io, json, os, sys
import numpy as np
import shapefile
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates, gaussian_filter
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]
W, H = 5400, 2700
src = lambda n: os.path.join(SRC, n)
geo = lambda n: json.load(open(src(n + ".geojson")))["features"]

# ---------- heights, from Web Mercator tiles to plain longitude and latitude ----------
def heights():
    n, t = 32, 256
    m = np.zeros((n * t, n * t), np.float32)
    for x in range(n):
        for y in range(n):
            a = np.asarray(Image.open(src(f"tiles/{x}_{y}.png")).convert("RGB")).astype(np.float32)
            m[y*t:y*t+t, x*t:x*t+t] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    m = gaussian_filter(m, .6, mode=("nearest", "wrap"))
    lat = np.radians(90 - (np.arange(H) + .5) * 180 / H)
    lat = np.clip(lat, -np.radians(85.05), np.radians(85.05))
    my = (1 - np.arcsinh(np.tan(lat)) / np.pi) / 2 * n * t - .5
    mx = (np.arange(W) + .5) / W * n * t - .5
    yy, xx = np.meshgrid(my, mx, indexing="ij")
    z = map_coordinates(m, [yy, xx], order=1, mode="nearest").astype(np.float32)
    # the tiles stop at 85 degrees; past that, ease into the average height of the last good row
    deg = np.abs(90 - (np.arange(H) + .5) * 180 / H)
    n0, s0 = z[deg < 84.6][0].mean(), z[deg < 84.6][-1].mean()
    t = np.clip((deg - 83.2) / 1.6, 0, 1)[:, None]; t = t * t * (3 - 2 * t)
    pole = np.where(np.arange(H) < H / 2, n0, s0)[:, None]
    return (z * (1 - t) + pole * t).astype(np.float32)

def hillshade(z, gain):
    """Lit from the north-west; 1 is flat ground."""
    lat = np.radians(90 - (np.arange(H) + .5) * 180 / H)
    cell = 40075000 / W
    dx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * cell * np.maximum(np.cos(lat), .12))[:, None]
    dy = np.gradient(z, axis=0) / cell
    dx, dy = dx * gain, dy * gain
    l = np.array([-.5, -.5, .7071])
    s = (-dx * l[0] - dy * l[1] + l[2]) / np.sqrt(dx**2 + dy**2 + 1)
    return s / l[2]

# ---------- vector shapes to masks ----------
def polygons(f):
    g = f["geometry"]
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
def lines(f):
    g = f["geometry"]
    return [] if g is None else [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
def mask(polys, k=2):
    im = Image.new("L", (W * k, H * k)); d = ImageDraw.Draw(im)
    for rings in polys:
        for i, r in enumerate(rings):
            d.polygon([((p[0] + 180) / 360 * W * k, (90 - p[1]) / 180 * H * k) for p in r], fill=0 if i else 255)
    return np.asarray(im.resize((W, H), Image.BOX)).astype(np.float32)[..., None] / 255

def ramp(v, stops):
    xs = [s[0] for s in stops]
    cs = np.array([[int(s[1][i:i+2], 16) for i in (1, 3, 5)] for s in stops], np.float32)
    return np.stack([np.interp(v, xs, cs[:, i]) for i in range(3)], -1).astype(np.float32)
def save(name, rgb, size, q):
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    if size != im.size: im = im.resize(size, Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "JPEG", quality=q, progressive=True)
    im.resize((1400, 700)).save(os.path.join("/tmp", "preview-" + name + ".jpg"))
    with open(os.path.join(OUT, "img/today", name + ".js"), "w") as f:
        f.write("/* Built by tools/build-textures.py. A data URI, so that the page also works from file://. */\n"
                'TODAY_TEXTURES.%s = "data:image/jpeg;base64,%s";\n' % (name, base64.b64encode(b.getvalue()).decode()))
    print(name, im.size, len(b.getvalue()) // 1024, "KB")

z = heights()
land = mask([p for f in geo("ne_10m_land") + geo("ne_50m_antarctic_ice_shelves_polys") for p in polygons(f)])
lakes = mask([p for f in geo("ne_50m_lakes") for p in polygons(f)])
rivers_im = Image.new("L", (W * 2, H * 2)); rd = ImageDraw.Draw(rivers_im)
for f in geo("ne_50m_rivers_lake_centerlines"):
    for l in lines(f):
        rd.line([((p[0] + 180) / 360 * W * 2, (90 - p[1]) / 180 * H * 2) for p in l], fill=255, width=3)
rivers = np.asarray(rivers_im.resize((W, H), Image.BOX)).astype(np.float32)[..., None] / 255

shade = hillshade(z, 14)[..., None]
sea_shade = np.clip(hillshade(gaussian_filter(z, 1), 11)[..., None], .55, 1.45)

# ---------- satellite: Blue Marble land over a sea floor coloured by depth ----------
bm = np.asarray(Image.open(src("bmng.jpg")).convert("RGB")).astype(np.float32)
lum = bm.mean(-1, keepdims=True)
sat = 255 * (np.clip(lum + (bm - lum) * 1.08, 0, 255) / 255) ** .80
sat *= np.clip(1 + (shade - 1) * .22, .7, 1.25)
sea = ramp(np.minimum(z, 0), [(-9000, "#050f22"), (-6000, "#0a1e3b"), (-4500, "#0e2b4e"), (-3000, "#143a62"),
                              (-1500, "#1c4f78"), (-200, "#2b6f95"), (-40, "#3c8bab"), (0, "#56a5bd")])
sea_sat = sea * np.clip(1 + (sea_shade - 1) * .55, .6, 1.4)
save("satellite", sat * land + sea_sat * (1 - land), (W, H), 80)

# ---------- relief: height and depth ----------
hyp = ramp(np.maximum(z, 0), [(0, "#5f8a5c"), (150, "#7fa069"), (400, "#a9b47a"), (900, "#cdbb84"), (1700, "#bd9763"),
                              (2800, "#9c7350"), (4000, "#8f7768"), (5000, "#bdb0a8"), (6200, "#f4f2ef")])
sea_deep = ramp(np.minimum(z, 0), [(-10500, "#12093a"), (-7500, "#1a1c5c"), (-6000, "#1b3a78"), (-4500, "#245a94"),
                                   (-3000, "#3a80ae"), (-1500, "#62a6c4"), (-200, "#9accda"), (0, "#b9dfe4")])
water = np.array([[[86, 150, 190]]], np.float32)

# ---------- biomes ----------
BIOME = {1:"#2f7d3c", 2:"#8fa84a", 3:"#5f9a6b", 4:"#6aa558", 5:"#3f8068", 6:"#3c6b62", 7:"#cdb455", 8:"#d8cf86",
         9:"#6fb0a8", 10:"#a68f6d", 11:"#a9b4a0", 12:"#b8763f", 13:"#e6c68a", 14:"#b04f7a", 15:"#eef4f7"}
bi = Image.new("L", (W * 2, H * 2)); d = ImageDraw.Draw(bi)
r = shapefile.Reader(src("Ecoregions2017.shp"), encoding="latin1")
for sr in r.iterShapeRecords():
    b = int(sr.record["BIOME_NUM"])
    if sr.record["BIOME_NAME"] == "N/A": b = 15            # "Rock and Ice"
    s = sr.shape; parts = list(s.parts) + [len(s.points)]
    for i in range(len(parts) - 1):
        q = np.asarray(s.points[parts[i]:parts[i+1]])
        area = np.sum(q[:-1, 0] * q[1:, 1] - q[1:, 0] * q[:-1, 1])
        if area > 0: continue                              # holes are filled by the ecoregion inside them
        if len(q) > 2: d.polygon([((x + 180) / 360 * W * 2, (90 - y) / 180 * H * 2) for x, y in q], fill=b)
idx = np.asarray(bi)
# coast pixels the ecoregions miss take the nearest biome; the far south is ice
from scipy.ndimage import distance_transform_edt
small = idx[::2, ::2].copy(); small[int((90 + 60) / 180 * H):][small[int((90 + 60) / 180 * H):] == 0] = 15
near = distance_transform_edt(small == 0, return_distances=False, return_indices=True)
full = small[near[0], near[1]]
lut = np.array([[0, 0, 0]] + [[int(BIOME[k][i:i+2], 16) for i in (1, 3, 5)] for k in range(1, 16)], np.float32)
col = lut[full]
col = gaussian_filter(col, (.7, .7, 0))
bio = col * np.clip(1 + (shade - 1) * .5, .55, 1.3)
sea_flat = ramp(np.minimum(z, 0), [(-9000, "#0d2136"), (-4000, "#16344e"), (-200, "#24506d"), (0, "#33667f")])
sea_flat *= np.clip(1 + (sea_shade - 1) * .4, .7, 1.3)
bio = bio * (1 - lakes) + water * lakes
bio = bio * (1 - rivers * .75) + water * rivers * .75
save("biomes", bio * land + sea_flat * (1 - land), (4096, 2048), 80)

icy = (full == 15)[..., None].astype(np.float32); icy = gaussian_filter(icy, (.8, .8, 0))
hyp = hyp * (1 - icy) + np.array([[[232, 240, 245]]], np.float32) * icy
rel = hyp * np.clip(1 + (shade - 1) * .8, .4, 1.4)
rel = rel * (1 - lakes) + water * lakes
rel = rel * (1 - rivers * .6) + water * rivers * .6
save("relief", rel * land + sea_deep * np.clip(1 + (sea_shade - 1) * .95, .4, 1.5) * (1 - land), (4096, 2048), 80)

# ---------- coastline, for browsers that cannot draw the imagery, and plate boundaries ----------
def simplify(p, tol):
    p = np.asarray(p, float)
    keep = np.zeros(len(p), bool); keep[[0, -1]] = True; st = [(0, len(p) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        q, v = p[a+1:b] - p[a], p[b] - p[a]; k = np.array([np.cos(np.radians(p[a][1])), 1]); q, v = q * k, v * k
        L = np.hypot(*v); dd = np.hypot(*q.T) if L < 1e-9 else np.abs(q[:, 0] * v[1] - q[:, 1] * v[0]) / L
        i = int(dd.argmax())
        if dd[i] > tol: keep[a+1+i] = True; st += [(a, a+1+i), (a+1+i, b)]
    return p[keep]
coast = []
for f in geo("ne_50m_land") + geo("ne_50m_antarctic_ice_shelves_polys"):
    for rings in polygons(f):
        q = simplify(rings[0], .12); span = np.ptp(np.asarray(rings[0]), 0)
        if len(q) >= 4 and span.max() > .45: coast.append([round(float(c), 1) for p in q[:-1] for c in p])
KIND = {"OSR":"ridge", "CRB":"ridge", "SUB":"trench", "OCB":"trench", "CCB":"trench", "OTF":"slide", "CTF":"slide"}
runs, cur = [], None
for f in json.load(open(src("steps.json")))["features"]:
    p = f["properties"]; k = KIND[p["STEPCLASS"].strip(" :*")]
    a = [p["STARTLONG"], p["STARTLAT"]]; b = [p["FINALLONG"], p["FINALLAT"]]
    key = (k, p["PLATEBOUND"])
    if cur and cur[0] == key and np.hypot(cur[1][-1][0] - a[0], cur[1][-1][1] - a[1]) < .02: cur[1].append(b)
    else: cur = [key, [a, b]]; runs.append(cur)
out = {"ridge":[], "trench":[], "slide":[]}
for (k, _), pts in runs:
    seg = [pts[0]]
    for q in pts[1:]:
        if abs(q[0] - seg[-1][0]) > 180: out[k].append(seg); seg = []
        seg.append(q)
    out[k].append(seg)
out = {k: [[round(float(c), 1) for p in simplify(s, .06) for c in p] for s in v if len(s) > 1] for k, v in out.items()}
with open(os.path.join(OUT, "js/today-shapes.js"), "w") as f:
    f.write("/* Built by tools/build-textures.py. Flat lists of modern lon, lat, in tenths of a degree.\n"
            "   COAST: Natural Earth 1:50m land, simplified. BOUNDARIES: Bird (2003), PB2002, by kind. */\n")
    f.write("const COAST = " + json.dumps(coast, separators=(",", ":")) + ";\n")
    f.write("const BOUNDARIES = " + json.dumps(out, separators=(",", ":")) + ";\n")
print("coast rings", len(coast), "points", sum(map(len, coast)) // 2, {k: len(v) for k, v in out.items()}, os.path.getsize(os.path.join(OUT, "js/today-shapes.js")))
