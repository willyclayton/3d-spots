// The landmarks the footprints alone cannot draw, each on the clock:
//   - Grant Field: the pitch and the stands as they were added round it,
//     from the students' first stand of 1913 to the north upper deck of 2003;
//   - Tech Tower's TECH signs (1922), lit at dusk;
//   - the Coliseum's dome, 1956, kept when it became McCamish Pavilion;
//   - the Kessler Campanile and its fountain, 1996;
//   - the Holland plant's chimney.
import * as THREE from 'three';
import { BUILD } from './buildings.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';
import { STADIUM, BALLPARKS } from './data/history.js';
import { obb } from './buildings.js';

const centroidOf = (r) => r.reduce((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0]);

// game day: the stands full (1 = full), drawn in the seats' own shader (no geometry)
export const CROWD = { uCrowd: { value: 0 } };
const seatsMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCrowd = CROWD.uCrowd; sh.uniforms.uGT = BUILD.uGT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aRow; attribute float aAlong; varying vec2 vRow; varying vec3 vSW; varying float vAlong;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRow = aRow; vAlong = aAlong;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCrowd, uGT; varying vec2 vRow; varying vec3 vSW; varying float vAlong;\nfloat hCrowd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c;
          if (vRow.y > 0.5) {
            // treads in rows: aluminium bench seating, the riser edge in shadow
            float r = fract(vRow.x);
            float fwr = max(fwidth(vRow.x), 1e-4);
            c = mix(vec3(0.6, 0.61, 0.62), vec3(0.4, 0.4, 0.39), smoothstep(0.7 - fwr, 0.7 + fwr, r));
            c *= 1.0 - (1.0 - smoothstep(0.02, 0.2, fwr)) * step(0.9, r) * 0.3;
            // rows finer than a pixel blend to their average instead of shimmering
            c = mix(c, vec3(0.54, 0.55, 0.555), smoothstep(0.25, 0.6, fwr));
          } else if (vRow.y > 0.15) {
            // the risers between the rows: the bench's front edge in the light, its shadow below
            float fwy = max(fwidth(vRow.x), 1e-4);
            float edge = smoothstep(0.55 - fwy, 0.55 + fwy, vRow.x);
            c = mix(vec3(0.2, 0.2, 0.21), vec3(0.74, 0.75, 0.76), edge);
            c = mix(c, vec3(0.5, 0.5, 0.5), smoothstep(0.3, 0.8, fwy));
          } else {
            // the stand's back and ends: concrete frame of piers, floor bands and openings
            float along = vSW.x + vSW.z;
            float pier = step(0.86, fract(along / 6.0));
            float band = step(0.88, fract(vSW.y / 3.4));
            float open = step(0.25, fract(along / 6.0)) * step(fract(along / 6.0), 0.75) * step(0.35, fract(vSW.y / 3.4)) * step(fract(vSW.y / 3.4), 0.8);
            float far = smoothstep(0.15, 0.5, fwidth(along / 6.0));
            c = vec3(0.52, 0.51, 0.49) * (1.0 + 0.12 * max(pier, band));
            c = mix(c, vec3(0.16, 0.16, 0.17), open * (1.0 - far) * 0.8);
            c = mix(c, vec3(0.42, 0.41, 0.4), far * 0.5);
          }
          // the aisles: stepped concrete every 14 m along the stand
          if (vRow.y > 0.15) {
            float al = fract(vAlong / 14.0 + 0.5);
            float fa = fwidth(vAlong / 14.0);
            c = mix(c, vec3(0.5, 0.49, 0.47), smoothstep(0.955 - fa, 0.955 + fa, al) * (1.0 - smoothstep(0.02, 0.06, fa)));
          }
          // game day: a spectator on most seats (a seat every 0.5 m along a row): shirts in the
          // school's gold and white and navy, a head at the back of the tread, the aisles clear
          if (uCrowd > 0.0 && vRow.y > 0.15) {
            float al = fract(vAlong / 14.0 + 0.5);
            vec2 cell = vec2(floor(vRow.x), floor(vAlong / 0.5));
            float h = hCrowd(cell), h2 = hCrowd(cell + 17.0);
            float near = 1.0 - smoothstep(0.08, 0.3, fwidth(vAlong / 0.5));
            if (al < 0.93 && h < uCrowd * 0.92) {
              vec3 shirt = h2 < 0.5 ? vec3(0.70, 0.64, 0.41) : h2 < 0.8 ? vec3(0.93, 0.93, 0.9) : h2 < 0.95 ? vec3(0.1, 0.16, 0.3) : vec3(0.3, 0.3, 0.32);
              float r = fract(vRow.x), s = fract(vAlong / 0.5);
              float head = step(0.62, r) * step(r, 0.92) * step(0.3, s) * step(s, 0.7);
              float gap = step(s, 0.08) + step(0.92, s);
              vec3 p = mix(shirt, vec3(0.35, 0.26, 0.2), head * near);
              c = mix(p, c, gap * near * 0.7);
            }
          }
          // the GT switch: Georgia Tech's stands, their frame in old gold
          if (uGT > 0.0 && vRow.y <= 0.15) c = mix(c, vec3(0.86, 0.74, 0.36), 0.8 * uGT);
          diffuseColor.rgb *= pow(c, vec3(2.2)) * 1.6;
        }`);
  };
  m.customProgramCacheKey = () => 'gt-seats7';
  return m;
};

// a raked stand along a straight edge: profile in (out, up) extruded along
// (mitre: the ends run out at 45 degrees, so that a side and an end stand meet in a corner)
function stand(len, rows, { tread = 0.86, riser = 0.42, y0 = 0, out0 = 0, back = 2.0, mitre = 0 } = {}) {
  const pos = [], row = [], idx = [], along = [];
  const P = [];
  // profile points from the front, stepped
  let o = out0, y = y0;
  P.push([o, y0 - 2, 0]);
  P.push([o, y + 1.1, 0]);
  for (let i = 0; i < rows; i++) { P.push([o, y + 1.1 + riser, 0]); y += riser; P.push([o + tread, y + 1.1, i + 1]); o += tread; }
  P.push([o + back, y + 1.1, -1]);
  P.push([o + back, y0 - 2, -1]);
  // extrude: top surface (steps) and the back wall
  const L = (oo) => len / 2 + mitre * Math.max(0, oo - out0);
  for (let i = 0; i < P.length - 1; i++) {
    const [o1, y1, r1] = P[i], [o2, y2, r2] = P[i + 1];
    const base = pos.length / 3;
    const isTread = Math.abs(y1 - y2) < 1e-3 && r2 > 0;
    const isRiser = !isTread && Math.abs(o1 - o2) < 1e-3 && i > 0 && i < P.length - 2;
    for (const [oo, yy] of [[o1, y1], [o2, y2]]) for (const sg of [-1, 1]) { pos.push(sg * L(oo), yy, oo); along.push(sg * L(oo)); row.push(isTread ? (r2 - 1) + (oo - o1) / tread : isRiser ? (yy - Math.min(y1, y2)) / Math.abs(y2 - y1) : 0, isTread ? 1 : isRiser ? 0.3 : 0); }
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  // the two ends (planar, slanted when mitred)
  const tris = THREE.ShapeUtils.triangulateShape(P.map(([oo, yy]) => new THREE.Vector2(oo, yy)), []);
  for (const sg of [-1, 1]) {
    const base = pos.length / 3;
    for (const [oo, yy] of P) { pos.push(sg * L(oo), yy, oo); along.push(sg * L(oo)); row.push(0, 0); }
    for (const [a, b, c] of tris) idx.push(base + a, base + (sg < 0 ? b : c), base + (sg < 0 ? c : b));
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRow', new THREE.Float32BufferAttribute(row, 2));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1));
  g.setIndex(idx);
  g = g.toNonIndexed();
  g.computeVertexNormals();
  return { geo: g, top: y + 1.1, depth: o + back - out0 };
}

export function buildLandmarks({ terrain, osm, records, ground, lidar = null }) {
  const group = new THREE.Group(); group.name = 'landmarks';
  const timed = [];
  let signsMat = null;
  const add = (obj, from, to = 99999, grow = 0.85) => { obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); if (!obj.parent) group.add(obj); timed.push({ obj, from, to, grow, sy: obj.scale.y }); return obj; };
  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a59c, roughness: 0.9 });

  // ------------------------------------------------------------ Grant Field
  const F = ground.field;
  if (F) {
    const gy = terrain.heightAt(F.cx, F.cz) - 0.3;
    const yaw = Math.atan2(-F.ez, F.ex);            // the field's long axis
    const frame = new THREE.Group(); frame.position.set(F.cx, gy, F.cz); frame.rotation.y = yaw;
    group.add(frame);
    const seats = seatsMaterial();
    // the field's paint, sharp at any distance: lines and numbers from 1913 (with the mower's
    // stripes), and from the rebuilding of 2003 GT at midfield and GEORGIA TECH in the end zones
    // (gold edged in navy)
    const fieldPaint = (draw, from, to, order) => {
      const W = 2048, H = Math.round(2048 * 48.8 / 109.7);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const c = cv.getContext('2d');
      draw(c, W, H, W / 109.7);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const paint = new THREE.Mesh(new THREE.PlaneGeometry(109.7, 48.8).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 - order, polygonOffsetUnits: -4 - order }));
      paint.position.y = 0.37 + order * 0.01; paint.renderOrder = 2 + order; paint.receiveShadow = true;
      frame.add(paint);
      add(paint, from, to, 0.3);
      paint.castShadow = false;
    };
    fieldPaint((c, W, H, m) => {
      const X = (u) => W / 2 + u * m, Y = (v) => H / 2 + v * m, yd = 0.9144;
      // the mower's stripes, five yards wide
      for (let k = -10; k < 12; k++) { c.fillStyle = k % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,30,0,0.06)'; c.fillRect(X((k * 5 - 0) * yd), 0, 5 * yd * m, H); }
      c.fillStyle = 'rgba(250,250,245,0.95)';
      const lw = 0.13 * m;
      const line = (u0, v0, u1, v1, w = lw) => { if (u0 === u1) c.fillRect(X(u0) - w / 2, Y(v0), w, Y(v1) - Y(v0)); else c.fillRect(X(u0), Y(v0) - w / 2, X(u1) - X(u0), w); };
      const hw = 24.38, hl = 54.86;
      line(-hl, -hw, hl, -hw, 0.2 * m); line(-hl, hw, hl, hw, 0.2 * m);           // sidelines
      line(-hl, -hw, -hl, hw, 0.2 * m); line(hl, -hw, hl, hw, 0.2 * m);           // end lines
      for (let k = -10; k <= 10; k++) line(k * 5 * yd, -hw, k * 5 * yd, hw);         // goal and yard lines
      // hash marks every yard: by the sidelines and 60 ft in from them
      for (let k = -49; k <= 49; k++) {
        if (k % 5 === 0) continue;
        const u = k * yd;
        for (const v of [-hw + 0.3, hw - 0.9 - 0.3, -hw + 18.29 - 0.3, hw - 18.29 - 0.3]) line(u, v, u, v + 0.6);
      }
      // the numbers, every ten yards, upright to each sideline
      c.font = `bold ${Math.round(1.83 * m)}px Georgia, "Times New Roman", serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let k = 1; k <= 9; k++) {
        const n = String(k <= 5 ? k * 10 : (10 - k) * 10), u = (k * 10 - 50) * yd;
        for (const [v, rot] of [[-hw + 8.2, Math.PI], [hw - 8.2, 0]]) { c.save(); c.translate(X(u), Y(v)); c.rotate(rot); c.fillText(n, 0, 0); c.restore(); }
      }
    }, 1913, 99999, 0);
    fieldPaint((c, W, H) => {
      const gold = '#c4a85a', navy = '#0b2a4a';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.font = `bold ${Math.round(H * 0.36)}px Georgia, "Times New Roman", serif`;
      c.lineWidth = H * 0.035; c.strokeStyle = navy; c.strokeText('GT', W / 2, H / 2);
      c.fillStyle = gold; c.fillText('GT', W / 2, H / 2);
      const ez = W * (9.14 / 109.7);
      for (const [x, rot] of [[ez / 2, -Math.PI / 2], [W - ez / 2, Math.PI / 2]]) {
        c.save(); c.translate(x, H / 2); c.rotate(rot);
        c.font = `bold ${Math.round(ez * 0.5)}px Georgia, "Times New Roman", serif`;
        c.lineWidth = ez * 0.06; c.strokeStyle = navy; c.strokeText('GEORGIA TECH', 0, 0);
        c.fillStyle = gold; c.fillText('GEORGIA TECH', 0, 0);
        c.restore();
      }
    }, 2003, 99999, 1);
    const halfL = 60, halfW = 24.4 + 5.5;          // touchline to the front row
    // the four sides: holder angle, outward direction in the world, end or side
    const cand = [
      { a: 0, d: [F.ex, F.ez], end: true }, { a: Math.PI, d: [-F.ex, -F.ez], end: true },
      { a: -Math.PI / 2, d: [-F.ez, F.ex], end: false }, { a: Math.PI / 2, d: [F.ez, -F.ex], end: false },
    ];
    const ends = cand.filter((c) => c.end).sort((p, q) => p.d[1] - q.d[1]);     // north first
    const sides = cand.filter((c) => !c.end).sort((p, q) => p.d[0] - q.d[0]);   // west first
    const spec = {
      N: { ...ends[0], len: 64, out: halfL + 8 }, S: { ...ends[1], len: 64, out: halfL + 8 },
      W: { ...sides[0], len: 118, out: halfW }, E: { ...sides[1], len: 118, out: halfW },
    };
    const lower = {};
    // the stands before 2003 from their recorded rows; from the rebuilding of 2003, as the 2018
    // lidar survey measured them (each side's front, depth and height: see STADIUM)
    for (const s of STADIUM.stands) {
      if (s.y >= (s.g ?? 99999)) continue;
      const upper = s.side.length > 1, side = s.side[0];
      const sp = spec[side];
      const lw = lower[s.lower || side];
      const o = s.out !== undefined ? { y0: s.y0 ?? 0, out0: s.out, riser: s.riser, tread: s.tread, mitre: s.mitre ?? 0 }
        : upper && lw ? { y0: lw.top + 4.5, out0: sp.out + lw.depth * 0.55, riser: 0.55, tread: 0.82 } : { y0: 0, out0: sp.out };
      const st = stand(s.len ?? sp.len, s.rows, o);
      if (!upper) { lower[s.key || side] = st; if (!lower[side]) lower[side] = st; }
      const m = new THREE.Mesh(st.geo, seats);
      m.rotation.y = Math.PI / 2;                 // the stand's outward axis to the holder's +x
      if (s.shift) m.position.z = -s.shift;       // along the stand, toward the north end (+) or the south
      const holder = new THREE.Group(); holder.rotation.y = sp.a; holder.add(m);
      const pivot = new THREE.Group(); pivot.add(holder);
      frame.add(pivot);
      add(pivot, s.y, s.g ?? 99999);
      // a press box on top of the west upper deck
      if (s.side === 'W2') {
        const pb = new THREE.Mesh(new THREE.BoxGeometry(9, 8, s.y >= 2003 ? 96 : 72), new THREE.MeshStandardMaterial({ color: 0x8f949a, roughness: 0.35, metalness: 0.3 }));
        pb.position.set(o.out0 + st.depth - 5, st.top + 4, s.shift ? -s.shift : 0);
        const ph = new THREE.Group(); ph.rotation.y = sp.a; ph.add(pb);
        const pg = new THREE.Group(); pg.add(ph); frame.add(pg); add(pg, s.y, s.g ?? 99999);
      }
    }
    // light towers from the 1960s
    for (const [u, v] of [[-50, -44], [50, -44], [-50, 44], [50, 44]]) {
      const t = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 42, 8), concrete); pole.position.y = 21;
      const bank = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 1), new THREE.MeshStandardMaterial({ color: 0xcfd6dd, roughness: 0.4, metalness: 0.5, emissive: 0x444444 }));
      bank.position.set(0, 42, 0); bank.lookAt(new THREE.Vector3(-u, 0, -v));
      t.add(pole, bank); t.position.set(v * 1.25, 0, u * 1.0);
      frame.add(t); add(t, 1965, 2003);    // not on the 2018 lidar survey
    }
  }

  // ------------------------------------------------ the ballparks' diamonds and stands
  const seatsBP = seatsMaterial();
  for (const P of BALLPARKS) {
    const bis = new THREE.Vector2(...P.cf).normalize();
    const H = new THREE.Vector2(...P.home).addScaledVector(bis, P.plate);       // home plate
    const gy = terrain.heightAt(H.x, H.y);
    // the paint, on a canvas in the diamond's frame: u along the line to centre field, w across
    const U0 = -16, U1 = P.fences[1] + 6, W = P.fences[0] * 0.76 + 6;            // metres
    const px = 2048 / (U1 - U0), cw = 2048, ch = Math.round(2 * W * px);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const c = cv.getContext('2d');
    const X = (u) => (u - U0) * px, Y = (w) => ch / 2 - w * px;
    const pt = (r, deg) => [r * Math.cos(deg * Math.PI / 180), r * Math.sin(deg * Math.PI / 180)];
    const fence = (deg) => {                       // the outfield wall: left line, centre, right line
      const t = deg / 45, [l, m, r] = P.fences;
      return t >= 0 ? m + (l - m) * t * t : m + (r - m) * t * t;
    };
    const dirt = '#a8744a', grass = 'rgba(70,128,52,0.0)', chalk = 'rgba(250,250,245,0.95)';
    // the warning track, inside the wall
    c.beginPath();
    for (let d = -45; d <= 45; d += 1) { const [u, w] = pt(fence(d), d); d === -45 ? c.moveTo(X(u), Y(w)) : c.lineTo(X(u), Y(w)); }
    for (let d = 45; d >= -45; d -= 1) { const [u, w] = pt(fence(d) - 4.5, d); c.lineTo(X(u), Y(w)); }
    c.closePath(); c.fillStyle = dirt; c.fill();
    // the infield skin: an arc round the pitcher's plate, between the lines, and the home circle
    const M = P.mound;
    c.beginPath(); c.moveTo(X(0), Y(0));
    for (let d = -45; d <= 45; d += 1) {
      // the point on the arc (radius skin round the mound) in this direction from home
      const a = d * Math.PI / 180, cs = Math.cos(a);
      const r = M * cs + Math.sqrt(Math.max(0, P.skin * P.skin - M * M * (1 - cs * cs)));
      const [u, w] = pt(r, d); c.lineTo(X(u), Y(w));
    }
    c.closePath(); c.fillStyle = dirt; c.fill();
    c.beginPath(); c.arc(X(0), Y(0), 4.0 * px, 0, Math.PI * 2); c.fill();
    // the infield grass, a square inside the base paths, and the mound
    const b = P.bases, h = b / Math.SQRT2, inset = b * 0.1;
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.moveTo(X(inset * 1.2), Y(0)); c.lineTo(X(h), Y(h - inset)); c.lineTo(X(2 * h - inset * 1.2), Y(0)); c.lineTo(X(h), Y(-(h - inset))); c.closePath(); c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = dirt; c.beginPath(); c.arc(X(M), Y(0), 2.7 * px, 0, Math.PI * 2); c.fill();
    for (const [u, w] of [[h, -h], [2 * h, 0], [h, h]]) { c.beginPath(); c.arc(X(u), Y(w), 2.2 * px, 0, Math.PI * 2); c.fill(); }
    // chalk: the foul lines to the wall, the batters' boxes, the bases, the plate, the rubber
    c.strokeStyle = chalk; c.fillStyle = chalk; c.lineWidth = Math.max(2, 0.1 * px);
    for (const d of [-45, 45]) { const [u, w] = pt(fence(d), d); c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(u), Y(w)); c.stroke(); }
    for (const sgn of [-1, 1]) c.strokeRect(X(-0.9), Y(sgn * 0.45 + (sgn > 0 ? 1.2 : 0)), 1.8 * px, 1.2 * px);
    const bs = 0.38 * px;
    for (const [u, w] of [[h, -h], [2 * h, 0], [h, h]]) c.fillRect(X(u) - bs / 2, Y(w) - bs / 2, bs, bs);
    c.fillRect(X(0) - bs / 2, Y(0) - bs / 2, bs, bs);
    c.fillRect(X(M) - 0.3 * px, Y(0) - 0.08 * px, 0.6 * px, 0.16 * px);
    void grass;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const L = U1 - U0, Wd = 2 * W;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(L, Wd).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    // the plane's local x is u (toward centre field), its local -z is w (across, to the left)
    const mid = H.clone().addScaledVector(bis, (U0 + U1) / 2);
    plane.position.set(mid.x, gy + 0.32, mid.y);
    plane.rotation.y = Math.atan2(-bis.y, bis.x);
    plane.renderOrder = 2; plane.receiveShadow = true;
    group.add(plane);
    add(plane, P.from, 99999, 0.3); plane.castShadow = false;
    // the stands along the walls, facing the field
    const fc = H.clone().addScaledVector(bis, P.fences[1] * 0.4);
    for (const S of P.stands) {
      const a = new THREE.Vector2(...S.a), e = new THREE.Vector2(...S.b);
      const along = e.clone().sub(a), len = along.length(); along.normalize();
      const m2 = a.clone().add(e).multiplyScalar(0.5);
      let n = new THREE.Vector2(-along.y, along.x);
      if (n.dot(m2.clone().sub(fc)) < 0) n.negate();                        // outward, away from the field
      const st = stand(len, S.rows, { out0: S.off, riser: S.riser ?? 0.45, tread: S.tread ?? 0.85, mitre: 0.6 });
      const mesh = new THREE.Mesh(st.geo, seatsBP);
      const g = new THREE.Group();
      g.position.set(m2.x, terrain.heightAt(m2.x, m2.y) - 0.3, m2.y);
      g.rotation.y = Math.atan2(n.x, n.y);
      g.add(mesh); group.add(g);
      add(g, S.y, S.g ?? 99999);
    }
  }

  // --------------------------------------------- Tech Tower: the TECH signs
  const towerRec = records.find((r) => r.tower);
  if (towerRec) {
    const ring = towerRec.polys[0][0];
    const O = obb(ring);
    const cx = O.cx, cz = O.cz, base = towerRec.base;
    const side = Math.max(O.L, O.W);
    // one sign on each face, the word across it, just under the roof: 4-foot letters
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.font = 'bold 112px "Times New Roman", Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    'TECH'.split('').forEach((ch, i) => {
      const x = 64 + i * 128;
      g.lineWidth = 9; g.strokeStyle = '#f7f1e1'; g.strokeText(ch, x, 68);     // white neon outline
      g.fillStyle = '#e8b93e'; g.fillText(ch, x, 68);                           // gold letter
    });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.25, emissive: 0xffd36a, emissiveMap: t, emissiveIntensity: 0.25, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide });
    const signs = new THREE.Group();
    const letter = 1.22, top = base + towerRec.h - 1.6;
    for (let k = 0; k < 4; k++) {
      const ox = [O.ex, -O.ez, -O.ex, O.ez][k], oz = [O.ez, O.ex, -O.ez, -O.ex][k];
      const half = (k % 2 === 0 ? O.L : O.W) + 0.08;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(letter * 4.4, letter * 1.1), mat);
      p.position.set(cx + ox * half, top, cz + oz * half);
      p.lookAt(cx + ox * (half + 5), top, cz + oz * (half + 5));
      signs.add(p);
    }
    add(signs, 1918, 99999, 0.3);
    signsMat = mat;
  }

  // --------------------------------------------------- the Coliseum's dome
  const lostCol = records.find((r) => r.id === 'lost-coliseum');
  if (lostCol) {
    const cx = lostCol.cx, cz = lostCol.cz, R = 41;
    const base = lostCol.base;
    const rise = 11;
    // spherical cap of radius rc through the rim
    const rc = (R * R + rise * rise) / (2 * rise);
    const theta = Math.asin(R / rc);
    const geo = new THREE.SphereGeometry(rc, 64, 16, 0, Math.PI * 2, 0, theta);
    geo.translate(0, -(rc - rise), 0);
    const dm = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.45, metalness: 0.55 });
    dm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          { float a = atan(vLP.z, vLP.x) / 6.2831853 * 32.0; float rib = smoothstep(0.42, 0.5, abs(fract(a) - 0.5));
            float ring = step(0.9, fract(length(vLP.xz) / 6.0));
            diffuseColor.rgb *= mix(1.0, 0.62, max(rib, ring * 0.6)); }`);
    };
    const dome = new THREE.Mesh(geo, dm);
    const H = lostCol.h;
    dome.position.set(cx, base + H, cz);
    add(dome, 1956, 99999);
  }

  // ---------------------------------------------------- the Kessler Campanile
  // An 80-ft (24.4 m) obelisk of 244 stainless-steel plates, each turned a
  // little so the surface spirals as it rises, with a peak like Tech Tower's;
  // in a round fountain within a tiered lawn.
  {
    const cx = -315.8, cz = -185.6;
    const y = terrain.heightAt(cx, cz);
    const steel = new THREE.MeshStandardMaterial({ color: 0xe8ebee, roughness: 0.18, metalness: 0.95 });
    const plates = [], n = 61, H = 21.2;
    for (let i = 0; i < n; i++) {
      const t = i / n, w = 2.3 * (1 - t * 0.62), h = H / n;
      const b = new THREE.BoxGeometry(w, h * 0.96, w);
      b.rotateY(t * 1.35);
      b.translate(0, h * (i + 0.5), 0);
      plates.push(b);
    }
    const tip = new THREE.ConeGeometry(0.62, 3.2, 4, 1); tip.rotateY(1.35 + Math.PI / 4); tip.translate(0, H + 1.6, 0);
    plates.push(tip.toNonIndexed());
    const geo = BufferGeometryUtils.mergeGeometries(plates.map((g) => (g.index ? g.toNonIndexed() : g)));
    const c = new THREE.Mesh(geo, steel);
    c.position.set(cx, y, cz);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 0.5, 48), new THREE.MeshStandardMaterial({ color: 0x2f4b55, roughness: 0.08, metalness: 0.4 }));
    water.position.set(cx, y + 0.15, cz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(6.7, 0.25, 6, 48), new THREE.MeshStandardMaterial({ color: 0xbdb7ab, roughness: 0.8 }));
    rim.rotation.x = Math.PI / 2; rim.position.set(cx, y + 0.45, cz);
    const grass = new THREE.MeshStandardMaterial({ color: 0x5f7d3c, roughness: 0.95 });
    const stone = new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: 0.85 });
    const g = new THREE.Group(); g.add(c, water, rim);
    // the tiered lawn: stepped rings round the fountain
    for (let k = 0; k < 4; k++) {
      const r0 = 9 + k * 3.2;
      const tier = new THREE.Mesh(new THREE.CylinderGeometry(r0 + 2.6, r0 + 2.6, 0.45, 56, 1, true, -1.2, 3.6), stone);
      tier.position.set(cx, y + 0.2 + k * 0.45, cz);
      const top = new THREE.Mesh(new THREE.RingGeometry(r0 + 0.4, r0 + 2.6, 56, 1, -1.2 + Math.PI / 2, 3.6), grass);
      top.rotation.x = -Math.PI / 2; top.position.set(cx, y + 0.43 + k * 0.45, cz);
      g.add(tier, top);
    }
    add(g, 1996, 99999);
  }

  // ------------------------------------------------ the Holland plant's chimney
  {
    const cx = 3.9, cz = -61.3, y = terrain.heightAt(cx, cz);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.3, 38, 16), new THREE.MeshStandardMaterial({ color: 0x8a4a35, roughness: 0.9 }));
    ch.position.set(cx, y + 19, cz);
    add(ch, 1914, 99999);
  }

  // ------------------------------- Bank of America Plaza: the pencil's crown
  // above the flat roof of the occupied floors, an open pyramid of steel girders, gilded and lit
  // yellow-orange at night, and on it a 27 m obelisk covered in 23-carat gold leaf: 312 m in all
  let crownMat = null;
  for (const r of records) {
    if (r.crown !== 'pencil') continue;
    const O = obb(r.polys[0][0]);
    const top = r.base + r.h, total = r.base + 312;
    const obeliskH = 27.4, pyrH = total - top - obeliskH;
    const s = Math.min(O.L, O.W) * 0.62;                // half the pyramid's base, inside the notched corners
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9a843, roughness: 0.32, metalness: 0.9, emissive: 0xff9a2a, emissiveIntensity: 0.1 });
    crownMat = gold;
    const parts = [];
    const beam = (a, b, t = 0.45) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const g = new THREE.CylinderGeometry(t, t, len, 4, 1);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      parts.push(g.toNonIndexed());
    };
    const apex = new THREE.Vector3(0, pyrH, 0);
    const corner = (k, h) => { const f = 1 - h / pyrH, a = (k * Math.PI) / 2 + Math.PI / 4; return new THREE.Vector3(Math.cos(a) * s * Math.SQRT2 * f, h, Math.sin(a) * s * Math.SQRT2 * f); };
    const levels = 8;
    for (let k = 0; k < 4; k++) {
      beam(corner(k, 0), apex, 0.7);                       // the hips
      for (let i = 0; i < levels; i++) {
        const h0 = (pyrH * i) / levels, h1 = (pyrH * (i + 1)) / levels;
        beam(corner(k, h0), corner(k + 1, h0), 0.4);       // rings
        beam(corner(k, h0), corner(k + 1, h1), 0.28);      // the lattice's diagonals
        beam(corner(k + 1, h0), corner(k, h1), 0.28);
      }
    }
    const pyramid = new THREE.Mesh(BufferGeometryUtils.mergeGeometries(parts), gold);
    // the obelisk: a tapering square shaft and its point
    const ob = new THREE.CylinderGeometry(1.15, 2.1, obeliskH - 3, 4, 1).rotateY(Math.PI / 4).translate(0, pyrH + (obeliskH - 3) / 2, 0);
    const tip = new THREE.ConeGeometry(1.15 * Math.SQRT2 * 0.72, 3, 4).rotateY(Math.PI / 4).translate(0, pyrH + obeliskH - 1.5, 0);
    const leaf = new THREE.MeshStandardMaterial({ color: 0xf0c45a, roughness: 0.22, metalness: 1.0, emissive: 0xffa640, emissiveIntensity: 0.05 });
    const crown = new THREE.Group();
    crown.add(pyramid, new THREE.Mesh(ob, leaf), new THREE.Mesh(tip, leaf));
    crown.position.set(O.cx, top, O.cz);
    crown.rotation.y = -Math.atan2(O.ez, O.ex);
    add(crown, r.built, r.gone, 0.3);
  }

  // ------------------------------------- crowns the sources describe on other towers
  const partsOf = new Map();
  for (const r of records) if (r.partOf) { if (!partsOf.has(r.partOf)) partsOf.set(r.partOf, []); partsOf.get(r.partOf).push(r); }
  const topOf = (r) => r.base + r.h + (r.rise || 0);
  const lit = new THREE.MeshStandardMaterial({ color: 0xe9e2d2, roughness: 0.55, metalness: 0.0, emissive: 0xffd9a0, emissiveIntensity: 0.0 });
  const goldPeak = new THREE.MeshStandardMaterial({ color: 0xe8b84a, roughness: 0.25, metalness: 1.0 });
  const finGlass = new THREE.MeshStandardMaterial({ color: 0x8fb3c8, roughness: 0.06, metalness: 0.7, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  const litMats = [lit];
  for (const r of records) {
    if (!r.crown || r.crown === 'pencil' || r.partOf) continue;
    const ps = [r, ...(partsOf.get(r.id) || [])].filter((q) => !q.hidden);
    const top = ps.reduce((a, q) => (topOf(q) > topOf(a) ? q : a), ps[0]);
    if (r.crown === 'finial') {
      // One Atlantic Center: the gold peak on its copper pyramid
      const [cx, cz] = centroidOf(top.polys[0][0]);
      const g = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 10), goldPeak); ball.position.y = 1.2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.55, 6.5, 10), goldPeak); spike.position.y = 5.2;
      g.add(ball, spike); g.position.set(cx, topOf(top) - 0.6, cz);
      add(g, r.built, r.gone, 0.3);
    } else if (r.crown === 'twin') {
      // 191 Peachtree: each of its two towers carries a crown, lit at night: on the photograph,
      // an open octagonal lantern in the middle and a round domed turret at each corner
      const towers = ps.filter((q) => q.crownBase);
      for (const t of towers) {
        const O = obb(t.polys[0][0]);
        const g = new THREE.Group();
        const H = 8.5, rad = Math.min(O.L, O.W) * 0.42;
        const cols = 16;
        for (let i = 0; i < cols; i++) {
          const a = (i / cols) * Math.PI * 2;
          const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, H, 8), lit);
          c.position.set(Math.cos(a) * rad, H / 2, Math.sin(a) * rad); g.add(c);
        }
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.9, rad + 0.9, 1.6, 8, 1, true), lit); ring.position.y = H + 0.8; g.add(ring);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(rad + 0.9, rad * 0.45, 8), lit); cap.position.y = H + 1.6 + rad * 0.225; g.add(cap);
        for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const u = su * (O.L - 2.6), v = sv * (O.W - 2.6);
          const tur = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 6, 12), lit); tur.position.set(u, 3, v); g.add(tur);
          const dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), lit); dome.position.set(u, 6, v); g.add(dome);
        }
        g.position.set(O.cx, topOf(t), O.cz);
        g.rotation.y = -Math.atan2(O.ez, O.ex);
        add(g, r.built, r.gone, 0.3);
      }
    } else if (r.crown === 'fins') {
      // 1180 Peachtree: two sweeping glass fins rising from its north and south walls
      const O = obb(top.polys[0][0]);
      // the long sides, the ones facing most nearly north and south
      const ns = Math.abs(O.ez) < Math.abs(O.ex);     // long axis runs east-west
      const y0 = topOf(top) - 24;
      for (const sgn of [-1, 1]) {
        const half = ns ? O.L : O.W, off = (ns ? O.W : O.L) + 0.6;
        const shape = new THREE.Shape();
        // a sail: rising along the wall from one end to the other above the roof
        shape.moveTo(-half, 0); shape.lineTo(half, 0); shape.lineTo(half, 24 + 15); shape.quadraticCurveTo(-half * 0.2, 24 + 7, -half, 24 + 1); shape.lineTo(-half, 0);
        const geo = new THREE.ShapeGeometry(shape, 12);
        const m = new THREE.Mesh(geo, finGlass);
        // the plane: along the long side, offset outward
        const ax = ns ? [O.ex, O.ez] : [-O.ez, O.ex], nx = ns ? [-O.ez, O.ex] : [O.ex, O.ez];
        m.position.set(O.cx + nx[0] * off * sgn, y0, O.cz + nx[1] * off * sgn);
        m.rotation.y = -Math.atan2(ax[1], ax[0]);
        m.castShadow = false;
        add(m, r.built, r.gone, 0.3);
      }
    }
  }

  function update(year) {
    for (const t of timed) {
      const k = THREE.MathUtils.clamp((year - (t.from - t.grow)) / t.grow, 0, 1) * (year < t.to ? 1 : 0);
      t.obj.visible = k > 0.001;
      t.obj.scale.y = Math.max(0.001, k) * t.sy;
    }
  }
  return { group, update, signs: signsMat, crownMat, litMats };
}
