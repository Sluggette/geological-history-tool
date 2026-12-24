"""Shared by the build tools: today's heights and depths."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

# ---------- heights, from Web Mercator tiles to plain longitude and latitude ----------
def heights(folder, W, H):
    """Metres above sea level on a W x H map, from the Terrain Tiles in <folder>/tiles."""
    n, t = 32, 256
    m = np.zeros((n * t, n * t), np.float32)
    for x in range(n):
        for y in range(n):
            a = np.asarray(Image.open(os.path.join(folder, f"tiles/{x}_{y}.png")).convert("RGB")).astype(np.float32)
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
