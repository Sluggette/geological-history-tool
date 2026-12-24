/* ===================== state ===================== */
const svg = document.getElementById("globe");
const NS = "http://www.w3.org/2000/svg";
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const NOW = PERIODS.findIndex(p => p.id === "now");
let idx = NOW;                     // start there
let fromIdx = idx, tMix = 1;        // the trip from one period to the next, 0 to 1
let age = 0, ageFrom = 0, ageTo = 0;   // what the globe shows, in millions of years ago; negative is the future
/* pacing: plate drift (longer when the ground has farther to go) and camera moves in milliseconds, spin in degrees per
   second (timed, so a 120 Hz screen does not spin twice as fast)           */
const DRIFT_MS = 2400, DRIFT_DEG = 45, DRIFT_MAX = 8000, CAM_MS = 1800, SPIN_DEG_S = 1.65, PLAY_MS = 7000;
let driftStart = 0, driftDur = reduced ? 1 : DRIFT_MS, lastFrame = 0;
MOTION.holdAt(PERIODS.map(p => p.ma));
let camTarget = null, camStart = 0, camFrom = null, camDur = CAM_MS;
let spinning = !reduced, dragging = false, playing = false, playTimer = null;
let todayView = "satellite", showBounds = false, frameDt = 16;
let showIce = true, showGrid = true, showLabels = true, showTerrain = true;
const R0 = R, ZOOM_MAX = 4;
let zoom = 1, zoomTarget = 1;
let selected = null, hint = document.getElementById("globeHint"), hintGone = false;
let mode = "period";               // period | site | compare | layers
let highlights = [], pulseStart = 0, seqTimer = null;
let activeCmp = null, colIdx = 0, activeLayer = null;

function el(tag, attrs, parent){
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function shortDelta(d){ while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
const glide = t => .5 - .5 * Math.cos(Math.PI * t);       // gentler than `ease`, for the plates and the camera
const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;

/* ===================== scaffolding ===================== */
const defs = el("defs", {}, svg);
const og = el("radialGradient", { id:"oceanG", cx:"36%", cy:"30%", r:"78%" }, defs);
el("stop", { offset:"0%",  "stop-color":"#1B5876" }, og);
el("stop", { offset:"58%", "stop-color":"#0E3549" }, og);
el("stop", { offset:"100%","stop-color":"#061823" }, og);
const sg = el("radialGradient", { id:"shadeG", cx:"36%", cy:"30%", r:"78%" }, defs);
el("stop", { offset:"0%",   "stop-color":"#fff", "stop-opacity":".13" }, sg);
el("stop", { offset:"46%",  "stop-color":"#fff", "stop-opacity":"0" }, sg);
el("stop", { offset:"86%",  "stop-color":"#000", "stop-opacity":".26" }, sg);
el("stop", { offset:"100%", "stop-color":"#000", "stop-opacity":".55" }, sg);

const discs = [
  [el("circle", { cx:CX, cy:CY, r:R+16, fill:"none", stroke:"#1A2833", "stroke-width":1 }, svg), 16],
  [el("circle", { cx:CX, cy:CY, r:R, fill:"url(#oceanG)" }, svg), 0]
];
const oceanDisc = discs[1][0];
/* land as plain shapes: seen while the imagery loads, and where it cannot be drawn */
const gPlain = el("path", { id:"gPlain", fill:"#B9A57C", stroke:"#7E6642", "stroke-width":".6", "pointer-events":"none" }, svg);
const COAST_VECS = COAST.map(unflat), BOUND_VECS = BOUNDARY_KINDS.map(b => BOUNDARIES[b.id].map(unflat));
function unflat(a){ const out = []; for (let i = 0; i < a.length; i += 2) out.push(vec(a[i], a[i+1])); return out; }
const gGrid  = el("g", { id:"gGrid", fill:"none", stroke:"#4D8FAE", "stroke-opacity":".2",
                         "stroke-width":".8" }, svg);
const gEq    = el("path", { fill:"none", stroke:"#7FD0E8", "stroke-opacity":".34",
                            "stroke-width":"1.2", "stroke-dasharray":"5 4" }, svg);
const gBound = el("g", { id:"gBound", fill:"none", "stroke-linecap":"round", "stroke-linejoin":"round", "pointer-events":"none" }, svg);
const boundPaths = BOUNDARY_KINDS.map(b => [el("path", { stroke:"#07131B", "stroke-opacity":".5", "stroke-width":3.4 }, gBound),
                                            el("path", { stroke:b.colour, "stroke-width":1.7 }, gBound)]);
const gIce   = el("g", { id:"gIce", "pointer-events":"none" }, svg);
const gLabel = el("g", { id:"gLabel", "pointer-events":"none" }, svg);
const gMark  = el("g", { id:"gMark" }, svg);
const gHi    = el("g", { id:"gHi", "pointer-events":"none" }, svg);
discs.push(
  [el("circle", { cx:CX, cy:CY, r:R, fill:"url(#shadeG)", "pointer-events":"none" }, svg), 0],
  [el("circle", { cx:CX, cy:CY, r:R, fill:"none", stroke:"#8FBDD4", "stroke-opacity":".22",
                  "stroke-width":1.2, "pointer-events":"none" }, svg), 0]);
const shadeDisc = discs[2][0];
const gPole  = el("g", { id:"gPole", "pointer-events":"none" }, svg);

/* graticule geometry */
const MERIDIANS = [], PARALLELS = [];
for (let lon = -180; lon < 180; lon += 30){
  const pts = []; for (let lat = -90; lat <= 90; lat += 3) pts.push(vec(lon, lat));
  MERIDIANS.push(pts);
}
for (let lat = -60; lat <= 60; lat += 30){
  const pts = []; for (let lon = -180; lon <= 180; lon += 3) pts.push(vec(lon, lat));
  PARALLELS.push(pts);
}
const EQUATOR = []; for (let lon = -180; lon <= 180; lon += 3) EQUATOR.push(vec(lon, 0));
const gridPaths = MERIDIANS.concat(PARALLELS).map(() => el("path", {}, gGrid));

/* broken polyline: only the visible arc is drawn */
function linePath(pts){
  let d = "", pen = false;
  for (const p of pts){
    const s = project(p);
    if (!s[2]){ pen = false; continue; }
    d += (pen ? "L" : "M") + s[0].toFixed(1) + " " + s[1].toFixed(1);
    pen = true;
  }
  return d;
}
function ringVisible(pts){
  for (const p of pts) if (project(p)[2]) return true;
  return false;
}

/* ===================== per-period rendering ===================== */
const CAT_COLOUR = { fossil:"#E4705A", forest:"#6FBE7E", event:"#C58BD6",
                     ice:"#7FD0E8", sea:"#59A8D8" };
const CAT_LABEL = { fossil:"Animals and fossils", forest:"Plants and forests",
                    event:"Tectonics and climate", ice:"Ice", sea:"Seas" };
let markNodes = [], iceNodes = [];

function buildPeriod(){
  buildLabels();
  buildKey();
  gMark.textContent = ""; gIce.textContent = "";
  markNodes = []; iceNodes = [];
  for (const src of fromIdx === idx ? [[idx, 0]] : [[fromIdx, 1], [idx, 0]]){
    for (const ic of (PERIODS[src[0]].ice || [])){
      const path = el("path", { fill:"#E8F4F8", "fill-opacity":".62",
                                stroke:"#FFFFFF", "stroke-opacity":".5", "stroke-width":".8" }, gIce);
      iceNodes.push({ node:path, ice:ic, leaving:src[1] === 1 });
    }
  }
  PERIODS[idx].sites.forEach((s, n) => {
    const g = el("g", { class:"mk", role:"button", tabindex:"0",
                        "aria-label":s.title, style:"cursor:pointer" }, gMark);
    const ring = el("circle", { r:11, fill:"none", stroke:CAT_COLOUR[s.cat],
                                "stroke-width":1.4, "stroke-opacity":".0" }, g);
    el("circle", { r:7.5, fill:"#07131B", "fill-opacity":".55" }, g);
    const dot = el("circle", { r:4.6, fill:CAT_COLOUR[s.cat], stroke:"#07131B",
                               "stroke-width":1.2 }, g);
    el("title", {}, g).textContent = s.title;
    g.addEventListener("click", () => selectSite(n));
    g.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " "){ e.preventDefault(); selectSite(n); }
    });
    markNodes.push({ g, ring, dot, site:s, n });
  });
}

/* how much of the picture is today's own map: all of it at the present, none beyond
   a few million years either side, where the painted crust takes over            */
function presence(){
  const k = Math.max(0, 1 - Math.abs(age) / 8);
  return k * k * (3 - 2 * k);
}
/* the ice sheets of a period, and how far each has come or gone */
function iceNow(){
  if (!showIce) return [];
  return iceNodes.map(it => ({ v:MOTION.where(it.ice, age), r:it.ice.r, node:it.node,
                               on:tMix >= 1 ? (it.leaving ? 0 : 1) : it.leaving ? 1 - ease(tMix) : ease(tMix) }));
}
function drawLand(here, seen, ice){
  const dim = (node, o) => { node.style.display = o > 0 ? "" : "none"; node.style.opacity = o; };
  const plain = 1 - Math.max(seen.now, seen.then);
  dim(oceanDisc, plain); dim(shadeDisc, plain);             // the painted Earth is lit by its own sun
  dim(gPlain, plain); dim(gIce, here < 1 ? plain : 0);
  if (plain > 0){
    gPlain.setAttribute("d", here > .5
      ? COAST_VECS.map(r => ringVisible(r) ? ringPath(r) : "").join("")
      : MOTION.outlines.map(o => {
          const p = MOTION.pieces[o.piece];
          if (p.first < age) return "";
          const q = MOTION.turn(p.motion, age), ring = o.pts.map(v => MOTION.spin(q, v));
          return ringVisible(ring) ? ringPath(ring) : "";
        }).join(""));
    for (const c of ice){
      const ring = capRing(c.v, c.r, 48);
      c.node.setAttribute("d", ringVisible(ring) ? ringPath(ring) : ""); c.node.setAttribute("opacity", c.on);
    }
  }
  dim(gBound, showBounds ? here : 0);
  if (here > 0 && showBounds) BOUND_VECS.forEach((lines, k) => {
    const d = lines.map(linePath).join("");
    boundPaths[k].forEach(n => n.setAttribute("d", d));
  });
}

