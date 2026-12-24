/* ===================== spherical geometry ===================== */
const D = Math.PI / 180;
const CX = 310, CY = 310;
let R = 268;                 // globe radius in drawing units; the zoom control changes it

function vec(lon, lat){
  const a = lon*D, b = lat*D, c = Math.cos(b);
  return [c*Math.cos(a), c*Math.sin(a), Math.sin(b)];
}
function rodrigues(v, k, ang){
  const c = Math.cos(ang), s = Math.sin(ang);
  const d = k[0]*v[0] + k[1]*v[1] + k[2]*v[2], m = 1 - c;
  return [
    v[0]*c + (k[1]*v[2] - k[2]*v[1])*s + k[0]*d*m,
    v[1]*c + (k[2]*v[0] - k[0]*v[2])*s + k[1]*d*m,
    v[2]*c + (k[0]*v[1] - k[1]*v[0])*s + k[2]*d*m
  ];
}
function norm(v){
  const n = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0]/n, v[1]/n, v[2]/n];
}
function cross(a, b){
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}

/* Camera: rotate world so (viewLon, viewLat) faces the viewer at +x. */
let viewLon = -30, viewLat = 12;
function toCamera(v){
  const L = viewLon*D, F = viewLat*D;
  const cL = Math.cos(L), sL = Math.sin(L);
  const x1 =  v[0]*cL + v[1]*sL;
  const y1 = -v[0]*sL + v[1]*cL;
  const z1 =  v[2];
  const cF = Math.cos(F), sF = Math.sin(F);
  return [ x1*cF + z1*sF, y1, -x1*sF + z1*cF ];
}
/* Orthographic. Points on the far side are pushed onto the limb so
   shapes wrap around the edge instead of folding inside out. */
function project(v){
  const c = toCamera(v);
  const y = c[1], z = c[2];
  if (c[0] >= 0) return [CX + y*R, CY - z*R, true];
  const m = Math.hypot(y, z) || 1;
  return [CX + (y/m)*R, CY - (z/m)*R, false];
}
function ringPath(pts){
  let d = "", pen = false;
  for (const p of pts){
    const s = project(p);
    d += (pen ? "L" : "M") + s[0].toFixed(1) + " " + s[1].toFixed(1);
    pen = true;
  }
  return d + "Z";
}
/* small circle of given angular radius around a centre vector */
function capRing(centre, radiusDeg, steps){
  const c = norm(centre);
  let ref = Math.abs(c[2]) > 0.9 ? [1,0,0] : [0,0,1];
  const u = norm(cross(c, ref));
  const out = [];
  for (let i = 0; i <= steps; i++){
    const t = (i/steps) * Math.PI * 2;
    const k = norm([u[0]*Math.cos(t) + cross(c,u)[0]*Math.sin(t),
                    u[1]*Math.cos(t) + cross(c,u)[1]*Math.sin(t),
                    u[2]*Math.cos(t) + cross(c,u)[2]*Math.sin(t)]);
    out.push(rodrigues(c, k, radiusDeg*D));
  }
  return out;
}

