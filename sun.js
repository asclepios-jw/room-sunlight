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
  // r: { w, d, h, face, thick, win:{x, w, sill, top}, floor, block:null|{dist, floors, w, shift} }
  const FLOOR = 2.8;
  function rays(r, s) { const rel = (s.az - r.face) * R, c = Math.cos(rel); if (s.alt <= 0 || c <= .01) return null; return { sx: Math.tan(rel), k: Math.tan(s.alt * R) / c, inc: c * Math.cos(s.alt * R) }; }
  function box(r) { const b = r.block; if (!b) return null; const m = r.win.x + r.win.w / 2 + b.shift; return { x0: m - b.w / 2, x1: m + b.w / 2, top: (b.floors - r.floor + 1) * FLOOR, dist: b.dist }; }
  // 창 안쪽 면에서 빛이 지나는 네모들. 벽 두께로 가려지는 만큼 줄이고 앞 건물 그림자를 뺀다
  function open(r, s) {
    const q = rays(r, s); if (!q) return { q, parts: [], frac: 0 };
    const w = r.win, T = r.thick, x0 = Math.max(w.x, w.x - T * q.sx), x1 = Math.min(w.x + w.w, w.x + w.w - T * q.sx), z0 = w.sill, z1 = Math.min(w.top, w.top - T * q.k);
    let parts = x1 > x0 && z1 > z0 ? [[x0, x1, z0, z1]] : []; const b = box(r);
    if (b && parts.length) {
      const D = b.dist + T, bx0 = b.x0 - D * q.sx, bx1 = b.x1 - D * q.sx, bz = b.top - D * q.k;
      if (bz > z0 && bx1 > x0 && bx0 < x1) parts = [[x0, Math.min(x1, bx0), z0, z1], [Math.max(x0, bx1), x1, z0, z1], [Math.max(x0, bx0), Math.min(x1, bx1), Math.max(z0, bz), z1]].filter(p => p[1] - p[0] > 1e-9 && p[3] - p[2] > 1e-9);
    }
    return { q, parts, frac: parts.reduce((a, p) => a + (p[1] - p[0]) * (p[3] - p[2]), 0) / (w.w * (w.top - w.sill)) };
  }
  // 볼록 다각형을 f(점) ≥ 0인 쪽만 남긴다
  const cut = (P, f) => P.flatMap((a, i) => { const b = P[(i + 1) % P.length], u = f(a), v = f(b), o = u >= 0 ? [a] : []; if (u * v < 0) o.push(a.map((n, j) => n + (b[j] - n) * u / (u - v))); return o; });
  // 바닥과 벽에 생기는 빛 자국: [면 이름, 3차원 꼭짓점들]
  function patches(r, s) {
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
  const area = P => { let x = 0, y = 0, z = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; x += a[1] * b[2] - a[2] * b[1]; y += a[2] * b[0] - a[0] * b[2]; z += a[0] * b[1] - a[1] * b[0]; }); return Math.hypot(x, y, z) / 2; };
  const MIN = .03; // 창 넓이의 3%보다 적게 드는 빛은 세지 않는다
  const at = (y, m, d, min) => Date.UTC(y, m, d, -9, min); // 한국 표준시
  // 하루를 step분마다 훑어 해가 드는 구간 [시작, 끝]분을 돌려준다
  function spans(r, lat, lon, y, m, d, step = 5) { const o = []; let a = null; for (let t = 0; t <= 1440; t += step) { const on = t < 1440 && open(r, sun(at(y, m, d, t), lat, lon)).frac >= MIN; if (on && a === null) a = t; if (!on && a !== null) { o.push([a, t]); a = null; } } return o; }
  const api = { sun, rays, open, patches, area, box, spans, at, cut, MIN, FLOOR };
  if (typeof module !== 'undefined') module.exports = api; else g.SUN = api;
})(this);