function draw(){
  if (showGrid){
    gGrid.style.display = ""; gEq.style.display = "";
    MERIDIANS.concat(PARALLELS).forEach((pts, i) => gridPaths[i].setAttribute("d", linePath(pts)));
    gEq.setAttribute("d", linePath(EQUATOR));
  } else { gGrid.style.display = "none"; gEq.style.display = "none"; }

  const here = presence(), ice = here < 1 ? iceNow() : [];
  drawLand(here, EARTH.draw(showTerrain ? here : -1, frameDt, age, ice), ice);

  const appear = ease(Math.max(0, Math.min(1, (tMix - .7) / .3)));
  for (const m of markNodes){
    const s = project(MOTION.where(m.site, age));
    m.g.setAttribute("transform", "translate(" + s[0].toFixed(1) + "," + s[1].toFixed(1) + ")");
    const on = s[2] ? appear : 0;
    m.g.setAttribute("opacity", on);
    m.g.style.pointerEvents = on > .3 ? "auto" : "none";
    const sel = selected === m.n;
    m.ring.setAttribute("stroke-opacity", sel ? .95 : 0);
    m.ring.setAttribute("r", sel ? 11 : 8);
    m.dot.setAttribute("r", sel ? 6 : 4.6);
  }

  drawLabels(appear);
  drawHighlights();

  /* pole pins */
  gPole.textContent = "";
  for (const pole of [[90, "N"], [-90, "S"]]){
    const s = project(vec(0, pole[0]));
    if (!s[2]) continue;
    el("circle", { cx:s[0], cy:s[1], r:3.1, fill:"none", stroke:"#E7EEF3",
                   "stroke-opacity":".62", "stroke-width":1.2 }, gPole);
    el("circle", { cx:s[0], cy:s[1], r:1, fill:"#E7EEF3", "fill-opacity":".62" }, gPole);
    const tx = el("text", { x:s[0] + 8, y:s[1] + 4, fill:"#9FB4C1", "font-size":"11.5",
                            "font-family":"IBM Plex Sans, sans-serif" }, gPole);
    tx.textContent = pole[1];
  }
}

/* ===================== animation loop ===================== */
function frame(now){
  const dt = lastFrame ? Math.min(100, now - lastFrame) : 16;
  lastFrame = now; frameDt = dt;
  if (tMix < 1){
    tMix = Math.max(0, Math.min(1, (now - driftStart) / driftDur));
    age = tMix === 1 ? ageTo : tMix === 0 ? ageFrom : MOTION.ageAfter(roadFrom + (roadTo - roadFrom) * glide(tMix));
    showAge();
    if (tMix === 1) lookAhead();
  }
  if (camTarget){
    const k = Math.max(0, Math.min(1, (now - camStart) / (reduced ? 1 : camDur)));
    const e = glide(k);
    viewLon = camFrom[0] + shortDelta(camTarget[0] - camFrom[0]) * e;
    viewLat = camFrom[1] + (camTarget[1] - camFrom[1]) * e;
    if (k >= 1) camTarget = null;
  } else if (spinning && !dragging){
    viewLon += SPIN_DEG_S * dt / 1000 / zoom;
  }
  if (zoom !== zoomTarget){
    zoom = reduced || Math.abs(zoomTarget - zoom) < .004 ? zoomTarget : zoom + (zoomTarget - zoom) * .22;
    applyZoom();
  }
  if (viewLon > 180) viewLon -= 360; if (viewLon < -180) viewLon += 360;
  draw();
  requestAnimationFrame(frame);
}

/* ===================== panel ===================== */
const panel = document.getElementById("panel");
function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;"); }