/* ===================== biome vignettes ===================== */
/* Tiny silhouettes reused across sites; drawn on a 40 x 56 stage. */
const ICONS = {
  bare:    '<path d="M2 54h36M8 54c2-6 6-9 9-9s7 3 9 9M24 54c1-4 4-6 7-6s6 2 7 6" fill="none" stroke="CC" stroke-width="1.6" stroke-linecap="round"/>',
  microbe: '<path d="M2 52h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="12" cy="47" rx="8" ry="4" fill="CC" opacity=".55"/><ellipse cx="27" cy="49" rx="7" ry="3" fill="CC" opacity=".35"/>',
  moss:    '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M8 54c0-5 2-8 4-8s4 3 4 8M20 54c0-7 2-10 4-10s4 3 4 10M30 54c0-4 2-6 3-6s3 2 3 6" fill="none" stroke="CC" stroke-width="1.5" stroke-linecap="round"/>',
  lycopod: '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M14 54V16M27 54V26" stroke="CC" stroke-width="2.2" stroke-linecap="round"/><path d="M14 16l-7-8M14 16l7-8M14 20l-6-6M14 20l6-6M27 26l-5-6M27 26l5-6" fill="none" stroke="CC" stroke-width="1.5" stroke-linecap="round"/>',
  fern:    '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M20 54V28" stroke="CC" stroke-width="2" stroke-linecap="round"/><path d="M20 28c-6-2-10-7-11-13 7 1 11 5 11 11M20 28c6-2 10-7 11-13-7 1-11 5-11 11" fill="CC" opacity=".7"/>',
  conifer: '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M20 54V44" stroke="CC" stroke-width="2.4"/><path d="M20 8l9 16h-18zM20 20l11 16h-22zM20 32l13 14h-26z" fill="CC" opacity=".85"/>',
  cycad:   '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M20 54V32" stroke="CC" stroke-width="3.2" stroke-linecap="round"/><path d="M20 32C12 30 6 24 4 16c9 1 15 7 16 14M20 32c8-2 14-8 16-16-9 1-15 7-16 14M20 30c-4-6-5-13-3-20 5 6 6 13 3 20" fill="CC" opacity=".75"/>',
  broadleaf:'<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M20 54V34" stroke="CC" stroke-width="2.6" stroke-linecap="round"/><path d="M20 36c-9 0-14-6-14-12S11 10 20 10s14 8 14 14-5 12-14 12z" fill="CC" opacity=".8"/>',
  palm:    '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M19 54c0-14 1-24 3-32" fill="none" stroke="CC" stroke-width="2.4" stroke-linecap="round"/><path d="M22 20c-7-4-13-3-17 2 6-1 11 0 16 2M22 20c7-4 13-3 17 2-6-1-11 0-16 2M22 20c-2-7 0-12 5-15-2 5-3 10-2 15" fill="CC" opacity=".75"/>',
  grass:   '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M7 54c1-9 3-14 5-17M14 54c0-11 2-17 4-21M22 54c0-10 2-16 5-19M30 54c0-8 2-12 4-15" fill="none" stroke="CC" stroke-width="1.6" stroke-linecap="round"/>',
  scrub:   '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><circle cx="11" cy="44" r="7" fill="CC" opacity=".6"/><circle cx="26" cy="47" r="5.5" fill="CC" opacity=".45"/><path d="M11 54v-6M26 54v-4" stroke="CC" stroke-width="1.4"/>',
  dune:    '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M2 54c6-12 12-16 18-12s10 2 18-6v18z" fill="CC" opacity=".45"/>',
  ice:     '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M2 54l10-22 8 10 7-16 11 28z" fill="CC" opacity=".55"/><path d="M12 32l3 6 5-9" fill="none" stroke="CC" stroke-width="1.3"/>',
  tundra:  '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M2 50c8-3 14-3 20 0s12 3 16 1" fill="none" stroke="CC" stroke-width="1.5"/><circle cx="10" cy="46" r="2.4" fill="CC" opacity=".7"/><circle cx="24" cy="45" r="2" fill="CC" opacity=".55"/><circle cx="33" cy="47" r="1.8" fill="CC" opacity=".5"/>',
  taiga:   '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M11 12l7 30H4zM28 22l6 20H22z" fill="CC" opacity=".75"/>',
  sea:     '<path d="M2 38c5-4 8-4 13 0s8 4 13 0 8-4 10-1M2 46c5-4 8-4 13 0s8 4 13 0 8-4 10-1M2 54c5-4 8-4 13 0s8 4 13 0" fill="none" stroke="CC" stroke-width="1.6" stroke-linecap="round"/>',
  reef:    '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M10 54V38c0-4 4-4 4 0v6M14 44c0-5 5-5 5 0v10M24 54V40c0-4 4-4 4 0v4M28 44c0-4 4-4 4 0v10" fill="none" stroke="CC" stroke-width="1.8" stroke-linecap="round"/>',
  volcano: '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M4 54l12-26h8l12 26z" fill="CC" opacity=".55"/><path d="M17 28c1-6 3-9 3-14M23 28c0-5 2-8 4-12" fill="none" stroke="CC" stroke-width="1.5" stroke-linecap="round"/>',
  city:    '<path d="M2 54h36" stroke="CC" stroke-width="1.6" stroke-linecap="round"/><path d="M6 54V32h8v22M18 54V22h8v32M30 54V38h6v16" fill="CC" opacity=".5"/>',
  swamp:   '<path d="M2 50c5-3 8-3 13 0s8 3 13 0 8-3 10-1" fill="none" stroke="CC" stroke-width="1.5"/><path d="M12 50V26M26 50V32" stroke="CC" stroke-width="2.2" stroke-linecap="round"/><path d="M12 26l-6-6M12 26l6-6M26 32l-5-5M26 32l5-5" fill="none" stroke="CC" stroke-width="1.5" stroke-linecap="round"/>'
};
function iconSVG(key, colour){
  const body = (ICONS[key] || ICONS.bare).split("CC").join(colour);
  return '<svg viewBox="0 0 40 56" aria-hidden="true">' + body + '</svg>';
}
