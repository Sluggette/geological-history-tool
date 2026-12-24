/* ===================== where the crust has been =====================
   Reads PLATE_MODEL (js/plates.js) and answers one question: at a given age,
   where was a piece of ground that is at this longitude and latitude today?

   Ages are in millions of years ago, and negative ages are the future. The model
   stores a turn of the sphere for each motion every ten million years. Joined by
   straight lines, those would make every plate change speed with a jolt at each step,
   so `turn` averages the lines over a few million years on both sides. The average
   narrows to nothing at the ages given to `holdAt`, so the globe of each period
   stands exactly where the model puts it. Averaging treats all plates alike, so
   pieces that move as one stay locked together.

   A place may carry `on`, a plate number of the 2021 model, where the nearest
   piece of today's map would be the wrong ground to ride on.                   */

const MOTION = (function(){
  const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const M = PLATE_MODEL, ages = M.ages, A = ages.length;
  const turns = new Int16Array(bytes(M.turns)), look = new Uint16Array(bytes(M.look));
  const cells = new Uint16Array(bytes(M.cells));
  const under = new Uint16Array(720 * 360);             // piece beneath each half degree of today's map
  for (let i = 0, k = 0; i < look.length; i += 2){ under.fill(look[i], k, k + look[i + 1]); k += look[i + 1]; }
  const pieces = [null];
  for (let i = 0; i < M.piece.length; i += 2) pieces.push({ motion:M.piece[i], first:M.piece[i + 1] });

  /* A few motions belong to crust that forms late, and the model gives them a leap just before it does.
     The average must not reach across one.                                                          */
  const oldestOf = [];
  for (const p of pieces) if (p) oldestOf[p.motion] = Math.max(oldestOf[p.motion] || 0, p.first);
  const limit = oldestOf.map((first, m) => {
    const i = ages.indexOf(first); if (i < 0 || i >= A - 1) return Infinity;
    let dot = 0; for (let k = 0; k < 4; k++) dot += turns[(m * A + i) * 4 + k] * turns[(m * A + i + 1) * 4 + k];
    return 2 * Math.acos(Math.min(1, Math.abs(dot) / 32767 / 32767)) > 24 * D ? first : Infinity;
  });

  const REACH = 10, WEIGHTS = [1, 2, 3, 4, 3, 2, 1];        // million years to each side, at most
  let held = [];
  function reach(age){
    let d = Infinity; for (const h of held) d = Math.min(d, Math.abs(age - h));
    return held.length ? REACH * (1 - Math.exp(-d / 12)) : 0;
  }

  /* the turn of one motion at one age, as a unit quaternion */
  let cacheAge = null, cache = {}, spread = 0;
  function turn(motion, age){
    if (age !== cacheAge){ cacheAge = age; cache = {}; spread = reach(age); }
    if (cache[motion]) return cache[motion];
    if (spread < .01) return cache[motion] = between(motion, age);
    const mid = between(motion, age), sum = [0, 0, 0, 0], top = age <= limit[motion] ? limit[motion] : Infinity;
    for (let j = 0; j < 7; j++){
      const q = j === 3 ? mid : between(motion, Math.min(top, age + spread * (j - 3) / 3));
      const s = q[0] * mid[0] + q[1] * mid[1] + q[2] * mid[2] + q[3] * mid[3] < 0 ? -WEIGHTS[j] : WEIGHTS[j];
      for (let k = 0; k < 4; k++) sum[k] += q[k] * s;
    }
    const n = Math.hypot(sum[0], sum[1], sum[2], sum[3]);
    return cache[motion] = [sum[0] / n, sum[1] / n, sum[2] / n, sum[3] / n];
  }
  /* straight between the two stored turns on either side */
  function between(motion, age){
    let i = 0; while (i < A - 2 && ages[i + 1] < age) i++;
    const t = Math.max(0, Math.min(1, (age - ages[i]) / (ages[i + 1] - ages[i])));
    const a = (motion * A + i) * 4, b = a + 4, q = [0, 0, 0, 0];
    let dot = 0; for (let k = 0; k < 4; k++) dot += turns[a + k] * turns[b + k];
    const s = dot < 0 ? -1 : 1;
    for (let k = 0; k < 4; k++) q[k] = turns[a + k] * (1 - t) + turns[b + k] * t * s;
    const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
  }
  function spin(q, v){
    const x = 2 * (q[1] * v[2] - q[2] * v[1]), y = 2 * (q[2] * v[0] - q[0] * v[2]), z = 2 * (q[0] * v[1] - q[1] * v[0]);
    return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x];
  }
  function pieceAt(lon, lat){
    const c = Math.floor((lon + 540) % 360 * 2) % 720, r = Math.max(0, Math.min(359, Math.floor((90 - lat) * 2)));
    return under[r * 720 + c];
  }
  function motionOf(place){
    if (place.motion === undefined)
      Object.defineProperty(place, "motion", { value: place.on ? M.ids.indexOf(place.on) : pieces[pieceAt(place.lon, place.lat)].motion });
    return place.motion;
  }
  /* unit vector of a place at an age; `at` pins a label to the globe and not to the ground */
  function where(place, age){
    if (place.at) return vec(place.at[0], place.at[1]);
    return spin(turn(motionOf(place), age), vec(place.lon, place.lat));
  }
  function holdAt(list){ held = list; cacheAge = null; }

  /* How far the ground has travelled by each age, in degrees, averaged over the large continents. A trip through
     time paced by this moves the ground evenly, where one paced by the calendar rushes through the busy stretches. */
  const WATCH = [[-98, 45], [-58, -12], [20, 5], [22, 52], [100, 64], [78, 20], [134, -25], [60, -80], [110, 28]].map(p => ({ lon:p[0], lat:p[1] }));
  let road = null;
  function travelled(age){
    const lo = ages[0], hi = ages[A - 1];
    if (!road){
      road = [0];
      let was = WATCH.map(p => where(p, lo));
      for (let a = lo + 1; a <= hi; a++){
        const is = WATCH.map(p => where(p, a));
        let d = 0; is.forEach((v, i) => { d += Math.hypot(v[0] - was[i][0], v[1] - was[i][1], v[2] - was[i][2]); });
        road.push(road[road.length - 1] + d / WATCH.length / D + .08);     // a little for time itself, so that no stretch is skipped
        was = is;
      }
    }
    const x = Math.max(0, Math.min(road.length - 1, age - lo)), i = Math.min(road.length - 2, Math.floor(x));
    return road[i] + (road[i + 1] - road[i]) * (x - i);
  }
  function ageAfter(dist){
    let a = 0, b = road.length - 1;
    while (b - a > 1){ const m = (a + b) >> 1; if (road[m] <= dist) a = m; else b = m; }
    return ages[0] + a + Math.max(0, Math.min(1, (dist - road[a]) / (road[b] - road[a])));
  }
  return { holdAt, travelled, ageAfter, where, turn, spin, pieces, pieceAt, motionOf, cells, starts:M.starts, cell:M.cell, oldest:ages[A - 1], furthest:ages[0],
           outlines:M.outlines.map(o => ({ piece:o[0], pts:o.slice(1).reduce((a, v, i, all) => { if (i % 2) a.push(vec(all[i - 1], v)); return a; }, []) })) };
})();
function lonLat(v){ return [Math.atan2(v[1], v[0]) / D, Math.asin(Math.max(-1, Math.min(1, v[2]))) / D]; }