/* "Sources: 12, 34", each number linking to its entry on sources.html */
function sourceLinks(list){
  return list.map(n => {
    const s = sourceByNumber(n);
    return '<a href="sources.html#s' + n + '"' + (s ? ' title="' + esc(sourceCitation(s)).replace(/"/g, "&quot;") + '"' : '') +
           '>' + n + '</a>';
  }).join(", ");
}
function sourcesLine(list){
  if (!list || !list.length) return "";
  return '<p class="src">Sources: ' + sourceLinks(list) + '</p>';
}

/* the same sources written out, for readers who want to go to the papers */
function readingList(list){
  return '<details class="reading"><summary>Read the research (' + list.length + ')</summary><ul>' + list.map(n => {
    const s = sourceByNumber(n);
    return '<li>' + esc(s.authors) + (s.year ? ' (' + s.year + '). ' : '. ') + '<a href="' + esc(s.url).replace(/"/g, "&quot;") +
      '" target="_blank" rel="noopener">' + esc(s.title) + '</a>. ' + esc(s.container) + '.' + (s.lang ? ' In ' + esc(s.lang) + '.' : '') + '</li>';
  }).join("") + '</ul></details>';
}

function siteItem(s, n){
  return '<li><button class="site-btn" data-n="' + n + '">' +
    '<span class="pin" style="background:' + CAT_COLOUR[s.cat] + '"></span>' +
    '<span><span class="st">' + esc(s.title) + '</span><br>' +
    '<span class="sd">' + esc(s.sub) + '</span></span></button></li>';
}
function renderPeriod(){
  const p = PERIODS[idx];
  selected = null;
  setMode("period"); clearHighlights();
  panel.innerHTML =
    '<div class="fade">' +
    '<p class="kicker">' + esc(p.span) + '</p>' +
    '<h2 class="p-head">' + esc(p.headline) + '</h2>' +
    p.body.map(b => '<p class="p-body">' + gloss(b) + '</p>').join("") +
    '<ul class="facts">' + p.facts.concat([["Rock record", p.strata]]).map(f =>
      '<li><span class="k">' + esc(f[0]) + '</span><span class="v">' + gloss(f[1]) + '</span></li>'
    ).join("") + '</ul>' +
    '<p class="sites-title">Places on this globe. Click a marker or a name.</p>' +
    (idx === NOW
      ? REGIONS.map(r => '<h3 class="region">' + esc(r) + '</h3><ul class="sites">' +
          p.sites.map((s, n) => s.region === r ? siteItem(s, n) : "").join("") + '</ul>').join("")
      : '<ul class="sites">' + p.sites.map(siteItem).join("") + '</ul>') + sourcesLine(p.sources) + '</div>';
  panel.querySelectorAll(".site-btn").forEach(b =>
    b.addEventListener("click", () => selectSite(+b.dataset.n)));
  panel.scrollTop = 0;
}

function renderSite(n){
  const p = PERIODS[idx], s = p.sites[n];
  setMode("site"); clearHighlights();
  panel.innerHTML =
    '<div class="fade">' +
    '<button class="back">&larr; ' + esc(p.name) + '</button>' +
    '<p class="kicker">' + esc(CAT_LABEL[s.cat]) + '</p>' +
    '<h2 class="p-head">' + esc(s.title) + '</h2>' +
    '<p class="p-sub">' + esc(s.sub) + '</p>' +
    '<p class="p-body">' + gloss(s.body) + '</p>' +
    '<div class="thennow">' +
    '<div class="tn"><h4>' + (p.ma > 0 ? p.ma + ' million years ago' : 'In the past') + '</h4>' +
      '<div class="scene">' + iconSVG(s.then.icon, CAT_COLOUR[s.cat]) + '</div>' +
      '<p class="where">' + esc(s.then.where) + '</p><p>' + esc(s.then.text) + '</p></div>' +
    '<div class="tn"><h4>Today</h4>' +
      '<div class="scene">' + iconSVG(s.now.icon, "#8FA3B0") + '</div>' +
      '<p class="where">' + esc(s.now.where) + '</p><p>' + esc(s.now.text) + '</p></div>' +
    '</div>' + sourcesLine(s.sources) + (idx === NOW ? readingList(s.sources) : "") + '</div>';
  panel.querySelector(".back").addEventListener("click", renderPeriod);
  panel.scrollTop = 0;
}

function selectSite(n){
  cancelSeq();
  selected = n;
  renderSite(n);
  const s = PERIODS[idx].sites[n];
  goToPeriodAge();
  const [lon, lat] = lonLat(MOTION.where(s, PERIODS[idx].ma));
  sail(lon, Math.max(-72, Math.min(72, lat)), tMix < 1);
  hideHint();
}

/* ===================== the colour key ===================== */
const terrainKey = document.getElementById("terrainKey");
const todayCtl = document.getElementById("todayCtl"), todayNote = document.getElementById("todayNote");
function keyItem(kind, colour, name){ return '<li><i class="' + kind + '" style="--c:' + colour + '"></i>' + esc(name) + '</li>'; }

function buildKey(){
  const p = PERIODS[idx], look = LOOKS[p.id];
  document.getElementById("mapChips").hidden = idx !== NOW;
  document.getElementById("ctlMap").textContent = idx === NOW ? "Today's map" : "This picture";
  document.getElementById("togIce").disabled = idx === NOW;       // the imagery carries its own ice
  todayCtl.hidden = !showTerrain;
  terrainKey.parentNode.hidden = !showTerrain;
  if (idx === NOW) return renderTodayKey();
  terrainKey.innerHTML = look.key.map(k => keyItem("fill", COVER[k].colour, COVER[k].name)).join("");
  todayNote.innerHTML = '<b>' + (p.ma < 0 ? "A forecast" : "A reconstruction") + '.</b> ' + esc(look.note) + ' Sources: ' + sourceLinks(look.sources);
}

/* ---------- today's maps ---------- */
function renderTodayKey(){
  const v = TODAY_VIEWS.find(x => x.id === todayView);
  terrainKey.innerHTML = v.key.map(k => keyItem("fill", k[0], k[1])).join("") +
    (showBounds ? BOUNDARY_KINDS.map(b => keyItem("line", b.colour, b.name)).join("") : "");
  todayNote.innerHTML = '<b>' + esc(v.title) + '.</b> ' + esc(v.note) + ' ' +
    'Sources: ' + sourceLinks(v.sources.concat(showBounds ? BOUNDARY_SOURCES : []));
  todayCtl.querySelectorAll("[data-map]").forEach(b => b.setAttribute("aria-pressed", b.dataset.map === todayView));
}
function setTodayView(id){
  todayView = id;
  renderTodayKey();
  EARTH.show(id);
}

/* ===================== labels on the globe =====================
   Three kinds, in order of priority: what the continents were called then,
   the oceans of the time, and modern landmarks marked "now the ...".
   Each frame the labels facing the viewer are placed greedily; one that
   would overlap a marker or an earlier label is faded out.                */
const LABEL_STYLE = {
  land:  { size:14.5, wide:.74 },     // wide: average glyph width in ems
  ocean: { size:14,   wide:.50 },
  mark:  { size:11,   wide:.56 }
};
const MARK_ICON = {
  mountain:'<path d="M-6 3.5L-1.5 -4L1.5 .5L3 -1.5L6 3.5Z" fill="#F4F7F9"/>',
  forest:  '<circle cy="-1.5" r="3.6" fill="#F4F7F9"/><path d="M0 1v4" stroke="#F4F7F9" stroke-width="1.6"/>',
  desert:  '<path d="M-6 2q3-6 6 0t6 0" fill="none" stroke="#F4F7F9" stroke-width="1.6" stroke-linecap="round"/>',
  ice:     '<path d="M0 -4.5L4 0L0 4.5L-4 0Z" fill="none" stroke="#F4F7F9" stroke-width="1.5"/>',
  region:  '<circle r="2" fill="#F4F7F9"/>',
  city:    '<rect x="-2.6" y="-2.6" width="5.2" height="5.2" fill="none" stroke="#F4F7F9" stroke-width="1.5"/>'
};
const ICON_ALONE = { mountain:1, forest:1, desert:1, ice:1 };   // kinds that stay when their name will not fit
let labelNodes = [], labelScale = 1;

function landmarkText(m){
  if (idx !== NOW) return "now " + m.name;
  const t = m.name.replace(/^the /, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function buildLabels(){
  gLabel.textContent = ""; labelNodes = [];
  const set = PERIOD_LABELS[PERIODS[idx].id] || {};
  const add = (kind, text, where, icon) => {
    const g = el("g", { class:"glabel " + kind, opacity:0 }, gLabel);
    if (icon) g.innerHTML = icon;
    const t = el("text", {}, g);
    t.textContent = kind === "land" ? text.toUpperCase() : text;
    /* tier: names of the time, then the best-known landmarks, then the rest */
    const tier = kind === "land" ? 0 : kind === "ocean" ? 1 : LANDMARKS.slice(0, LANDMARK_TOP).includes(where) ? 2 : 3;
    labelNodes.push({ g, t, kind, where, tier, n:labelNodes.length, chars:text.length, a:0, on:false });
  };
  (set.lands  || []).forEach(l => add("land",  l.text, l));
  (set.oceans || []).forEach(o => add("ocean", o.text, o));
  (idx === NOW ? LANDMARKS.slice(0, LANDMARK_TOP).concat(TODAY_LANDMARKS, LANDMARKS.slice(LANDMARK_TOP)) : LANDMARKS).forEach(m => add("mark", landmarkText(m), m, MARK_ICON[m.kind] || MARK_ICON.region));
}
function overlaps(b, boxes){
  for (const o of boxes) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return true;
  return false;
}
function drawLabels(appear){
  gLabel.style.display = showLabels ? "" : "none";
  if (!showLabels) return;
  const boxes = [], pins = [];          // taken by labels; taken by site markers
  const screen = (where) => {
    const v = MOTION.where(where, age);
    const c = toCamera(v);
    return [CX + c[1]*R, CY - c[2]*R, c[0]];
  };
  /* markers and highlighted places keep their ground */
  for (const m of markNodes){
    const s = screen(m.site);
    if (s[2] > 0) pins.push([s[0] - 9, s[1] - 9, s[0] + 9, s[1] + 9]);
  }
  for (const h of highlights){
    const s = screen(h.place);
    if (s[2] <= 0 || h.g.getAttribute("display") === "none") continue;
    const w = (h.place.short || h.place.label).length * 7 * labelScale + 16;
    boxes.push(s[0] > CX + 110 ? [s[0] - w, s[1] - 11, s[0] + 11, s[1] + 11]
                               : [s[0] - 11, s[1] - 11, s[0] + w, s[1] + 11]);
  }
  /* within a tier, labels already showing go first, so they do not flicker */
  const order = labelNodes.slice().sort((p, q) => p.tier - q.tier || (q.on - p.on) || p.n - q.n);
  /* the best-known landmarks reserve their own point, so that a neighbour's
     name is not laid across it before they have had their turn               */
  const reserved = [];
  for (const L of labelNodes){
    if (L.tier !== 2) continue;
    const s = screen(L.where);
    if (s[2] > .32) reserved.push({ L, box:[s[0] - 6, s[1] - 6, s[0] + 6, s[1] + 6] });
  }
  let placing = null;
  const fits = b => !overlaps(b, boxes) && !overlaps(b, pins) &&
    !overlaps(b, reserved.filter(r => r.L !== placing).map(r => r.box)) &&
    b[0] > 4 && b[1] > 4 && b[2] < CX * 2 - 4 && b[3] < CY * 2 - 4 &&
    Math.hypot(Math.max(Math.abs(b[0] - CX), Math.abs(b[2] - CX)),
               Math.max(Math.abs(b[1] - CY), Math.abs(b[3] - CY))) < R * 1.12;
  for (const L of order){
    const s = screen(L.where), st = LABEL_STYLE[L.kind], size = st.size * labelScale;
    let target = 0;
    placing = L;
    if (s[2] > .32){
      const x = s[0], y = s[1], w = L.chars * size * st.wide, h = size * 1.25;
      const fade = Math.min(1, (s[2] - .32) / .2) * appear;
      let placed = false;
      if (L.kind !== "mark"){
        const box = [x - w/2, y - h/2, x + w/2, y + h/2];
        if (!overlaps(box, boxes) && !overlaps(box, pins)){ boxes.push(box); placed = true; }
      } else {
        /* try the name to the right, left, above and below the icon, starting
           with wherever it sat last frame. The icon may sit under a site marker
           (a marker is often the very place), but never under another label.    */
        const icon = [x - 6, y - 6, x + 6, y + 6];
        const spots = overlaps(icon, boxes) ? {} : {
          r:{ box:[x + 10, y - h/2, x + w + 14, y + h/2],           tx:12,  ty:0,            anchor:"start" },
          l:{ box:[x - w - 14, y - h/2, x - 10, y + h/2],           tx:-12, ty:0,            anchor:"end" },
          u:{ box:[x - w/2, y - h - 10, x + w/2, y - 10],           tx:0,   ty:-(h/2 + 10),  anchor:"middle" },
          d:{ box:[x - w/2, y + 10, x + w/2, y + h + 10],           tx:0,   ty:h/2 + 10,     anchor:"middle" }
        };
        const tries = (L.spot ? [L.spot] : []).concat(["r", "l", "u", "d"].filter(k => k !== L.spot));
        L.t.setAttribute("display", "none");
        for (const k of tries){
          if (!spots[k] || !fits(spots[k].box)) continue;
          boxes.push(spots[k].box, icon); L.spot = k; placed = true;
          L.t.setAttribute("display", "inline");
          L.t.setAttribute("x", spots[k].tx); L.t.setAttribute("y", spots[k].ty.toFixed(1));
          L.t.setAttribute("text-anchor", spots[k].anchor);
          break;
        }
        if (!placed && ICON_ALONE[L.where.kind]){
          if (!overlaps(icon, boxes) && !overlaps(icon, pins)){ boxes.push(icon); placed = true; }
        }
      }
      if (placed){
        target = fade;
        L.g.setAttribute("transform", "translate(" + x.toFixed(1) + "," + y.toFixed(1) + ")");
        L.t.setAttribute("font-size", size.toFixed(1));
      }
    }
    L.on = target > 0;
    L.a = reduced ? target : L.a + (target - L.a) * .18;
    if (L.a < .01) L.a = 0;
    L.g.setAttribute("opacity", L.a.toFixed(2));
  }
}

/* ===================== highlights and pulses =====================
   Places picked out by a comparison or a column. They are pinned to the
   ground like sites, so they drift with it when the period changes.
   A place with `only` set is drawn in that period alone.                */
const PULSE_MS = 3300, PULSE_CYCLE = 1100;
const globeFrame = document.querySelector(".globe-frame");
const stackedMQ = window.matchMedia("(max-width:900px)");

function periodIndex(id){ return PERIODS.findIndex(p => p.id === id); }
function periodPhrase(p){ return p.ma === 0 ? "today" : p.ma < 0 ? "the future" : "the " + p.name + ", " + p.ma + " Ma"; }
function cancelSeq(){ clearTimeout(seqTimer); seqTimer = null; }

function clearHighlights(){
  cancelSeq();
  highlights = []; gHi.textContent = ""; activeCmp = null;
}
function setHighlights(places){
  gHi.textContent = "";
  highlights = places.map(pl => {
    const g = el("g", { display:"none" }, gHi);
    const waves = [0, 1].map(() => el("circle", { r:8, fill:"none", stroke:"#FFFFFF",
                                                  "stroke-width":1.6, opacity:0 }, g));
    el("circle", { r:8.5, fill:"#07131B", "fill-opacity":".45", stroke:"#FFFFFF",
                   "stroke-width":1.5 }, g);
    el("circle", { r:2.6, fill:"#FFFFFF" }, g);
    const label = el("text", { y:4, fill:"#FFFFFF", "font-size":"12",
                               "font-family":"IBM Plex Sans, sans-serif", stroke:"#07131B",
                               "stroke-width":3, "stroke-opacity":".7", "paint-order":"stroke" }, g);
    label.textContent = pl.short || pl.label;
    return { g, waves, label, place:pl, pulse:false };
  });
  fitLabels();
}
/* the globe is drawn in a 620-unit box; on a small screen the labels are
   enlarged so they stay readable                                          */
function fitLabels(){
  const w = svg.getBoundingClientRect().width || 620;
  labelScale = Math.max(1, Math.min(1.7, 620 / w));
  const size = Math.round(12 * Math.max(1, Math.min(1.9, 620 / w)));
  for (const h of highlights) h.label.setAttribute("font-size", size);
}
function drawHighlights(){
  if (!highlights.length) return;
  const since = performance.now() - pulseStart;
  const live = since >= 0 && since < PULSE_MS;
  for (const h of highlights){
    const pl = h.place, s = project(MOTION.where(pl, age));
    const show = s[2] && (!pl.only || pl.only === PERIODS[idx].id);
    h.g.setAttribute("display", show ? "inline" : "none");
    if (!show) continue;
    h.g.setAttribute("transform", "translate(" + s[0].toFixed(1) + "," + s[1].toFixed(1) + ")");
    const left = s[0] > CX + 110;
    h.label.setAttribute("x", left ? -13 : 13);
    h.label.setAttribute("text-anchor", left ? "end" : "start");
    h.waves.forEach((w, k) => {
      if (!live || !h.pulse){ w.setAttribute("opacity", 0); return; }
      if (reduced){ w.setAttribute("r", 14 + k*7); w.setAttribute("opacity", k ? .4 : .8); return; }
      const t = (since / PULSE_CYCLE + k * .5) % 1;
      w.setAttribute("r", (8 + 24*t).toFixed(1));
      w.setAttribute("opacity", ((1 - t) * .9).toFixed(2));
    });
  }
}

/* Switch to period pi if needed, turn the globe to face the given places
   and pulse them once the plates have arrived.                           */
function showPlaces(pi, places){
  travel(PERIODS[pi].ma, places);
}
/* the same for any age, whichever period it falls in */
function travel(to, places){
  const pi = periodAt(to), changed = Math.abs(age - to) > .05;
  if (pi !== idx) changePeriod(pi);
  if (changed || tMix < 1) drift(to);
  const sum = [0, 0, 0];
  for (const pl of places){
    const v = MOTION.where(pl, to);
    sum[0] += v[0]; sum[1] += v[1]; sum[2] += v[2];
  }
  const [lon, lat] = lonLat(norm(sum));
  sail(lon, Math.max(-72, Math.min(72, lat)), changed && !reduced);
  for (const h of highlights) h.pulse = places.indexOf(h.place) >= 0;
  pulseStart = performance.now() + (reduced ? 0 : changed ? driftDur : CAM_MS * .8);
  hideHint();
}
function scrollToGlobe(){
  if (!globeFrame.scrollIntoView) return;
  const r = globeFrame.getBoundingClientRect();
  if (r.top < -40 || r.top + r.height * .6 > window.innerHeight)
    globeFrame.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block:"start" });
}

/* ===================== glossary =====================
   The first appearance of a term in a panel becomes a button. The definition
   rides along in a visually hidden span that aria-describedby points at, so a
   screen reader reads it without the popover ever opening. Sighted users get
   the popover on hover, on focus, and on click, which pins it until a second
   click, a click elsewhere, or Escape.                                       */
const TERM_KEYS = {}, glossSeen = new Set();
let glossId = 0, termPop = null, pinnedTerm = null, dismissed = null;
const canHover = window.matchMedia("(hover: hover)").matches;

const TERM_RE = (function(){
  const forms = [];
  for (const key in GLOSSARY){
    const all = [key, key + "s"].concat(GLOSSARY[key].also || []);
    for (const f of all){ TERM_KEYS[f.toLowerCase()] = key; forms.push(f); }
  }
  /* longest first, so "hard parts" wins over any shorter term inside it */
  forms.sort((a, b) => b.length - a.length);
  const esc = f => f.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
  return new RegExp("\\b(" + forms.map(esc).join("|") + ")\\b", "gi");
})();

/* escape the plain text, marking the first appearance of each term */
function gloss(text){
  let out = "", last = 0, m;
  TERM_RE.lastIndex = 0;
  while ((m = TERM_RE.exec(text)) !== null){
    const key = TERM_KEYS[m[0].toLowerCase()];
    if (!key || glossSeen.has(key)) continue;
    glossSeen.add(key);
    const id = "gl" + (++glossId);
    out += esc(text.slice(last, m.index)) +
      '<button type="button" class="term" data-term="' + esc(key) + '" aria-describedby="' + id +
      '" aria-expanded="false">' + esc(m[0]) + '</button>' +
      '<span hidden id="' + id + '">' + esc(key + ". " + GLOSSARY[key].def) + '</span>';
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}

function hideTerm(){
  if (!termPop) return;
  termPop.hidden = true;
  if (pinnedTerm){ pinnedTerm.setAttribute("aria-expanded", "false"); pinnedTerm = null; }
}
function showTerm(btn, pin){
  const g = GLOSSARY[btn.dataset.term];
  if (!g) return;
  if (!termPop){
    termPop = document.createElement("div");
    termPop.className = "termpop"; termPop.setAttribute("role", "tooltip");
    termPop.hidden = true;
    document.body.appendChild(termPop);
  }
  termPop.innerHTML = '<b>' + esc(btn.dataset.term) + '</b> ' + esc(g.def) + sourcesLine(g.sources);
  termPop.hidden = false;
  if (pin){ pinnedTerm = btn; btn.setAttribute("aria-expanded", "true"); }
  /* place under the term, kept inside the window */
  const r = btn.getBoundingClientRect(), w = termPop.offsetWidth;
  const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const below = r.bottom + 8 + termPop.offsetHeight < window.innerHeight;
  termPop.style.left = (x + window.scrollX).toFixed(0) + "px";
  termPop.style.top = ((below ? r.bottom + 8 : r.top - termPop.offsetHeight - 8) + window.scrollY).toFixed(0) + "px";
}
document.addEventListener("click", e => {
  const btn = e.target.closest && e.target.closest(".term");
  if (!btn){ if (!(e.target.closest && e.target.closest(".termpop"))) hideTerm(); return; }
  e.preventDefault();
  dismissed = null;
  if (pinnedTerm === btn) hideTerm(); else { hideTerm(); showTerm(btn, true); }
});
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !termPop || termPop.hidden) return;
  const b = pinnedTerm;
  hideTerm();
  /* remember it, so returning focus to the button does not reopen what was just closed */
  if (b){ dismissed = b; b.focus(); }
});
document.addEventListener("focusin", e => {
  const btn = e.target.closest && e.target.closest(".term");
  if (btn && !pinnedTerm && btn !== dismissed) showTerm(btn, false);
});
document.addEventListener("focusout", e => {
  dismissed = null;
  if (!pinnedTerm && e.target.closest && e.target.closest(".term")) hideTerm();
});
if (canHover){
  document.addEventListener("mouseover", e => {
    const btn = e.target.closest && e.target.closest(".term");
    if (btn && !pinnedTerm) showTerm(btn, false);
  });
  document.addEventListener("mouseout", e => {
    if (!pinnedTerm && e.target.closest && e.target.closest(".term")) hideTerm();
  });
}

/* ===================== panel modes ===================== */
const modeChips = { story:document.getElementById("modeStories"), compare:document.getElementById("modeCompare"),
                    layers:document.getElementById("modeLayers"),
                    animals:document.getElementById("modeAnimals") };
function setMode(m){
  glossSeen.clear(); hideTerm();
  mode = m;
  for (const k in modeChips) modeChips[k].setAttribute("aria-pressed", k === m);
}
function backButton(){ return '<button class="back">&larr; ' + esc(PERIODS[idx].name) + '</button>'; }
function refreshMode(){
  const b = panel.querySelector(".back");
  if (b) b.innerHTML = "&larr; " + esc(PERIODS[idx].name);
  if (mode === "story" && storyId && b) b.innerHTML = "&larr; All stories";
  if (mode === "layers"){ markCurrentLayers(); revealCurrentLayer(); }
  if (mode === "animals") renderAnimals();          // the list belongs to the period
}
function enterMode(m){
  stopPlay(); cancelSeq();
  if (mode === m){ renderPeriod(); return; }
  if (m === "story") renderStories(); else if (m === "compare") renderCompare(); else if (m === "animals") renderAnimals(); else renderLayers(true);
  if (stackedMQ.matches && panel.scrollIntoView)
    panel.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block:"start" });
}
modeChips.story.addEventListener("click", () => enterMode("story"));
modeChips.compare.addEventListener("click", () => enterMode("compare"));
modeChips.layers.addEventListener("click", () => enterMode("layers"));
modeChips.animals.addEventListener("click", () => enterMode("animals"));

