/* ===================== the real Earth =====================
   Draws today's globe from an image of the whole planet, on a canvas that sits
   under the SVG. The SVG keeps everything else: markers, labels, grid.

   WebGL 2 is used where there is one. Without it the same sums are done on the
   processor at a lower resolution. With neither, app.js shows today's land as
   plain shapes from COAST.

   The images are data URIs inside small script files, because a page opened
   from a folder may not read the pixels of an image file beside it. A file is
   fetched the first time its view is wanted.                                  */

const TODAY_TEXTURES = {};

const EARTH = (function(){
  const host = document.querySelector(".globe-frame");
  const can = typeof HTMLCanvasElement !== "undefined" && typeof CanvasRenderingContext2D !== "undefined";
  const images = {}, waiting = {};         // view id -> loaded Image; view id -> callbacks
  let canvas = null, gl = null, soft = null, view = null, prev = null, mixT = 1, alpha = 0, box = null, dirty = true;

  /* ---------- loading ---------- */
  function load(id, done){
    if (images[id]) return done(images[id]);
    if (waiting[id]) return void waiting[id].push(done);
    waiting[id] = [done];
    const finish = img => { const w = waiting[id]; delete waiting[id]; w.forEach(f => f(img)); };
    const s = document.createElement("script");
    s.src = "img/today/" + id + ".js";
    s.onerror = () => { s.remove(); finish(null); };
    s.onload = () => {
      const img = new Image();
      img.onload = () => { images[id] = img; delete TODAY_TEXTURES[id]; finish(img); };
      img.onerror = () => finish(null);
      img.src = TODAY_TEXTURES[id];
    };
    document.head.appendChild(s);
  }

  /* ---------- WebGL ---------- */
  const VERT = "#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
  const FRAG = `#version 300 es
precision highp float;
uniform vec2 size; uniform vec2 centre; uniform float radius;   // canvas pixels
uniform vec4 cam;                                               // cos, sin of longitude; cos, sin of latitude
uniform sampler2D a, b; uniform float blend; uniform float glint;
out vec4 colour;
const float PI = 3.14159265;
void main(){
  vec2 q = vec2(gl_FragCoord.x - centre.x, gl_FragCoord.y - centre.y) / radius;
  float r2 = dot(q, q), px = 1. / radius;
  float r = sqrt(r2);
  vec2 lit = normalize(vec2(-.55, .6));
  float side = .62 + .38 * dot(q / max(r, .001), lit);
  float halo = exp(-(max(r, 1.) - 1.) * 26.) * .5 * side;       // air beyond the edge
  vec3 air = vec3(.42, .68, 1.);
  float x = sqrt(max(0., 1. - r2));
  vec3 c = vec3(x, q.x, q.y);                                   // toward the viewer, right, up
  float x1 = c.x * cam.z - c.z * cam.w, z = c.x * cam.w + c.z * cam.z;
  vec3 w = vec3(x1 * cam.x - c.y * cam.y, x1 * cam.y + c.y * cam.x, z);
  vec2 uv = vec2(atan(w.y, w.x) / (2. * PI) + .5, .5 - asin(clamp(w.z, -1., 1.)) / PI);
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= round(dx.x); dy.x -= round(dy.x);                     // no seam at 180 degrees
  vec3 t = mix(textureGrad(a, uv, dx, dy).rgb, textureGrad(b, uv, dx, dy).rgb, blend);
  vec3 sun = normalize(vec3(.78, -.40, .48));
  float day = dot(c, sun);
  vec3 s = t * mix(.52, 1.12, smoothstep(-.35, .80, day));
  float water = smoothstep(.02, .16, t.b - t.r) * smoothstep(.75, .45, t.r) * glint;
  vec3 h = normalize(sun + vec3(1., 0., 0.));
  s += vec3(.75, .88, 1.) * water * pow(max(0., dot(c, h)), 60.) * .20;
  s = mix(s, air * (.35 + .65 * side), pow(1. - x, 3.2) * .62); // haze toward the edge
  float inside = smoothstep(1. + px, 1. - px, r);
  colour = vec4(mix(air * halo, s, inside), mix(halo, 1., inside));
}`;
  function initGL(){
    gl = canvas.getContext("webgl2", { alpha:true, premultipliedAlpha:true, antialias:false });
    if (!gl) return false;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]){
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)){ console.warn(gl.getShaderInfoLog(s)); gl = null; return false; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.u = {}; gl.tex = {};
    for (const n of ["size", "centre", "radius", "cam", "a", "b", "blend", "glint"]) gl.u[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(gl.u.a, 0); gl.uniform1i(gl.u.b, 1);
    return true;
  }
  function texture(id){
    if (gl.tex[id]) return gl.tex[id];
    let img = images[id];
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (img.width > max){
      const c = document.createElement("canvas");
      c.width = max; c.height = max / 2;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); img = c;
    }
    const t = gl.tex[id] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  function drawGL(cx, cy, rad){
    const L = viewLon * D, F = viewLat * D;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texture(view));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture(prev || view));
    gl.uniform2f(gl.u.size, canvas.width, canvas.height);
    gl.uniform2f(gl.u.centre, cx, canvas.height - cy);
    gl.uniform1f(gl.u.radius, rad);
    gl.uniform4f(gl.u.cam, Math.cos(L), Math.sin(L), Math.cos(F), Math.sin(F));
    gl.uniform1f(gl.u.blend, mixT);
    gl.uniform1f(gl.u.glint, view === "satellite" ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- without WebGL: the same projection, pixel by pixel ---------- */
  const SOFT_W = 1440, SOFT_H = 720;
  function pixels(id){
    if (soft.px[id]) return soft.px[id];
    const c = document.createElement("canvas");
    c.width = SOFT_W; c.height = SOFT_H;
    const g = c.getContext("2d", { willReadFrequently:true });
    g.imageSmoothingQuality = "high";
    g.drawImage(images[id], 0, 0, SOFT_W, SOFT_H);
    return soft.px[id] = g.getImageData(0, 0, SOFT_W, SOFT_H).data;
  }
  function drawSoft(cx, cy, rad){
    const src = pixels(view), W = canvas.width, H = canvas.height;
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
      canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); gl = null; });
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

  let last = "";
  return {
    /* ask for a view; `done(false)` if it cannot be shown */
    show(id, done){
      if (!start()) return void (done && done(false));
      this.wanted = id;
      load(id, img => {
        if (img && this.wanted === id && view !== id){
          prev = view; view = id; mixT = prev && !reduced && !soft ? 0 : 1; dirty = true;
        }
        if (done) done(!!img);
      });
    },
    wanted: null,
    resize: measure,
    /* draws one frame and returns how opaque the planet is, from 0 to 1 */
    draw(presence, dt){
      if (!canvas || !view || (!gl && !soft)) return 0;
      alpha = reduced ? 1 : Math.min(1, alpha + dt / 500);     // fades in once, when the first image arrives
      if (mixT < 1){ mixT = Math.min(1, mixT + dt / 450); dirty = true; }
      const a = alpha * presence;
      canvas.style.opacity = a > 0 ? 1 : 0;
      if (a <= 0) return 0;
      const key = viewLon.toFixed(3) + viewLat.toFixed(3) + R.toFixed(2);
      if (key !== last || dirty){
        last = key; dirty = false;
        const k = Math.min(box.w, box.h) / (CX * 2) * box.ratio;   // the SVG is centred in its box
        (gl ? drawGL : drawSoft)(canvas.width / 2, canvas.height / 2, R * k);
      }
      return a;
    }
  };
})();
