/* ===================== where the crust has been =====================
   Reads PLATE_MODEL (js/plates.js) and answers one question: at a given age,
   where was a piece of ground that is at this longitude and latitude today?

   Ages are in millions of years ago, and negative ages are the future. The model
   stores a turn of the sphere for each motion every ten million years; between
   two of them the turn is blended, so the plates move without a jump.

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

  /* the turn of one motion at one age, as a unit quaternion */
  let cacheAge = null, cache = {};
  function turn(motion, age){
    if (age !== cacheAge){ cacheAge = age; cache = {}; }
    if (cache[motion]) return cache[motion];
    let i = 0; while (i < A - 2 && ages[i + 1] < age) i++;
    const t = Math.max(0, Math.min(1, (age - ages[i]) / (ages[i + 1] - ages[i])));
    const a = (motion * A + i) * 4, b = a + 4, q = [0, 0, 0, 0];
    let dot = 0; for (let k = 0; k < 4; k++) dot += turns[a + k] * turns[b + k];
    const s = dot < 0 ? -1 : 1;
    for (let k = 0; k < 4; k++) q[k] = turns[a + k] * (1 - t) + turns[b + k] * t * s;
    const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
    return cache[motion] = [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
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
  return { where, turn, spin, pieces, pieceAt, motionOf, cells, starts:M.starts, cell:M.cell, oldest:ages[A - 1], furthest:ages[0],
           outlines:M.outlines.map(o => ({ piece:o[0], pts:o.slice(1).reduce((a, v, i, all) => { if (i % 2) a.push(vec(all[i - 1], v)); return a; }, []) })) };
})();
function lonLat(v){ return [Math.atan2(v[1], v[0]) / D, Math.asin(Math.max(-1, Math.min(1, v[2]))) / D]; }