/* ---------- stories ---------- */
let storyId = null;
function renderStories(){
  setMode("story"); selected = null; clearHighlights(); storyId = null;
  panel.innerHTML =
    '<div class="fade">' + backButton() +
    '<p class="kicker">Stories</p>' +
    '<h2 class="p-head">How moving ground shapes life</h2>' +
    '<p class="p-body">Each story follows one thread across the periods and moves the globe to the moments it names. Every one ends with what is known and what is still argued over.</p>' +
    '<ul class="sites stories">' + STORIES.map(s => '<li><button class="site-btn" data-id="' + s.id + '"><span class="pin"></span>' +
      '<span><span class="st">' + esc(s.title) + '</span><br><span class="sd">' + esc(s.sub) + '</span></span></button></li>').join("") + '</ul></div>';
  panel.querySelector(".back").addEventListener("click", renderPeriod);
  panel.querySelectorAll(".site-btn").forEach(b => b.addEventListener("click", () => renderStory(b.dataset.id)));
  panel.scrollTop = 0;
}
function stepWhen(a){ return a === 0 ? "Today" : a < 0 ? "In " + -a + " million years" : a + " million years ago"; }
function renderStory(id, open){
  const s = STORIES.find(x => x.id === id);
  setMode("story"); selected = null; clearHighlights(); storyId = id;
  const steps = s.extinctions ? EXTINCTIONS.map(x => ({ age:x.age, label:x.name, loss:x.loss, text:x.cause, places:x.places, sources:x.sources })) : s.steps;
  panel.innerHTML =
    '<div class="fade"><button class="back">&larr; All stories</button>' +
    '<p class="kicker">Stories</p>' +
    '<h2 class="p-head">' + esc(s.title) + '</h2><p class="p-sub">' + esc(s.sub) + '</p>' +
    s.body.map(b => '<p class="p-body">' + gloss(b) + '</p>').join("") +
    '<ol class="cmps steps">' + steps.map((t, i) => '<li class="cmp" data-i="' + i + '"><h3 class="cmp-t">' + esc(t.label) + '</h3>' +
      (t.loss ? '<p class="an-size">' + esc(t.loss) + '</p>' : '') + '<p class="cmp-b">' + gloss(t.text) + '</p>' +
      '<div class="cmp-act"><button class="chip go">Show on globe</button><span class="cmp-when">' + stepWhen(t.age) + '</span></div>' +
      sourcesLine(t.sources) + '</li>').join("") + '</ol>' +
    '<p class="sure"><b>How sure is this?</b> ' + esc(s.sure) + '</p>' +
    (id === "temperature" ? climateTable() : "") + sourcesLine(s.sources) + readingList(s.sources) + '</div>';
  panel.querySelector(".back").addEventListener("click", renderStories);
  const items = panel.querySelectorAll(".steps .cmp");
  const show = i => {
    stopPlay(); cancelSeq();
    items.forEach((li, k) => li.classList.toggle("active", k === i));
    setHighlights(steps[i].places.map(p => Object.assign({}, p, { only:null })));
    travel(steps[i].age, highlights.map(h => h.place));
    scrollToGlobe();
  };
  items.forEach((li, i) => li.querySelector(".go").addEventListener("click", () => show(i)));
  panel.scrollTop = 0;
  if (open !== undefined){ show(open); if (items[open].scrollIntoView) items[open].scrollIntoView({ block:"nearest" }); }
}

