/* ===================== the painted Earth =====================
   Draws the planet on a canvas that sits under the SVG. The SVG keeps everything
   else: markers, labels, grid.

   Today is one image of the whole planet. The past and the future are painted
   crust that moves: for each period there is an image of the land as it looked
   then, laid out on today's map, and every piece of it is carried to its place by
   js/motion.js. Because the image travels with the crust, the continents can be
   drawn at any age and not only at the ages the images were painted for.

   WebGL 2 does the drawing. Without it today's image is drawn on the processor at
   a lower resolution, and the past is left to app.js, which draws plain outlines.

   The images are data URIs inside small script files, because a page opened from a
   folder may not read the pixels of an image file beside it. A file is fetched the
   first time it is wanted.                                                       */

const TEXTURES = {};

const EARTH = (function(){
  const host = document.querySelector(".globe-frame");
  const can = typeof HTMLCanvasElement !== "undefined" && typeof CanvasRenderingContext2D !== "undefined";
  const images = {}, waiting = {};         // file -> loaded Image; file -> callbacks
  let canvas = null, gl = null, soft = null, alpha = 0, box = null, dirty = true;
  const now  = { id:null, prev:null, mix:1, wanted:null, ms:450 };    // today's map
  const then = { id:null, prev:null, mix:1, wanted:null, ms:900 };    // the painted crust

  /* ---------- loading ---------- */
  function load(file, done){
    if (images[file]) return done(images[file]);
    if (waiting[file]) return void waiting[file].push(done);
    waiting[file] = [done];
    const key = file.split("/").pop(), finish = img => { const w = waiting[file]; delete waiting[file]; w.forEach(f => f(img)); };
    const s = document.createElement("script");
    s.src = "img/" + file + ".js";
    s.onerror = () => { s.remove(); finish(null); };
    s.onload = () => {
      const src = [].concat(TEXTURES[key]), imgs = src.map(() => new Image());
      let left = src.length;
      delete TEXTURES[key];
      imgs.forEach((im, i) => {
        im.onload = () => { if (--left === 0){ images[file] = imgs; finish(imgs); } };
        im.onerror = () => finish(null);
        im.src = src[i];
      });
    };
    document.head.appendChild(s);
  }

  /* Decoding and handing over a painting takes long enough to stop the picture, so it is done ahead of
     time: decoded off to the side, then passed to the graphics card one image a frame.               */
  const preparing = {}, KEEP = 4;                      // paintings kept on the card; the rest are let go
  let recent = [];
  function prepare(file, done){
    load(file, imgs => {
      if (!imgs || soft || !gl || !window.createImageBitmap) return done(imgs);
      if (imgs.every((_, i) => gl.tex[file + i])){ keep(file); return done(imgs); }
      if (preparing[file]) return void preparing[file].push(done);
      preparing[file] = [done];
      const finish = () => { const w = preparing[file]; delete preparing[file]; keep(file); w.forEach(f => f(imgs)); };
      const next = i => {
        if (i === imgs.length || !gl) return finish();
        createImageBitmap(imgs[i], file === "past/pieces" ? { colorSpaceConversion:"none", premultiplyAlpha:"none" } : {}).then(bmp =>
          requestAnimationFrame(() => { if (gl && !gl.tex[file + i]) texture(file, i, bmp); if (bmp.close) bmp.close(); next(i + 1); }), () => next(i + 1));
      };
      next(0);
    });
  }
  function keep(file){
    if (!/^past\/(?!pieces)/.test(file)) return;
    recent = recent.filter(f => f !== file); recent.unshift(file);
    for (const f of recent.slice(KEEP)){
      if (f === "past/" + then.id || f === "past/" + then.prev || f === "past/" + then.wanted) continue;
      for (const n of [0, 1]) if (gl.tex[f + n]){ gl.deleteTexture(gl.tex[f + n]); delete gl.tex[f + n]; }
      recent = recent.filter(x => x !== f);
    }
  }

  /* ---------- WebGL ---------- */
  const LIGHT = `
const float PI = 3.14159265;
uniform vec2 centre; uniform float radius;                      // canvas pixels
uniform vec4 cam;                                               // cos, sin of longitude; cos, sin of latitude
const vec3 SUN = vec3(.7801, -.4001, .4801);
const vec3 AIR = vec3(.42, .68, 1.);
float side(vec2 q, float r){ return .62 + .38 * dot(q / max(r, .001), normalize(vec2(-.55, .6))); }
vec3 dayside(vec3 t, vec3 c){ return t * mix(.52, 1.12, smoothstep(-.35, .80, dot(c, SUN))); }
vec3 glint(vec3 c){ return vec3(.75, .88, 1.) * pow(max(0., dot(c, normalize(SUN + vec3(1., 0., 0.)))), 60.) * .20; }
vec3 haze(vec3 s, vec3 c, float sd){ return mix(s, AIR * (.35 + .65 * sd), pow(1. - c.x, 3.2) * .62); }
vec3 toWorld(vec3 c){                                           // c: toward the viewer, right, up
  float x = c.x * cam.z - c.z * cam.w, z = c.x * cam.w + c.z * cam.z;
  return vec3(x * cam.x - c.y * cam.y, x * cam.y + c.y * cam.x, z);
}
vec3 toCam(vec3 w){
  float x = w.x * cam.x + w.y * cam.y, y = -w.x * cam.y + w.y * cam.x;
  return vec3(x * cam.z + w.z * cam.w, y, -x * cam.w + w.z * cam.z);
}
vec2 mapOf(vec3 w){ return vec2(atan(w.y, w.x) / (2. * PI) + .5, .5 - asin(clamp(w.z, -1., 1.)) / PI); }
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return noise(p) * .5 + noise(p * 2.03) * .25 + noise(p * 4.1) * .125 + noise(p * 8.3) * .0625; }
`;
  const FULL = "#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
  /* the whole disc: today's image, or, with sea = 1, the open ocean of another age */
  const DISC = `#version 300 es
precision highp float;
uniform sampler2D a, b; uniform float blend, shine, fade, sea;
out vec4 colour;` + LIGHT + `
void main(){
  vec2 q = (gl_FragCoord.xy - centre) / radius;
  float r2 = dot(q, q), px = 1. / radius, r = sqrt(r2), sd = side(q, r);
  float halo = exp(-(max(r, 1.) - 1.) * 26.) * .5 * sd;         // air beyond the edge
  vec3 c = vec3(sqrt(max(0., 1. - r2)), q), w = toWorld(c), t;
  if (sea > .5){
    float n = fbm(w * 5.) + .35 * fbm(w * 17.);
    t = mix(vec3(.030, .098, .205), vec3(.066, .205, .345), smoothstep(.30, .95, n));
  } else {
    vec2 uv = mapOf(w), dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= round(dx.x); dy.x -= round(dy.x);                   // no seam at 180 degrees
    t = mix(textureGrad(a, uv, dx, dy).rgb, textureGrad(b, uv, dx, dy).rgb, blend);
  }
  float water = smoothstep(.02, .16, t.b - t.r) * smoothstep(.75, .45, t.r) * shine;
  vec3 s = haze(dayside(t, c) + glint(c) * water, c, sd);
  float inside = smoothstep(1. + px, 1. - px, r);
  colour = vec4(mix(AIR * halo, s, inside), mix(halo, 1., inside)) * fade;
}`;
  /* the crust: cells of today's map, each carried by the turn of its piece */
  const MESH = `#version 300 es
in vec4 v; in float w;                                          // today's position and piece number; fullness
uniform sampler2D turns; uniform vec2 size;` + LIGHT.split("float hash")[0] + `
out vec3 p; out float full; flat out vec4 q; flat out float id; flat out float there;
void main(){
  q = texelFetch(turns, ivec2(int(v.w), 0), 0); there = length(q); q /= max(there, 1e-4); p = v.xyz; full = w; id = v.w;
  vec3 c = toCam(v.xyz + 2. * cross(q.xyz, cross(q.xyz, v.xyz) + q.w * v.xyz));
  gl_Position = there < .01 || c.x < -.15 ? vec4(2., 2., 2., 1.) : vec4((centre + c.yz * radius) / size * 2. - 1., 0., 1.);
}`;
  const CRUST = `#version 300 es
precision highp float;
in vec3 p; in float full; flat in vec4 q; flat in float id; flat in float there;           // there: 0 to 1, how far a piece has faded in
uniform sampler2D pieces, a, b, ra, rb;                         // piece numbers; colour and relief, before and after
uniform float blend, skirt, icy; uniform vec4 ice[8]; uniform float iceOn[8];
out vec4 colour;` + LIGHT + `
void main(){
  vec3 g = normalize(p), w = g + 2. * cross(q.xyz, cross(q.xyz, g) + q.w * g), c = toCam(w);
  vec2 d = c.yz; float r = length(d);
  if (c.x < 0.) discard;
  if (skirt > .5){                                              // shallower water around and between the pieces
    float k = smoothstep(.0, .85, full) * .75 * there;
    vec3 t = vec3(.095, .285, .425) * (.92 + .16 * fbm(w * 17.));
    colour = vec4(haze(dayside(t, c) + glint(c), c, side(d, r)), 1.) * k; return;
  }
  vec2 uv = mapOf(g), dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= round(dx.x); dy.x -= round(dy.x);
  vec2 n = vec2(textureSize(pieces, 0)); ivec2 cell = ivec2(clamp(floor(uv * n), vec2(0.), n - 1.));
  vec2 pc = texelFetch(pieces, cell, 0).rg * 255.;
  if (abs(pc.x + pc.y * 256. - id) > .5) discard;
  float edge = textureGrad(pieces, uv, dx, dy).b;
  vec3 t = mix(textureGrad(a, uv, dx, dy).rgb, textureGrad(b, uv, dx, dy).rgb, blend);
  vec3 e = mix(textureGrad(ra, uv, dx, dy).rgb, textureGrad(rb, uv, dx, dy).rgb, blend);   // slope east, slope north, wet
  float white = 0.;
  for (int i = 0; i < 8; i++) if (iceOn[i] > 0.){
    float out_ = acos(clamp(dot(w, ice[i].xyz), -1., 1.)) + (fbm(w * 9.) - .47) * .28 + (fbm(g * 34.) - .47) * .10;
    white = max(white, smoothstep(ice[i].w, ice[i].w - .035, out_) * iceOn[i]);
  }
  white *= icy * smoothstep(.75, .35, e.b);
  vec2 sl = (e.rg - .5) * 2.;
  vec3 ea = normalize(vec3(-g.y, g.x, 1e-5)), no = cross(g, ea), nn = normalize(g - (ea * sl.x + no * sl.y) * mix(1.5, .45, white));
  vec3 nw = toCam(nn + 2. * cross(q.xyz, cross(q.xyz, nn) + q.w * nn)), key = normalize(vec3(.62, -.55, .56));
  float shade = 1. + (dot(nw, key) - dot(c, key)) * 1.15;
  t = mix(t, vec3(.90, .945, .975) * (.93 + .1 * fbm(g * 60.)), white) * clamp(shade, .45, 1.45);
  vec3 s = haze(dayside(t, c) + glint(c) * e.b * (1. - white), c, side(d, r));
  colour = vec4(s, 1.) * there * smoothstep(.06, .62, edge) * smoothstep(1. + 1. / radius, 1. - 1. / radius, r);
}`;

  function program(vs, fs, names){
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]){
      const s = gl.createShader(type);
      gl.shaderSource(s, type === gl.VERTEX_SHADER ? src.replace("#version 300 es\n", "#version 300 es\nprecision highp float;\n") : src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()){ console.warn(gl.getShaderInfoLog(s)); return null; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    const u = {};
    for (const n of names) u[n] = gl.getUniformLocation(prog, n);
    return { prog, u };
  }
  let disc, crust, discVAO, meshVAO, meshCount = 0, turnTex, turnData;
  function initGL(){
    gl = canvas.getContext("webgl2", { alpha:true, premultipliedAlpha:true, antialias:false });
    if (!gl) return false;
    disc  = program(FULL, DISC, ["centre", "radius", "cam", "a", "b", "blend", "shine", "fade", "sea"]);
    crust = program(MESH, CRUST, ["size", "centre", "radius", "cam", "turns", "pieces", "a", "b", "ra", "rb", "blend", "skirt", "icy", "ice", "iceOn"]);
    if (!disc || !crust){ gl = null; return false; }
    gl.tex = {};
    const attr = (prog, name, n, stride, off) => {
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride, off);
    };
    discVAO = gl.createVertexArray(); gl.bindVertexArray(discVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    attr(disc.prog, "p", 2, 0, 0);

    /* each piece is the set of map cells it touches, with one more ring of cells for the skirt of shallow water */
    const C = MOTION.cell, gw = 360 / C, gh = 180 / C, verts = [];
    for (let i = 1; i < MOTION.pieces.length; i++){
      const mine = new Set(MOTION.cells.subarray(MOTION.starts[i - 1], MOTION.starts[i]));
      const all = new Set(mine);
      for (const k of mine){
        const r = Math.floor(k / gw), c = k % gw;
        for (let y = Math.max(0, r - 1); y <= Math.min(gh - 1, r + 1); y++) for (let x = c - 1; x <= c + 1; x++) all.add(y * gw + (x + gw) % gw);
      }
      const fullness = (r, c) => {                             // of the four cells that meet at this corner, how many are crust
        let n = 0;
        for (const y of [r - 1, r]) for (const x of [c - 1, c]) if (y >= 0 && y < gh && mine.has(y * gw + (x + gw) % gw)) n++;
        return n / 4;
      };
      for (const k of all){
        const r = Math.floor(k / gw), c = k % gw;
        const at = (y, x) => { const v = vec(x * C - 180, 90 - y * C); return [v[0], v[1], v[2], i, fullness(y, x % gw)]; };
        const A = at(r, c), B = at(r, c + 1), E = at(r + 1, c), F = at(r + 1, c + 1);
        verts.push(...A, ...E, ...B, ...B, ...E, ...F);
      }
    }
    meshCount = verts.length / 5;
    meshVAO = gl.createVertexArray(); gl.bindVertexArray(meshVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    attr(crust.prog, "v", 4, 20, 0); attr(crust.prog, "w", 1, 20, 16);
    turnTex = gl.createTexture(); turnData = new Float32Array(512 * 4);
    gl.bindTexture(gl.TEXTURE_2D, turnTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }
  function texture(file, n, ready){
    const id = file + n;
    if (gl.tex[id]) return gl.tex[id];
    let img = ready || images[file][n];
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (img.width > max && file !== "past/pieces"){
      const c = document.createElement("canvas");
      c.width = max; c.height = max / 2;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); img = c;
    }
    gl.activeTexture(gl.TEXTURE7);                          // a spare unit, so that a new texture does not displace one in use
    const t = gl.tex[id] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, file === "past/pieces" ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  function put(unit, uniform, tex){ gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(uniform, unit); }
  function place(u, cx, cy, rad){
    const L = viewLon * D, F = viewLat * D;
    gl.uniform2f(u.centre, cx, canvas.height - cy);
    gl.uniform1f(u.radius, rad);
    gl.uniform4f(u.cam, Math.cos(L), Math.sin(L), Math.cos(F), Math.sin(F));
  }
  function drawDisc(sea, fade, cx, cy, rad){
    gl.useProgram(disc.prog); gl.bindVertexArray(discVAO);
    place(disc.u, cx, cy, rad);
    if (!sea){
      put(1, disc.u.b, texture("today/" + now.id, 0)); put(0, disc.u.a, texture("today/" + (now.prev || now.id), 0));
      gl.uniform1f(disc.u.blend, now.mix);
    }
    gl.uniform1f(disc.u.shine, sea || now.id === "satellite" ? 1 : 0);
    gl.uniform1f(disc.u.fade, fade); gl.uniform1f(disc.u.sea, sea ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /* crust that has not formed yet is not drawn; a piece comes and goes over half a second */
  const there = [];
  function fadePieces(age, dt){
    let moving = false;
    for (let i = 1; i < MOTION.pieces.length; i++){
      const want = MOTION.pieces[i].first >= age ? 1 : 0;
      if (there[i] === undefined || reduced) there[i] = want;
      else if (there[i] !== want){ there[i] = want ? Math.min(1, there[i] + dt / 500) : Math.max(0, there[i] - dt / 500); moving = true; }
    }
    return moving;
  }
  function drawCrust(age, ice, cx, cy, rad){
    const u = crust.u, A = "past/" + (then.prev || then.id), B = "past/" + then.id;
    gl.useProgram(crust.prog); gl.bindVertexArray(meshVAO);
    place(u, cx, cy, rad);
    gl.uniform2f(u.size, canvas.width, canvas.height);
    turnData.fill(0);
    for (let i = 1; i < MOTION.pieces.length; i++){
      const p = MOTION.pieces[i];
      if (there[i] > 0) turnData.set(MOTION.turn(p.motion, Math.min(age, p.first)).map(x => x * there[i]), i * 4);
    }
    put(0, u.a, texture(A, 0)); put(1, u.b, texture(B, 0)); put(2, u.ra, texture(A, 1)); put(3, u.rb, texture(B, 1));
    put(4, u.pieces, texture("past/pieces", 0));
    put(5, u.turns, turnTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 512, 1, 0, gl.RGBA, gl.FLOAT, turnData);
    gl.uniform1f(u.blend, then.mix * then.mix * (3 - 2 * then.mix)); gl.uniform1f(u.icy, 1);
    const caps = new Float32Array(32), on = new Float32Array(8);
    ice.slice(0, 8).forEach((c, i) => { caps.set([c.v[0], c.v[1], c.v[2], c.r * D], i * 4); on[i] = c.on; });
    gl.uniform4fv(u.ice, caps); gl.uniform1fv(u.iceOn, on);
    for (const skirt of [1, 0]){ gl.uniform1f(u.skirt, skirt); gl.drawArrays(gl.TRIANGLES, 0, meshCount); }
  }

  /* ---------- without WebGL: today's image, pixel by pixel ---------- */
  const SOFT_W = 1440, SOFT_H = 720;
  function pixels(id){
    if (soft.px[id]) return soft.px[id];
    const c = document.createElement("canvas");
    c.width = SOFT_W; c.height = SOFT_H;
    const g = c.getContext("2d", { willReadFrequently:true });
    g.imageSmoothingQuality = "high";
    g.drawImage(images["today/" + id][0], 0, 0, SOFT_W, SOFT_H);
    return soft.px[id] = g.getImageData(0, 0, SOFT_W, SOFT_H).data;
  }
  function drawSoft(cx, cy, rad){
    const src = pixels(now.id), W = canvas.width, H = canvas.height;
    const out = soft.g.createImageData(W, H), o = out.data;
    const L = viewLon * D, F = viewLat * D, cL = Math.cos(L), sL = Math.sin(L), cF = Math.cos(F), sF = Math.sin(F);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4){
      const r = (x + .5 - cx) / rad, u = (cy - y - .5) / rad, d = 1 - r*r - u*u;
      if (d <= 0) continue;
      const f = Math.sqrt(d), x1 = f*cF - u*sF, z = f*sF + u*cF;
      const lon = Math.atan2(x1*sL + r*cL, x1*cL - r*sL), lat = Math.asin(z < -1 ? -1 : z > 1 ? 1 : z);
      const k = (Math.min(SOFT_H - 1, (.5 - lat / Math.PI) * SOFT_H | 0) * SOFT_W + ((lon / (2*Math.PI) + .5) * SOFT_W | 0) % SOFT_W) * 4;
      const day = Math.max(0, Math.min(1, (f*.78 - r*.40 + u*.48 + .25) / 1.1)), s = .52 + .60 * day * day * (3 - 2 * day);
      const e = 1 - f, h = e * e * e * .55;
      o[i] = src[k]*s*(1-h) + 80*h; o[i+1] = src[k+1]*s*(1-h) + 130*h; o[i+2] = src[k+2]*s*(1-h) + 200*h; o[i+3] = 255;
    }
    soft.g.putImageData(out, 0, 0);
  }

  /* ---------- the canvas ---------- */
  function start(){
    if (canvas) return true;
    if (!can) return false;
    const make = () => {
      canvas = document.createElement("canvas");
      canvas.id = "earth"; canvas.setAttribute("aria-hidden", "true");
      host.insertBefore(canvas, host.firstChild);
    };
    make();
    if (!initGL()){
      canvas.remove(); make();               // a canvas keeps the first kind of context it was asked for
      soft = { g:canvas.getContext("2d"), px:{} };
      if (!soft.g){ canvas.remove(); canvas = null; return false; }
    } else {
      canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; recent = []; });
      canvas.addEventListener("webglcontextrestored", () => { initGL(); dirty = true; });
    }
    measure();
    return true;
  }
  function measure(){
    if (!canvas) return;
    const s = svg.getBoundingClientRect(), h = host.getBoundingClientRect();
    const ratio = soft ? Math.min(1, 420 / Math.max(1, Math.min(s.width, s.height))) : Math.min(2, window.devicePixelRatio || 1);
    box = { w:s.width, h:s.height, ratio };
    canvas.style.left = (s.left - h.left - host.clientLeft) + "px"; canvas.style.top = (s.top - h.top - host.clientTop) + "px";
    canvas.style.width = s.width + "px"; canvas.style.height = s.height + "px";
    canvas.width = Math.max(1, Math.round(s.width * ratio)); canvas.height = Math.max(1, Math.round(s.height * ratio));
    dirty = true;
  }
  function swap(coat, id, ms){
    if (coat.wanted !== id || coat.id === id) return;
    if (coat.mix < 1 && !reduced){ coat.next = [id, ms]; return; }        // let the change under way finish first
    coat.prev = coat.id; coat.id = id; coat.ms = ms; coat.mix = coat.prev && !reduced && !soft ? 0 : 1; dirty = true;
  }

  let last = "";
  return {
    /* put a map on today's globe; `done(false)` if it cannot be shown */
    show(id, done){
      if (!start()) return void (done && done(false));
      now.wanted = id;
      prepare("today/" + id, img => { if (img) swap(now, id, 450); if (done) done(!!img); });
    },
    /* paint the moving crust as it looked in a period, over `ms`; `ready` is called once the painting can be shown, or cannot */
    wear(id, ms, ready){
      if (!start() || soft) return void (ready && ready());
      then.wanted = id;
      prepare("past/pieces", ok => ok ? prepare("past/" + id, img => { if (img) swap(then, id, ms || 900); if (ready) ready(); }) : ready && ready());
    },
    /* get a painting ready that may be wanted soon */
    expect(id){ if (canvas && gl) prepare("past/pieces", ok => ok && prepare("past/" + id, () => {})); },
    resize: measure,
    /* Draws one frame. `here` is how much of it is today's image, `age` where the crust is, `ice` the ice sheets.
       Returns whether today's image and the painted crust are on screen, each from 0 to 1.                     */
    draw(here, dt, age, ice){
      const none = { now:0, then:0 };
      if (!canvas || (!gl && !soft)) return none;
      const past = here < 1 && gl && then.id ? 1 : 0, day = here > 0 && now.id ? here : 0;
      if (here < 0 || (!past && !day)){ canvas.style.opacity = 0; return none; }
      alpha = reduced ? 1 : Math.min(1, alpha + dt / 500);     // fades in once, when the first image arrives
      for (const coat of [now, then]) if (coat.mix < 1){
        coat.mix = Math.min(1, coat.mix + dt / coat.ms); dirty = true;
        if (coat.mix === 1 && coat.next){ const n = coat.next; coat.next = null; swap(coat, ...n); }
      }
      if (past && fadePieces(age, dt)) dirty = true;
      canvas.style.opacity = soft ? alpha * day : alpha;
      const key = [viewLon.toFixed(3), viewLat.toFixed(3), R.toFixed(2), day.toFixed(3), past && age.toFixed(3), past && ice.map(c => c.on.toFixed(2))].join();
      if (key !== last || dirty){
        last = key; dirty = false;
        const k = Math.min(box.w, box.h) / (CX * 2) * box.ratio;   // the SVG is centred in its box
        const at = [canvas.width / 2, canvas.height / 2, R * k];
        if (soft) drawSoft(...at);
        else {
          gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          if (past){ drawDisc(1, 1, ...at); drawCrust(age, ice, ...at); }
          if (day) drawDisc(0, past ? day : 1, ...at);
        }
      }
      return { now:alpha * day, then:alpha * past };
    }
  };
})();
