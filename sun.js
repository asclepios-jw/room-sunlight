// 해의 위치와 방에 드는 빛. 화면과 시험이 함께 쓴다
(function (g) {
  const R = Math.PI / 180, sin = d => Math.sin(d * R), cos = d => Math.cos(d * R), tan = d => Math.tan(d * R);
  // NOAA Solar Calculator의 식. ms는 UTC 밀리초. 고도는 대기 굴절을 넣은 값, 방위는 진북에서 시계 방향
  function sun(ms, lat, lon) {
    const t = (ms / 864e5 + 2440587.5 - 2451545) / 36525, L = (280.46646 + t * (36000.76983 + t * .0003032)) % 360, M = 357.52911 + t * (35999.05029 - .0001537 * t), e = .016708634 - t * (.000042037 + .0000001267 * t);
    const C = sin(M) * (1.914602 - t * (.004817 + .000014 * t)) + sin(2 * M) * (.019993 - .000101 * t) + sin(3 * M) * .000289, om = 125.04 - 1934.136 * t, lam = L + C - .00569 - .00478 * sin(om);
    const ob = 23 + (26 + (21.448 - t * (46.815 + t * (.00059 - t * .001813))) / 60) / 60 + .00256 * cos(om), dec = Math.asin(sin(ob) * sin(lam)) / R, y = tan(ob / 2) ** 2;
    const eq = 4 / R * (y * sin(2 * L) - 2 * e * sin(M) + 4 * e * y * sin(M) * cos(2 * L) - .5 * y * y * sin(4 * L) - 1.25 * e * e * sin(2 * M));
    const min = (ms / 6e4) % 1440, ha = ((min + eq + 4 * lon) / 4 - 180 + 720) % 360, h = ha > 180 ? ha - 360 : ha;
    const a0 = Math.asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(h)) / R, az = (Math.atan2(sin(h), cos(h) * sin(lat) - tan(dec) * cos(lat)) / R + 180 + 360) % 360;
    const T = tan(a0), ref = a0 > 85 ? 0 : a0 > 5 ? 58.1 / T - .07 / T ** 3 + .000086 / T ** 5 : a0 > -.575 ? 1735 + a0 * (-518.2 + a0 * (103.4 + a0 * (-12.79 + a0 * .711))) : -20.774 / T;
    return { alt: a0 + ref / 3600, az };
  }
  // 좌표(m): 방 안에서 창을 볼 때 x는 오른쪽, y는 창에서 방 안쪽, z는 바닥에서 위. 왼쪽 벽이 x=0
  // r: { w, d, h, face, thick, win:{x, w, sill, top}, floor, block:null|{dist, floors, w, shift}, eave:null|{out, up, side} }
  // eave: 창 위로 up(m) 높이에서 바깥으로 out(m) 나온 윗집 발코니나 처마. side: 창 양옆으로 더 나온 길이
  const FLOOR = 2.8;
  function rays(r, s) { const rel = (s.az - r.face) * R, c = Math.cos(rel); if (s.alt <= 0 || c <= .01) return null; return { sx: Math.tan(rel), k: Math.tan(s.alt * R) / c, inc: c * Math.cos(s.alt * R) }; }
  function box(r) { const b = r.block; if (!b) return null; const m = r.win.x + r.win.w / 2 + b.shift; return { x0: m - b.w / 2, x1: m + b.w / 2, top: (b.floors - r.floor + 1) * FLOOR, dist: b.dist }; }
  // 얇은 수평판(처마)이 가리는 곳을 뺀다. 창의 점 (x, z)에서 나간 빛은 바깥으로 y만큼 갔을 때 판 높이 Z에 닿는다: y = (Z - z)/k.
  // 0 < y - 벽 두께 < out이고 좌우가 판 안이면 가려진다. 좌우 경계는 비스듬하지만 네모로 어림하면 틀리므로 높이를 잘게 나눠 네모 줄로 푼다
  function underEave(parts, r, e, q) {
    const Z = r.win.top + e.up, a = r.win.x - e.side, b = r.win.x + r.win.w + e.side, out = []; for (const [x0, x1, z0, z1] of parts) {
      const zl = Z - (e.out + r.thick) * q.k; if (zl >= z1) { out.push([x0, x1, z0, z1]); continue; } const lo = Math.max(z0, zl); if (lo > z0) out.push([x0, x1, z0, lo]); // 판 끝보다 아래로 지나는 빛은 모두 든다
      const n = Math.abs(q.sx) < 1e-6 ? 1 : 24; for (let i = 0; i < n; i++) { const u = lo + (z1 - lo) * i / n, v = lo + (z1 - lo) * (i + 1) / n, y = (Z - (u + v) / 2) / q.k, l = a - y * q.sx, h = b - y * q.sx; if (l > x0) out.push([x0, Math.min(x1, l), u, v]); if (h < x1) out.push([Math.max(x0, h), x1, u, v]); }
    } return out.filter(p => p[1] - p[0] > 1e-9 && p[3] - p[2] > 1e-9);
  }
  // 창 안쪽 면에서 빛이 지나는 네모들. 벽 두께로 가려지는 만큼 줄이고 앞 건물 그림자를 뺀다
  function open(r, s) {
    const q = rays(r, s); if (!q) return { q, parts: [], frac: 0 };
    const w = r.win, T = r.thick, x0 = Math.max(w.x, w.x - T * q.sx), x1 = Math.min(w.x + w.w, w.x + w.w - T * q.sx), z0 = w.sill, z1 = Math.min(w.top, w.top - T * q.k);
    let parts = x1 > x0 && z1 > z0 ? [[x0, x1, z0, z1]] : []; const b = box(r), e = r.eave;
    // 처마의 그림자: 창 위쪽부터 내려온다. 처마 끝이 드리우는 높이는 top+up - out*k, 좌우는 해의 방향만큼 밀린다
    if (e && e.out > 0 && parts.length) parts = underEave(parts, r, e, q);
    if (b && parts.length) { const cutB = ([x0, x1, z0, z1]) => {
      const D = b.dist + T, bx0 = b.x0 - D * q.sx, bx1 = b.x1 - D * q.sx, bz = b.top - D * q.k;
      return bz > z0 && bx1 > x0 && bx0 < x1 ? [[x0, Math.min(x1, bx0), z0, z1], [Math.max(x0, bx1), x1, z0, z1], [Math.max(x0, bx0), Math.min(x1, bx1), Math.max(z0, bz), z1]].filter(p => p[1] - p[0] > 1e-9 && p[3] - p[2] > 1e-9) : [[x0, x1, z0, z1]]; }; parts = parts.flatMap(cutB);
    }
    return { q, parts, frac: parts.reduce((a, p) => a + (p[1] - p[0]) * (p[3] - p[2]), 0) / (w.w * (w.top - w.sill)) };
  }
  // 볼록 다각형을 f(점) ≥ 0인 쪽만 남긴다
  const cut = (P, f) => P.flatMap((a, i) => { const b = P[(i + 1) % P.length], u = f(a), v = f(b), o = u >= 0 ? [a] : []; if (u * v < 0) o.push(a.map((n, j) => n + (b[j] - n) * u / (u - v))); return o; });
  // 바닥과 벽에 생기는 빛 자국: [면 이름, 3차원 꼭짓점들]
  function own(r, s) {
    const o = open(r, s), out = []; if (!o.q) return out; const { sx, k } = o.q;
    for (const [a, b, c, d] of o.parts) {
      const P = [[a, c], [b, c], [b, d], [a, d]], add = (n, p) => p.length > 2 && out.push([n, p]);
      const inX = p => cut(cut(p, q => q[0]), q => r.w - q[0]);
      add('floor', cut(inX(P.map(([x, z]) => [x - z / k * sx, z / k, 0])), q => r.d - q[1]));
      add('back', cut(inX(P.map(([x, z]) => [x - r.d * sx, r.d, z - r.d * k])), q => q[2]));
      if (Math.abs(sx) > 1e-6) { const X = sx > 0 ? 0 : r.w; add(sx > 0 ? 'left' : 'right', cut(cut(cut(P.map(([x, z]) => { const y = (x - X) / sx; return [X, y, z - y * k]; }), q => q[2]), q => r.d - q[1]), q => q[1])); }
    }
    return out;
  }
  // 옆벽의 둘째 창. win2: {side:'left'|'right', at: 창 벽에서 떨어진 거리, w, sill, top}. 방을 그쪽으로 돌려 놓고 같은 계산을 한 뒤 되돌린다
  const turn = r => { const q = r.win2, L = q.side === 'left'; return { w: r.d, d: r.w, h: r.h, face: (r.face + (L ? 270 : 90)) % 360, thick: r.thick, floor: r.floor, block: null, eave: null, win: { x: L ? r.d - q.at - q.w : q.at, w: q.w, sill: q.sill, top: q.top } }; };
  const back = r => r.win2.side === 'left' ? [([x, y, z]) => [y, r.d - x, z], { floor: 'floor', back: 'right', left: 'back', right: 'front' }] : [([x, y, z]) => [r.w - y, x, z], { floor: 'floor', back: 'left', left: 'front', right: 'back' }];
  function patches(r, s) { const o = own(r, s); if (!r.win2) return o; const [f, n] = back(r); return o.concat(own(turn(r), s).map(([k, P]) => [n[k], P.map(f)])); }
  // 어느 창이든 해가 드는 몫 가운데 큰 쪽
  const lit = (r, s) => Math.max(open(r, s).frac, r.win2 ? open(turn(r), s).frac : 0);
  // 바닥 빛 자국에서 창 쪽 왼쪽 모서리(창 아래 왼쪽 끝을 지난 빛)가 떨어지는 자리 [왼쪽 벽에서, 창 벽에서]. 앞 건물과 상관없이 정해진다
  function corner(r, s) { const q = rays(r, s); if (!q) return null; const x0 = Math.max(r.win.x, r.win.x - r.thick * q.sx), y = r.win.sill / q.k; return [x0 - y * q.sx, y]; }
  // 잰 모서리 자리에서 창 방향을 거꾸로 찾는다. gap: 그 방향일 때의 자리와 잰 자리의 거리(m)
  function faceFrom(r, s, m) { let best = null; const go = (a, b, h) => { for (let f = a; f <= b; f += h) { const c = corner({ ...r, face: f }, s); if (!c) continue; const g = Math.hypot(c[0] - m[0], c[1] - m[1]); if (!best || g < best.gap) best = { face: f, gap: g, at: c }; } }; go(s.az - 85, s.az + 85, 1); if (!best) return null; go(best.face - 1, best.face + 1, .05); best.face = ((best.face % 360) + 360) % 360; return best; }
  const area = P => { let x = 0, y = 0, z = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; x += a[1] * b[2] - a[2] * b[1]; y += a[2] * b[0] - a[0] * b[2]; z += a[0] * b[1] - a[1] * b[0]; }); return Math.hypot(x, y, z) / 2; };
  const MIN = .03; // 창 넓이의 3%보다 적게 드는 빛은 세지 않는다
  const at = (y, m, d, min) => Date.UTC(y, m, d, -9, min); // 한국 표준시
  // 하루를 step분마다 훑어 해가 드는 구간 [시작, 끝]분을 돌려준다
  function spans(r, lat, lon, y, m, d, step = 5) { const o = []; let a = null; for (let t = 0; t <= 1440; t += step) { const on = t < 1440 && lit(r, sun(at(y, m, d, t), lat, lon)) >= MIN; if (on && a === null) a = t; if (!on && a !== null) { o.push([a, t]); a = null; } } return o; }
  // 하루 동안 바닥 자리마다 해가 드는 시간(분). 방을 nx×ny 칸으로 나누고 칸 가운데가 빛 자국 안에 있으면 step분을 더한다. alts: 그날의 해 목록
  const inside = (P, x, y) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (Math.abs(c) < 1e-12) continue; if (s && Math.sign(c) !== s) return false; s = Math.sign(c); } return s !== 0; };
  function floor(r, suns, step, nx, ny) { const M = new Float32Array(nx * ny); for (const s of suns) { if (s.alt <= 0) continue; for (const [n, P] of patches(r, s)) { if (n !== 'floor') continue; const X = P.map(p => p[0]), Y = P.map(p => p[1]), i0 = Math.max(0, Math.floor(Math.min(...X) / r.w * nx)), i1 = Math.min(nx - 1, Math.floor(Math.max(...X) / r.w * nx)), j0 = Math.max(0, Math.floor(Math.min(...Y) / r.d * ny)), j1 = Math.min(ny - 1, Math.floor(Math.max(...Y) / r.d * ny)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inside(P, (i + .5) / nx * r.w, (j + .5) / ny * r.d)) M[j * nx + i] += step; } } return M; }
  const api = { corner, faceFrom, own, turn, lit, floor, inside, sun, rays, open, patches, area, box, spans, at, cut, MIN, FLOOR };
  if (typeof module !== 'undefined') module.exports = api; else g.SUN = api;
})(this);