/* ---------- look-alikes and relatives ---------- */
function cmpSteps(c){
  const steps = [];
  for (const pl of c.places){
    const pid = pl.period || c.period;
    let s = steps.find(x => x.pid === pid);
    if (!s) steps.push(s = { pid, places:[] });
    s.places.push(pl);
  }
  return steps;
}
function cmpTable(t){
  return '<div class="cmp-table"><table><thead><tr><td></td>' + t.cols.map(c => '<th scope="col">' + esc(c) + '</th>').join("") +
    '</tr></thead><tbody>' + t.rows.map(r => '<tr><th scope="row">' + esc(r[0]) + '</th>' +
      r.slice(1).map(v => '<td>' + esc(v) + '</td>').join("") + '</tr>').join("") + '</tbody></table></div>';
}
function renderCompare(){
  setMode("compare"); selected = null; clearHighlights();
  panel.innerHTML =
    '<div class="fade">' + backButton() +
    '<p class="kicker">Comparisons</p>' +
    '<h2 class="p-head">Look-alikes and relatives</h2>' +
    '<p class="p-body">Two places can resemble each other because they used to be one place, ' +
    'or because the same conditions produced the same result twice. Put the continents back ' +
    'where they were and the globe shows which.</p>' +
    COMPARE_GROUPS.map(g =>
      '<h3 class="grp-title">' + esc(g.title) + '</h3>' +
      '<p class="grp-sub">' + esc(g.sub) + '</p>' +
      '<ul class="cmps">' + COMPARISONS.filter(c => c.group === g.id).map(c => {
        const steps = cmpSteps(c);
        const when = steps.map(s => periodPhrase(PERIODS[periodIndex(s.pid)])).join(", then ");
        return '<li class="cmp" data-id="' + c.id + '">' +
          '<h4 class="cmp-t">' + esc(c.title) + '</h4>' +
          '<p class="cmp-b">' + gloss(c.body) + '</p>' + (c.table ? cmpTable(c.table) : "") +
          '<ul class="cmp-places">' + c.places.map((pl, i) =>
            '<li><button class="place" data-i="' + i + '"><span class="pin"></span>' + esc(pl.label) +
            (steps.length > 1 ? '<span class="pw"> · ' + esc(PERIODS[periodIndex(pl.period || c.period)].name) + '</span>' : '') +
            '</button></li>').join("") + '</ul>' +
          '<div class="cmp-act"><button class="chip go">Show on globe</button>' +
          '<span class="cmp-when">Shown in ' + esc(when).replace(/^today/, "the present") + '</span></div>' +
          sourcesLine(c.sources) + (c.table ? readingList(c.sources) : "") + '</li>';
      }).join("") + '</ul>'
    ).join("") + '</div>';
  panel.querySelector(".back").addEventListener("click", renderPeriod);
  panel.querySelectorAll(".cmp").forEach(li => {
    const c = COMPARISONS.find(x => x.id === li.dataset.id);
    li.querySelector(".go").addEventListener("click", () => showComparison(c));
    li.querySelectorAll(".place").forEach(b =>
      b.addEventListener("click", () => showComparison(c, c.places[+b.dataset.i])));
  });
  panel.scrollTop = 0;
}

/* Inherited pairs stay marked as the plates move, so stepping through the
   timeline shows them separating. Convergent pairs are marked only in the
   period they belong to. With `one`, a single place is shown.            */
function showComparison(c, one){
  stopPlay(); cancelSeq();
  if (activeCmp !== c.id){
    setHighlights(c.places.map(pl => Object.assign({}, pl,
      { only: c.group === "convergent" ? (pl.period || c.period) : null })));
    activeCmp = c.id;
  }
  panel.querySelectorAll(".cmp").forEach(li =>
    li.classList.toggle("active", li.dataset.id === c.id));
  const live = highlights.map(h => h.place);
  const steps = one
    ? [{ pid: one.period || c.period, places:[live[c.places.indexOf(one)]] }]
    : cmpSteps(c).map(s => ({ pid:s.pid, places:s.places.map(pl => live[c.places.indexOf(pl)]) }));
  (function run(k){
    showPlaces(periodIndex(steps[k].pid), steps[k].places);
    if (k + 1 < steps.length) seqTimer = setTimeout(() => run(k + 1), (reduced ? 0 : driftDur) + PULSE_MS + 1200);
  })(0);
  scrollToGlobe();
}

/* ---------- animals ---------- */
const HABITAT = {
  marine:     { name:"Sea",         icon:'<path d="M2 9c3-3 5-3 8 0s5 3 8 0M2 15c3-3 5-3 8 0s5 3 8 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' },
  freshwater: { name:"Fresh water", icon:'<path d="M10 2.5c3.4 4.2 5.2 7 5.2 9.4a5.2 5.2 0 0 1-10.4 0C4.8 9.5 6.6 6.7 10 2.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
  land:       { name:"Land",        icon:'<path d="M2 16h16M4 16l4-8 3 5 2-3 3 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' },
  air:        { name:"Air",         icon:'<path d="M2 12c4-1 6-4 8-8 2 4 4 7 8 8-3 0-5 1-8 4-3-3-5-4-8-4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' }
};
let activeAnimal = null;

function renderAnimals(){
  setMode("animals"); selected = null; clearHighlights(); activeAnimal = null;
  const p = PERIODS[idx], list = (typeof ANIMALS !== "undefined" && ANIMALS[p.id]) || [];
  const order = ["marine", "freshwater", "land", "air"];
  panel.innerHTML =
    '<div class="fade">' + backButton() +
    '<p class="kicker">Animals</p>' +
    '<h2 class="p-head">Animals of ' + (p.ma === 0 ? "today" : "the " + esc(p.name)) + '</h2>' +
    '<p class="p-sub">' + esc(p.span) + '</p>' +
    (list.length ? "" : '<p class="p-body">No animals are listed for this period yet.</p>') +
    '<ul class="animals">' + list.slice().sort((a, b) => order.indexOf(a.habitat) - order.indexOf(b.habitat)).map(a => {
      const i = list.indexOf(a), h = HABITAT[a.habitat] || HABITAT.land;
      const site = a.site ? p.sites.findIndex(s => s.title === a.site) : -1;
      return '<li class="animal" data-i="' + i + '">' +
        '<div class="an-pic">' + (a.img
          ? '<img src="' + esc(a.img) + '" alt="" loading="lazy">'
          : '<svg viewBox="0 0 20 20" aria-hidden="true">' + h.icon + '</svg>') + '</div>' +
        '<div class="an-text">' +
        '<h4 class="cmp-t">' + esc(a.genus) + ' <span class="an-group">(' + esc(a.group) + ')</span></h4>' +
        '<p class="an-tag"><svg viewBox="0 0 20 20" aria-hidden="true">' + h.icon + '</svg>' + esc(h.name) + '</p>' +
        '<p class="an-size">' + esc(a.size) + '</p>' +
        '<p class="cmp-b">' + gloss(a.environment + ' ' + a.matters) + '</p>' +
        '<div class="cmp-act"><button class="chip go">Show on globe</button>' +
        '<span class="cmp-when">Found at ' + esc(a.place) + '</span></div>' +
        (site >= 0 ? '<button class="place an-site" data-site="' + site + '"><span class="pin"></span>Read about ' +
                     esc(a.site) + '</button>' : '') +
        sourcesLine(a.sources) + '</div></li>';
    }).join("") + '</ul></div>';
  panel.querySelector(".back").addEventListener("click", renderPeriod);
  panel.querySelectorAll(".animal").forEach(li => {
    li.querySelector(".go").addEventListener("click", () => showAnimal(+li.dataset.i));
    const s = li.querySelector(".an-site");
    if (s) s.addEventListener("click", () => selectSite(+s.dataset.site));
  });
  panel.scrollTop = 0;
}
function showAnimal(i){
  stopPlay(); cancelSeq();
  const a = ANIMALS[PERIODS[idx].id][i];
  activeAnimal = i;
  panel.querySelectorAll(".animal").forEach(li => li.classList.toggle("active", +li.dataset.i === i));
  setHighlights([{ lon:a.lon, lat:a.lat, on:a.on, short:a.genus, only:null }]);
  showPlaces(idx, [highlights[0].place]);
  scrollToGlobe();
}

/* ---------- stratigraphic column ---------- */
const BASEMENT = "#69757F", LITH_INK = "#0B1017";
const COL_SCALE = .3, COL_MAXH = 150;      // pixels per metre; cap for very thick units
let colBuiltW = 0;

function wrapText(str, max){
  const out = []; let line = "";
  for (const w of String(str).split(" ")){
    if (line && (line + " " + w).length > max){ out.push(line); line = w; }
    else line = line ? line + " " + w : w;
  }
  if (line) out.push(line);
  return out;
}
function layerColour(L){
  return L.period ? PERIODS[periodIndex(L.period)].colour : BASEMENT;
}
function wavy(xa, xb, y, amp){
  const n = Math.max(2, Math.round(Math.abs(xb - xa) / 20)), w = (xb - xa) / n;
  let d = "";
  for (let i = 0; i < n; i++){
    const x = xa + w * i;
    d += "Q" + (x + w/2).toFixed(1) + " " + (y + (i % 2 ? -2 : 2) * amp).toFixed(1) +
         " " + (x + w).toFixed(1) + " " + y.toFixed(1);
  }
  return d;
}
/* lithology hatching: [tile width, tile height, marks] */
const LITH = {
  sandstone:  [8, 8,  '<circle cx="2" cy="2" r=".9"/><circle cx="6" cy="6" r=".9"/>'],
  shale:      [14, 6, '<path d="M1 3h8"/>'],
  limestone:  [18, 12,'<path d="M0 .5h18M0 6.5h18M4 .5v6M13 6.5v6"/>'],
  chalk:      [22, 14,'<path d="M0 .5h22M5 .5v5M16 7.5v5" stroke-opacity=".7"/>'],
  coal:       [14, 16,'<path d="M0 3h14" stroke-width="3.2"/><path d="M1 10h8"/>'],
  mixed:      [14, 12,'<circle cx="3" cy="3" r=".9"/><circle cx="10" cy="3" r=".9"/><path d="M2 9h8"/>'],
  crystalline:[16, 16,'<path d="M3 3l3 4M11 2l-3 4M4 12l4-2M12 10l2 4"/>'],
  till:       [16, 14,'<circle cx="4" cy="4" r="2" fill="none"/><circle cx="12" cy="9" r="1.3" fill="none"/><circle cx="5" cy="11" r=".8"/>']
};
function columnWidth(host){
  return Math.max(250, host.clientWidth ? Math.floor(host.clientWidth) - 2 : 340);
}

function buildColumn(){
  const host = document.getElementById("colScroll");
  if (!host) return;
  const col = COLUMNS[colIdx];
  const keep = host.scrollTop, rebuilt = host.firstChild !== null;
  const W = columnWidth(host);
  colBuiltW = W;
  const x0 = 1, colW = W < 330 ? 84 : 112, x1 = x0 + colW, lx = x1 + 18;
  const maxName = Math.max(12, Math.floor((W - lx - 4) / 6.9));
  const maxMeta = Math.max(14, Math.floor((W - lx - 4) / 6.1));

  /* measure rows; data runs bottom to top */
  const rows = col.layers.map(L => {
    const name = wrapText(L.name, maxName);
    const meta = wrapText(L.gap || L.marker ? L.note : L.age, maxMeta);
    const textH = name.length * 15 + meta.length * 13.5;
    let h, cut = false;
    if (L.gap || L.marker) h = Math.max(30, textH + 12);
    else if (L.m == null)  h = Math.max(64, textH + 12);
    else {
      h = Math.max(textH + 10, L.m * COL_SCALE);
      if (h > COL_MAXH){ h = COL_MAXH; cut = true; }
    }
    return { L, name, meta, h: Math.round(h), cut };
  });
  const H = rows.reduce((a, r) => a + r.h, 0) + 12;
  let y = H - 2;
  for (const r of rows){ y -= r.h; r.y = y; }

  let defs = "", body = "";
  for (const k in LITH)
    defs += '<pattern id="lith-' + k + '" width="' + LITH[k][0] + '" height="' + LITH[k][1] +
            '" patternUnits="userSpaceOnUse"><g fill="' + LITH_INK + '" stroke="' + LITH_INK +
            '" stroke-width="1" stroke-linecap="round">' + LITH[k][2] + '</g></pattern>';

  rows.forEach((r, i) => {
    const L = r.L, yT = r.y, yB = r.y + r.h, mid = (yT + yB) / 2;
    let rock = "";
    if (L.marker){
      rock = '<path class="rim" d="M' + x0 + ' ' + mid + 'H' + (x1 + 10) + '"/>';
    } else if (L.gap){
      rock = '<path class="gap" d="M' + x0 + ' ' + (yT + 5) + wavy(x0, x1, yT + 5, 2.2) +
             'L' + x1 + ' ' + (yB - 5) + wavy(x1, x0, yB - 5, 2.2) + 'Z"/>';
    } else {
      let fill = layerColour(L);
      if (L.to){
        defs += '<linearGradient id="lg-' + i + '" x1="0" y1="1" x2="0" y2="0">' +
                '<stop offset=".15" stop-color="' + fill + '"/><stop offset=".85" stop-color="' +
                PERIODS[periodIndex(L.to)].colour + '"/></linearGradient>';
        fill = "url(#lg-" + i + ")";
      }
      if (L.patchy){
        /* channel fills cut into the unit below */
        let below = BASEMENT;
        for (let j = i - 1; j >= 0; j--)
          if (!rows[j].L.gap && !rows[j].L.marker){ below = layerColour(rows[j].L); break; }
        rock = '<rect class="rock" x="' + x0 + '" y="' + yT + '" width="' + colW + '" height="' + r.h +
               '" fill="' + below + '"/>';
        for (const f of [[.06, .40], [.52, .94]]){
          const a = x0 + colW * f[0], b = x0 + colW * f[1];
          rock += '<path class="rock chan" d="M' + a.toFixed(1) + ' ' + (yT + 1) + 'H' + b.toFixed(1) +
                  'Q' + ((a + b) / 2).toFixed(1) + ' ' + (yT + 1 + (r.h - 5) * 2) + ' ' + a.toFixed(1) +
                  ' ' + (yT + 1) + 'Z" fill="' + fill + '"/>';
        }
      } else {
        rock = '<rect class="rock" x="' + x0 + '" y="' + yT + '" width="' + colW + '" height="' + r.h +
               '" fill="' + fill + '"/>' +
               '<rect class="lith" x="' + x0 + '" y="' + yT + '" width="' + colW + '" height="' + r.h +
               '" fill="url(#lith-' + (LITH[L.lith] ? L.lith : "mixed") + ')"/>';
      }
      rock += '<path class="seam" d="M' + x0 + ' ' + yB + 'H' + x1 + '"/>';
      if (r.cut){
        const q = colW / 8;
        rock += '<path class="cut" d="M' + x0 + ' ' + mid + 'h' + (q*3) + 'l' + (q/2) + ' -7l' + q +
                ' 14l' + (q/2) + ' -7H' + x1 + '"/>';
      }
    }
    const ty = mid - (r.name.length * 15 + r.meta.length * 13.5) / 2 + 11;
    const text =
      '<text class="l-name' + (L.gap || L.marker ? " it" : "") + '" x="' + lx + '" y="' + ty.toFixed(1) + '">' +
      r.name.map((t, k) => '<tspan x="' + lx + '" dy="' + (k ? 15 : 0) + '">' + esc(t) + '</tspan>').join("") +
      '</text><text class="l-meta" x="' + lx + '" y="' + (ty + r.name.length * 15 - 1.5).toFixed(1) + '">' +
      r.meta.map((t, k) => '<tspan x="' + lx + '" dy="' + (k ? 13.5 : 0) + '">' + esc(t) + '</tspan>').join("") +
      '</text>';
    const tick = L.marker ? "" : '<path class="tick" d="M' + (x1 + 3) + ' ' + mid + 'h10"/>';
    const label = L.name + ". " + (L.gap || L.marker ? L.note : L.age + ". " + L.thick);
    body += L.marker
      ? '<g class="layer-mark">' + rock + text + '</g>'
      : '<g class="layer' + (L.gap ? " is-gap" : "") + '" data-i="' + i + '" role="button" tabindex="0" aria-label="' +
        esc(label).replace(/"/g, "&quot;") + '">' + rock + tick + text +
        '<rect class="frame" x="' + (x0 + .5) + '" y="' + (yT + .5) + '" width="' + (colW - 1) +
        '" height="' + (r.h - 1) + '"/>' +
        '<rect class="hit" x="0" y="' + yT + '" width="' + W + '" height="' + r.h + '"/></g>';
  });

  host.innerHTML = '<svg class="column" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H +
    '" role="group" aria-label="Stratigraphic column: ' + esc(col.title) + ', oldest at the bottom"><defs>' +
    defs + '</defs>' + body + '</svg>';
  host.querySelectorAll(".layer").forEach(g => {
    const i = +g.dataset.i;
    g.addEventListener("click", () => selectLayer(i));
    g.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " "){ e.preventDefault(); selectLayer(i); }
    });
  });
  markCurrentLayers();

  /* open at the current period's layer if there is one, else at the bottom */
  if (rebuilt) host.scrollTop = keep;
  else {
    const cur = rows.find(r => r.L.period === PERIODS[idx].id || r.L.to === PERIODS[idx].id);
    host.scrollTop = cur ? Math.max(0, cur.y + cur.h / 2 - host.clientHeight / 2) : H;
  }
}
function markCurrentLayers(){
  const id = PERIODS[idx].id, layers = COLUMNS[colIdx].layers;
  panel.querySelectorAll(".layer").forEach(g => {
    const L = layers[+g.dataset.i];
    g.setAttribute("aria-current", !!L.period && (L.period === id || L.to === id));
    g.classList.toggle("sel", +g.dataset.i === activeLayer);
  });
}
/* scroll the column, not the page, until the current period's layer shows */
function revealCurrentLayer(){
  const host = document.getElementById("colScroll");
  const hit = host && host.querySelector('.layer[aria-current="true"] .hit');
  if (!hit) return;
  const y = +hit.getAttribute("y"), h = +hit.getAttribute("height");
  if (y < host.scrollTop || y + h > host.scrollTop + host.clientHeight)
    host.scrollTop = Math.max(0, y + h / 2 - host.clientHeight / 2);
}
function showColumnPlace(pi){
  const c = COLUMNS[colIdx];
  setHighlights([{ lon:c.lon, lat:c.lat, short:c.short, only:null }]);
  showPlaces(pi, [highlights[0].place]);
}

function renderLayerCard(){
  const card = document.getElementById("layerCard");
  const L = activeLayer == null ? null : COLUMNS[colIdx].layers[activeLayer];
  if (!L){
    card.innerHTML = '<p class="lc-empty">Click a layer. The globe moves to that period and marks ' +
      'where the column stands. Layer colours match the timeline beside the globe.</p>';
    return;
  }
  const p = L.period ? PERIODS[periodIndex(L.period)] : null;
  card.innerHTML =
    '<p class="kicker">' + esc(L.age) + '</p>' +
    '<h3 class="lc-name">' + esc(L.name) + '</h3>' +
    '<p class="lc-env">' + gloss(L.env) + '</p>' +
    '<p class="lc-thick">' + esc(L.gap ? L.note : L.thick) + '</p>' +
    '<div class="cmp-act"><button class="chip go">Show on globe</button><span class="cmp-when">' +
    (p ? "Globe set to " + esc(periodPhrase(p)) : "Outside this timeline; the globe stays where it is") +
    '</span></div>' + sourcesLine(L.sources);
  card.querySelector(".go").addEventListener("click", () => { selectLayer(activeLayer); scrollToGlobe(); });
}
function selectLayer(i){
  stopPlay(); cancelSeq();
  const L = COLUMNS[colIdx].layers[i];
  activeLayer = i;
  renderLayerCard();
  showColumnPlace(L.period ? periodIndex(L.period) : idx);
  markCurrentLayers();
}

function renderLayers(locate){
  setMode("layers"); selected = null; clearHighlights();
  const col = COLUMNS[colIdx];
  panel.innerHTML =
    '<div class="fade">' + backButton() +
    '<p class="kicker">Layers</p>' +
    '<h2 class="p-head">' + esc(col.title) + '</h2>' +
    '<p class="p-sub">' + esc(col.where) + '</p>' +
    '<p class="p-body">' + esc(col.intro) + '</p>' + sourcesLine(col.sources) +
    '<div class="col-switch" role="group" aria-label="Choose a column">' +
    COLUMNS.map((c, k) => '<button class="chip" data-k="' + k + '" aria-pressed="' + (k === colIdx) + '">' +
      esc(c.short) + '</button>').join("") + '</div>' +
    '<div class="layer-card" id="layerCard" aria-live="polite"></div>' +
    '<div class="col-scroll" id="colScroll" tabindex="0" aria-label="Stratigraphic column, scrollable"></div>' +
    '<p class="col-note"><span class="scalebar" style="height:' + (100 * COL_SCALE) + 'px"></span>' +
    '<span>The bar is 100 m of rock, and the oldest layer is at the bottom. Thin layers are drawn at a ' +
    'legible minimum and the thickest are cut short with a zigzag. A wavy break is an unconformity, a ' +
    'span of time that left no rock here.</span></p></div>';
  panel.querySelector(".back").addEventListener("click", renderPeriod);
  panel.querySelectorAll(".col-switch .chip").forEach(b => b.addEventListener("click", () => {
    if (+b.dataset.k === colIdx) return;
    colIdx = +b.dataset.k; activeLayer = null; renderLayers(true);
  }));
  renderLayerCard();
  buildColumn();
  if (locate) showColumnPlace(idx);
  panel.scrollTop = 0;
}
window.addEventListener("resize", () => {
  fitLabels(); EARTH.resize(); buildClimate();
  const host = document.getElementById("colScroll");
  if (mode === "layers" && host && Math.abs(columnWidth(host) - colBuiltW) > 8) buildColumn();
});

/* ===================== period switching ===================== */
function setPeriod(next, instant){
  if (next === idx) return void goToPeriodAge();
  changePeriod(next);
  drift(PERIODS[next].ma, instant);
  const p = PERIODS[idx];
  if (p.view) sail(p.view[0], p.view[1], !instant);
}
/* the page around the globe changes with the period; what the globe itself shows follows `age` */
function changePeriod(next){
  fromIdx = idx; idx = next;
  const p = PERIODS[idx];
  document.documentElement.style.setProperty("--accent", p.accent);
  document.querySelectorAll(".seg").forEach((b, i) =>
    b.setAttribute("aria-current", i === idx ? "true" : "false"));
  revealSeg();
  buildPeriod();
  if (mode === "compare" || mode === "layers" || mode === "animals"){ selected = null; refreshMode(); }
  else if (mode === "story"){ selected = null; refreshMode(); }
  else renderPeriod();
}
let roadFrom = 0, roadTo = 0, trip = 0;
function drift(to, instant){
  ageFrom = age; ageTo = to; tMix = 0;
  roadFrom = MOTION.travelled(ageFrom); roadTo = MOTION.travelled(to);
  driftDur = reduced || instant ? 1 : Math.min(DRIFT_MAX, DRIFT_MS + DRIFT_DEG * Math.abs(roadTo - roadFrom));
  const mine = ++trip, asked = performance.now();
  driftStart = asked;
  if (instant){ tMix = 1; age = to; showAge(); }
  /* wait for the new painting, briefly, so that loading it does not catch the plates mid-way */
  let gone = false;
  const go = () => {
    if (gone || mine !== trip) return;
    gone = true;
    pulseStart += performance.now() - asked;
    driftStart = performance.now(); if (camWith === mine) camStart = driftStart;
  };
  const waiting = dress(to, driftDur * .85, go) && !reduced && !instant;
  if (!waiting) gone = true;
  else if (!gone){ driftStart = asked + 1e9; setTimeout(go, 1500); }
}
let camWith = 0;                                       // the trip that the camera is keeping time with
function sail(lon, lat, along){                        // turn the globe, over the same time as the plates if they are moving too
  camFrom = [viewLon, viewLat]; camTarget = [lon, lat];
  camDur = along ? driftDur : CAM_MS; camStart = along ? driftStart : performance.now(); camWith = along ? trip : 0;
}
/* which painting the moving crust wears; the last 50 million years have none of their own and keep the Paleogene's */
let worn = null;
function dress(at, ms, ready){                          // returns whether there is a painting to wait for
  const id = idx !== NOW ? PERIODS[idx].id : at > .5 ? PERIODS[NOW - 1].id : worn;
  if (!id || id === worn) return false;
  EARTH.wear(worn = id, ms, ready); return true;
}
/* with the globe at rest, get the periods on either side ready */
function lookAhead(){
  for (const i of [idx + 1, idx - 1]) if (PERIODS[i] && i !== NOW) EARTH.expect(PERIODS[i].id);
}
/* after the slider has been used, the globe may stand away from the date the places belong to */
function goToPeriodAge(){
  const to = PERIODS[idx].ma;
  if (tMix < 1 ? ageTo === to : Math.abs(age - to) < .5) return false;
  drift(to); return true;
}

/* ===================== the slider ===================== */
const slider = document.getElementById("ageSlider");
function ageText(a){
  const n = Math.round(Math.abs(a));
  return n < 1 ? "present" : a < 0 ? "+" + n + " million years" : n + " Ma";
}
/* the names of the time, for the stretch between the Paleogene and now that has no stop of its own */
function eraName(a){ return idx !== NOW || a < 1 ? PERIODS[idx].name : a > 2.58 ? "Neogene" : "Quaternary"; }
function showAge(){
  document.getElementById("stampName").textContent = eraName(age);
  document.getElementById("stampAge").textContent = ageText(age);
  slider.value = 1000 * timeX(age);
  const n = Math.round(Math.abs(age));
  slider.setAttribute("aria-valuetext", n < 1 ? "present" : n + " million years " + (age < 0 ? "from now" : "ago"));
  moveCursor();
}
function periodAt(a){
  if (Math.abs(a) < 1) return NOW;
  if (a < 0) return PERIODS.findIndex(p => p.ma < 0);
  const i = PERIODS.findIndex(p => a > p.end);
  return i < 0 ? NOW : i;
}
/* the slider and the chart share one scale: the past takes most of the width, the future the rest */
const PAST_SHARE = .86;
function timeX(a){ return a >= 0 ? PAST_SHARE * (1 - a / MOTION.oldest) : PAST_SHARE + (1 - PAST_SHARE) * a / MOTION.furthest; }
function timeAge(x){ return x <= PAST_SHARE ? MOTION.oldest * (1 - x / PAST_SHARE) : MOTION.furthest * (x - PAST_SHARE) / (1 - PAST_SHARE); }
function scrub(x){
  stopPlay(); cancelSeq(); hideHint();
  age = timeAge(Math.max(0, Math.min(1, x))); if (Math.abs(age) < 1.5) age = 0;
  tMix = 1;
  const i = periodAt(age);
  if (i !== idx)changePeriod(i);
  dress(age, 700); showAge();
}
slider.min = 0; slider.max = 1000; slider.step = "any";
slider.addEventListener("input", () => scrub(slider.value / 1000));
slider.addEventListener("keydown", e => {                 // a key press moves five million years
  const by = { ArrowLeft:5, ArrowDown:5, ArrowRight:-5, ArrowUp:-5, PageDown:50, PageUp:-50 }[e.key];
  if (!by) return;
  e.preventDefault(); scrub(timeX(Math.max(MOTION.furthest, Math.min(MOTION.oldest, age + by))));
});

/* ===================== the temperature chart ===================== */
const chart = document.getElementById("climate"), chartRead = document.getElementById("climateRead");
const CH = 96, CT_LOW = 8, CT_HIGH = 46, CH_BASE = CH - 12;
let chartW = 0;
function buildClimate(){
  const W = chartW = Math.max(240, Math.round(chart.clientWidth || 520));
  const x = a => (timeX(a) * W).toFixed(1), y = t => (6 + (CT_HIGH - t) / (CT_HIGH - CT_LOW) * (CH_BASE - 6)).toFixed(1);
  const mid = r => (r[0] + r[1]) / 2;
  const line = CLIMATE.map((r, i) => (i ? "L" : "M") + x(mid(r)) + " " + y(r[3])).join("");
  const band = CLIMATE.map((r, i) => (i ? "L" : "M") + x(mid(r)) + " " + y(r[4])).join("") +
               CLIMATE.slice().reverse().map(r => "L" + x(mid(r)) + " " + y(r[2])).join("") + "Z";
  const past = PERIODS.filter(p => p.end);
  chart.innerHTML = '<svg width="' + W + '" height="' + CH + '" viewBox="0 0 ' + W + ' ' + CH + '" role="img" ' +
    'aria-label="Average surface temperature of the Earth over the last 485 million years, between about 11 and 36 degrees Celsius. The figures are in the story Half a billion years of temperature.">' +
    [10, 20, 30, 40].map(t => '<path class="cg" d="M0 ' + y(t) + 'H' + x(0) + '"/><text class="ct" x="2" y="' + (y(t) - 3) + '">' + t + '°C</text>').join("") +
    '<path class="cband" d="' + band + '"/><path class="cline" d="' + line + '"/>' +
    past.map((p, i) => { const a = x(i ? past[i - 1].end : MOTION.oldest), b = x(p.end);
      return '<rect x="' + a + '" y="' + (CH_BASE + 4) + '" width="' + Math.max(1, b - a - 1).toFixed(1) + '" height="5" fill="' + p.colour + '"/>'; }).join("") +
    '<rect x="' + x(23) + '" y="' + (CH_BASE + 4) + '" width="' + (x(0) - x(23)).toFixed(1) + '" height="5" fill="' + PERIODS[NOW].colour + '"/>' +
    '<rect x="' + (+x(0) + 1) + '" y="' + (CH_BASE + 4) + '" width="' + (W - x(0) - 1).toFixed(1) + '" height="5" fill="' + PERIODS[PERIODS.length - 1].colour + '"/>' +
    '<text class="ct" x="' + (+x(0) + 7) + '" y="' + y(26) + '">Future</text>' +
    '<path class="ccur" id="chartCursor" d="M0 0V' + CH_BASE + '"/></svg>' +
    EXTINCTIONS.map((e, i) => '<button class="ext" data-i="' + i + '" style="left:' + (timeX(e.age) * 100).toFixed(2) + '%" title="' + esc(e.name) + ': mass extinction" aria-label="Mass extinction, ' +
      esc(e.name) + ', ' + e.age + ' million years ago"></button>').join("");
  chart.querySelectorAll(".ext").forEach(b => b.addEventListener("click", ev => { ev.stopPropagation(); renderStory("extinctions", +b.dataset.i); }));
  moveCursor();
}
function moveCursor(){
  const c = document.getElementById("chartCursor");
  if (c) c.setAttribute("transform", "translate(" + (timeX(age) * chartW).toFixed(1) + ",0)");
  chartRead.innerHTML = readTemp(age) + ' <span class="ext-key"><i></i>Mass extinction</span>';
}
function readTemp(a){
  const r = CLIMATE.find(q => a >= q[0] && a <= q[1]);
  if (a < 0) return "<b>" + ageText(a) + "</b> The temperature record ends at the present.";
  if (!r) return "<b>" + ageText(a) + "</b> The temperature record starts 485 million years ago.";
  return "<b>" + (a < 1 ? "Present" : ageText(a)) + "</b> Average surface temperature about " + Math.round(r[3]) + "°C, likely between " + Math.round(r[2]) + " and " + Math.round(r[4]) + ". " + sourcesInline([568]);
}
function sourcesInline(list){ return '<span class="src">Source: ' + sourceLinks(list) + '</span>'; }
function climateTable(){
  return '<details class="reading"><summary>See the figures</summary><div class="cmp-table"><table><thead><tr><th scope="col">Million years ago</th><th scope="col">Average</th><th scope="col">Likely range</th></tr></thead><tbody>' +
    CLIMATE.map(r => '<tr><th scope="row">' + r[1] + ' to ' + r[0] + '</th><td>' + r[3] + '°C</td><td>' + r[2] + ' to ' + r[4] + '°C</td></tr>').join("") + '</tbody></table></div></details>';
}
let charting = false;
const chartAt = e => { const b = chart.getBoundingClientRect(); return (e.clientX - b.left) / (b.width || 1); };
chart.addEventListener("pointerdown", e => { if (e.target.closest(".ext")) return; charting = true; chart.setPointerCapture(e.pointerId); scrub(chartAt(e)); });
chart.addEventListener("pointermove", e => {
  if (charting) scrub(chartAt(e));
  else if (e.pointerType === "mouse") chartRead.innerHTML = readTemp(timeAge(Math.max(0, Math.min(1, chartAt(e)))));
});
chart.addEventListener("pointerleave", () => { if (!charting) moveCursor(); });
for (const t of ["pointerup", "pointercancel"]) chart.addEventListener(t, () => { charting = false; });

/* ===================== timeline ribbon ===================== */
const ribbon = document.getElementById("ribbon");
PERIODS.forEach((p, i) => {
  const b = document.createElement("button");
  b.className = "seg"; b.setAttribute("role", "tab");
  b.setAttribute("aria-current", i === idx ? "true" : "false");
  b.innerHTML = '<span class="bar" style="background:' + p.colour + '"></span>' +
                '<span class="lab">' + p.name +
                '<span class="ma">' + (p.ma === 0 ? "now" : p.ma < 0 ? "in " + -p.ma + " Myr" : p.ma + " Ma") + '</span></span>';
  b.addEventListener("click", () => { stopPlay(); cancelSeq(); setPeriod(i); });
  ribbon.appendChild(b);
});

/* on a phone the timeline is a scrolling strip: keep the current period in it */
function revealSeg(){
  const cur = ribbon.children[idx];
  if (!cur || ribbon.scrollWidth <= ribbon.clientWidth) return;
  ribbon.scrollLeft = cur.offsetLeft - ribbon.offsetLeft - (ribbon.clientWidth - cur.offsetWidth) / 2;
}
revealSeg();

/* ===================== controls ===================== */
const playBtn = document.getElementById("playBtn"), playLabel = document.getElementById("playLabel");
function stopPlay(){
  playing = false; clearInterval(playTimer); playLabel.textContent = "Play through time";
  playBtn.setAttribute("aria-label", "Play through time");
}
playBtn.addEventListener("click", () => {
  if (playing){ stopPlay(); return; }
  cancelSeq();
  playing = true; playLabel.textContent = "Pause";
  if (idx === PERIODS.length - 1) setPeriod(0);
  playTimer = setInterval(() => {
    if (idx >= PERIODS.length - 1){ stopPlay(); return; }
    setPeriod(idx + 1);
  }, PLAY_MS);
});

document.querySelectorAll("[data-view]").forEach(b => {
  b.addEventListener("click", () => {
    const v = b.dataset.view.split(",").map(Number);
    sail(v[0], v[1]);
    hideHint();
  });
});
function toggle(id, get, set){
  const b = document.getElementById(id);
  b.addEventListener("click", () => { set(!get()); b.setAttribute("aria-pressed", get()); });
}
toggle("togIce",  () => showIce,  v => showIce = v);
toggle("togGrid", () => showGrid, v => showGrid = v);
toggle("togLabels", () => showLabels, v => showLabels = v);
toggle("togTerrain", () => showTerrain, v => { showTerrain = v; buildKey(); });
toggle("togBounds", () => showBounds, v => { showBounds = v; renderTodayKey(); });
todayCtl.querySelectorAll("[data-map]").forEach(b => b.addEventListener("click", () => setTodayView(b.dataset.map)));
toggle("togSpin", () => spinning, v => spinning = v);
document.getElementById("togSpin").setAttribute("aria-pressed", spinning);

/* drag to rotate */
let px = 0, py = 0;
function hideHint(){ if (!hintGone){ hintGone = true; hint.classList.add("hide"); } }
const touches = new Map();          // active pointers, for pinch
let pinchDist = 0, pinchZoom = 1;
function touchSpread(){
  const p = Array.from(touches.values());
  return Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
}
svg.addEventListener("pointerdown", e => {
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  svg.setPointerCapture(e.pointerId); hideHint();
  if (touches.size === 2){
    dragging = false; pinchDist = touchSpread() || 1; pinchZoom = zoom;
    return;
  }
  dragging = true; px = e.clientX; py = e.clientY;
  svg.classList.add("dragging");
});
svg.addEventListener("pointermove", e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2){ setZoom(pinchZoom * touchSpread() / pinchDist, true); return; }
  if (!dragging) return;
  const k = 380 / svg.getBoundingClientRect().width / zoom;
  viewLon -= (e.clientX - px) * 0.32 * k;
  viewLat = Math.max(-88, Math.min(88, viewLat + (e.clientY - py) * 0.32 * k));
  px = e.clientX; py = e.clientY; camTarget = null;
});
function endDrag(e){
  touches.delete(e.pointerId);
  try { svg.releasePointerCapture(e.pointerId); } catch (err) {}
  if (!dragging) return;
  dragging = false; svg.classList.remove("dragging");
}

/* ===================== zoom =====================
   Zoom scales the globe's radius, so markers and labels keep their size and
   more landmark names find room. The plain scroll wheel is left to the page;
   a trackpad pinch arrives as a wheel event with ctrlKey set.               */
const zoomOut = document.getElementById("zoomOut"), zoomReset = document.getElementById("zoomReset");
function applyZoom(){
  R = R0 * zoom;
  for (const d of discs) d[0].setAttribute("r", (R + d[1]).toFixed(1));
}
function setZoom(z, instant){
  zoomTarget = Math.max(1, Math.min(ZOOM_MAX, z));
  if (instant){ zoom = zoomTarget; applyZoom(); }
  zoomOut.disabled = zoomTarget <= 1;
  document.getElementById("zoomIn").disabled = zoomTarget >= ZOOM_MAX;
  zoomReset.hidden = zoomTarget <= 1.01;
  zoomReset.textContent = "Reset " + zoomTarget.toFixed(1).replace(".0", "") + "×";
  hideHint();
}
document.getElementById("zoomIn").addEventListener("click", () => setZoom(zoomTarget * 1.5));
zoomOut.addEventListener("click", () => setZoom(zoomTarget / 1.5));
zoomReset.addEventListener("click", () => setZoom(1));
svg.addEventListener("dblclick", e => { e.preventDefault(); setZoom(zoomTarget * 1.5); });
svg.addEventListener("wheel", e => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  setZoom(zoomTarget * Math.exp(-e.deltaY * .012), true);
}, { passive:false });
svg.addEventListener("pointerup", endDrag);
svg.addEventListener("pointercancel", endDrag);
svg.addEventListener("keydown", e => {
  const step = 9 / zoom;
  if (e.key === "ArrowLeft")  { viewLon -= step; camTarget = null; e.preventDefault(); }
  if (e.key === "ArrowRight") { viewLon += step; camTarget = null; e.preventDefault(); }
  if (e.key === "ArrowUp")    { viewLat = Math.min(88, viewLat + step); camTarget = null; e.preventDefault(); }
  if (e.key === "ArrowDown")  { viewLat = Math.max(-88, viewLat - step); camTarget = null; e.preventDefault(); }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") hideHint();
  if (e.key === "+" || e.key === "=") { setZoom(zoomTarget * 1.5); e.preventDefault(); }
  if (e.key === "-" || e.key === "_") { setZoom(zoomTarget / 1.5); e.preventDefault(); }
  if (e.key === "0") { setZoom(1); e.preventDefault(); }
});

/* about dialog */
const dlg = document.getElementById("aboutDlg");
document.getElementById("aboutBtn").addEventListener("click", () => dlg.showModal());
document.getElementById("aboutClose").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

/* ===================== go ===================== */
document.documentElement.style.setProperty("--accent", PERIODS[idx].accent);
/* static prose outside the panels, marked once at startup */
document.querySelectorAll("[data-gloss]").forEach(n => { n.innerHTML = gloss(n.textContent.trim()); });
document.querySelectorAll("[data-src]").forEach(n => {
  n.innerHTML = "Sources: " + sourceLinks(n.dataset.src.split(",").map(Number));
});
glossSeen.clear();

viewLon = PERIODS[idx].view[0]; viewLat = PERIODS[idx].view[1];
fitLabels();
buildPeriod();
renderPeriod();
buildClimate();
showAge();
setTodayView(todayView);
requestAnimationFrame(frame);
setTimeout(lookAhead, 2500);
