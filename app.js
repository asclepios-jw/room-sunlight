{
  const $ = i => document.getElementById(i), S = SUN, YEAR = new Date().getFullYear(), RAD = Math.PI / 180;
  const CITY = { 서울: [37.5665, 126.978], 인천: [37.4563, 126.7052], 수원: [37.2636, 127.0286], 춘천: [37.8813, 127.7298], 강릉: [37.7519, 128.8761], 청주: [36.6424, 127.489], 세종: [36.48, 127.289], 대전: [36.3504, 127.3845], 전주: [35.8242, 127.148], 광주: [35.1595, 126.8526], 목포: [34.8118, 126.3922], 대구: [35.8714, 128.6014], 포항: [36.019, 129.3435], 울산: [35.5384, 129.3114], 부산: [35.1796, 129.0756], 제주: [33.4996, 126.5312] };
  const DIR = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'], T0 = 240, T1 = 1200, STEP = 10, KEY = 'room-sun-1';
  const NUM = ['floor', 'bdist', 'bfloors', 'bw', 'bshift', 'w', 'd', 'ww', 'wx', 'sill', 'top', 'eout', 'eup', 'w2', 'at2'];
  const base = { city: '서울', face: 200, floor: 5, hasBlock: true, bdist: 32, bfloors: 15, bw: 30, bshift: 6, w: 3.6, d: 4.5, ww: 2.4, wx: .6, sill: .5, top: 2.1, eout: 0, eup: .2, side2: '', w2: 1.2, at2: 1 };
  const doy = d => Math.round((Date.UTC(YEAR, d.getMonth(), d.getDate()) - Date.UTC(YEAR, 0, 0)) / 864e5), md = n => { const d = new Date(Date.UTC(YEAR, 0, n)); return [d.getUTCMonth(), d.getUTCDate()]; };
  const today = Math.min(365, doy(new Date())); let v = { ...base, n: today, t: 720, heat: false, sx: .5, sy: .35 }, first = true, timer = 0;
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && CITY[o.city]) { for (const k in v) if (typeof o[k] === typeof v[k] && (typeof v[k] !== 'number' || isFinite(o[k]))) v[k] = o[k]; v.n = today; first = false; } } catch { }
  const clock = t => { t = Math.round(t / 5) * 5; const h = Math.floor(t / 60), m = t % 60; return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`; }, dur = m => { m = Math.round(m / 5) * 5; const h = Math.floor(m / 60); return [h && `${h}시간`, m % 60 && `${m % 60}분`].filter(Boolean).join(' ') || '0분'; };
  const dirName = f => DIR[Math.round(f / 45) % 8], r1 = x => Math.round(x * 10) / 10, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const now = () => v;
  // 서로 맞지 않는 치수는 방 안에 들어가게 고친다
  function fix() {
    for (const k of NUM) { const e = $(k); v[k] = clamp(v[k], +e.min, +e.max); if (e.step === '1') v[k] = Math.round(v[k]); }
    v.ww = r1(Math.min(v.ww, v.w)); v.wx = r1(clamp(v.wx, 0, v.w - v.ww)); v.top = r1(Math.max(v.top, .3)); v.sill = r1(clamp(v.sill, 0, v.top - .2)); v.w2 = r1(Math.min(v.w2, v.d)); v.at2 = r1(clamp(v.at2, 0, v.d - v.w2));
  }
  const room = (v = now()) => ({ w: v.w, d: v.d, h: Math.max(2.3, v.top + .15), face: v.face, thick: .2, win: { x: v.wx, w: v.ww, sill: v.sill, top: v.top }, floor: v.floor, block: v.hasBlock ? { dist: v.bdist, floors: v.bfloors, w: v.bw, shift: v.bshift } : null, eave: v.eout > 0 ? { out: v.eout, up: v.eup, side: .3 } : null, win2: v.side2 === 'left' || v.side2 === 'right' ? { side: v.side2, at: v.at2, w: v.w2, sill: v.sill, top: v.top } : null });
  const sunAt = (n, t) => S.sun(S.at(YEAR, 0, n, t), ...CITY[v.city]);
  const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((n, i) => Math.round(n + (y[i] - n) * clamp(k, 0, 1)).toString(16).padStart(2, '0')).join(''); };

  // 하루 동안 바닥 자리마다 드는 시간. 방이나 날짜가 바뀔 때만 다시 센다
  const NX = 24, NY = 30; let heat = null, heatOf = '', view = null;
  function heatMap(r) { const key = JSON.stringify([r, v.n, v.city]); if (key !== heatOf) { heatOf = key; const L = []; for (let t = T0; t < T1; t += 5) L.push(sunAt(v.n, t + 2.5)); heat = S.floor(r, L, 5, NX, NY); } return heat; }
  const heatCol = m => m <= 0 ? null : [255, Math.round(236 - 130 * Math.min(1, m / 360)), Math.round(150 - 130 * Math.min(1, m / 240))];
  // 방 안쪽 끝에서 창을 바라보는 원근 그림. 그림의 테두리가 방의 단면이다
  function scene(r, s) {
    const W = 1000, back = Math.max(4, r.d * 1.15), f = W / r.w * back, H = r.h * f / back, cx = r.w / 2, cz = Math.min(1.45, r.h * .62), zy = z => H - cz * f / back + (cz - z);
    const P = (x, y, z) => { const q = f / (back + r.d - y); return [W / 2 + (x - cx) * q, H - cz * f / back + (cz - z) * q]; };
    const pts = a => a.map(p => P(...p).map(n => n.toFixed(1)).join()).join(' '), poly = (a, fill, x = '') => `<polygon points="${pts(a)}" fill="${fill}" ${x}/>`;
    const day = clamp((s.alt + 6) / 20, 0, 1), warm = clamp((s.alt - 3) / 25, 0, 1), c = r.win, Tk = r.thick, x1 = c.x + c.w;
    const wall = mix('#16232d', '#7d97a6', day), side = mix('#111c25', '#67818f', day), floor = mix('#1a1714', '#86604a', day), ceil = mix('#1b2933', '#93a9b5', day), light = mix('#ff9d3c', '#fff0ad', warm), wood = mix('#f0883a', '#ffcf6b', warm);
    const Q = (y, a = 0) => [[c.x, y, c.sill], [x1, y, c.sill], [x1, y, c.top], [c.x, y, c.top]];
    // 창밖
    const hz = P(0, 0, 0) && H - cz * f / back, ox = P(c.x, -Tk, c.top), oe = P(x1, -Tk, c.sill); let out = `<rect x="${ox[0]}" y="${ox[1]}" width="${oe[0] - ox[0]}" height="${oe[1] - ox[1]}" fill="url(#sky)"/>`;
    const q = S.rays(r, s); if (q) { const X = W / 2 + f * q.sx, Y = hz - f * q.k; out += `<circle cx="${X}" cy="${Y}" r="150" fill="url(#glow)"/><circle cx="${X}" cy="${Y}" r="15" fill="#fffbe6"/>`; }
    const g = -(r.floor - 1) * S.FLOOR; out += `<rect x="0" y="${P(0, -400, g)[1]}" width="${W}" height="${H}" fill="${mix('#121a1c', '#6f7f78', day)}"/>`;
    const b = S.box(r); if (b) {
      const y = -(Tk + b.dist), col = mix('#1d2830', '#c3bdb4', day), A = P(b.x0, y, b.top), B = P(b.x1, y, g); out += `<rect x="${A[0]}" y="${A[1]}" width="${B[0] - A[0]}" height="${B[1] - A[1]}" fill="${col}"/>`;
      const nx = clamp(Math.round((b.x1 - b.x0) / 3.5), 1, 40), sw = (b.x1 - b.x0) / nx, gl = mix('#ffd98a', '#7f8f99', day);
      for (let i = 0; i < r.block.floors; i++) for (let j = 0; j < nx; j++) { const a = P(b.x0 + sw * (j + .2), y, g + (i + .82) * S.FLOOR), e = P(b.x0 + sw * (j + .8), y, g + (i + .32) * S.FLOOR); if (e[0] < ox[0] || a[0] > oe[0] || e[1] < ox[1] || a[1] > oe[1]) continue; if (day > .3 || (i * 7 + j * 5) % 4 < 2) out += `<rect x="${a[0].toFixed(1)}" y="${a[1].toFixed(1)}" width="${(e[0] - a[0]).toFixed(1)}" height="${(e[1] - a[1]).toFixed(1)}" fill="${gl}"/>`; }
    }
    // 창으로 내다보이는 처마 밑면
    if (r.eave) { const e = r.eave, Z = c.top + e.up; out += poly([[c.x - e.side, -Tk, Z], [x1 + e.side, -Tk, Z], [x1 + e.side, -Tk - e.out, Z], [c.x - e.side, -Tk - e.out, Z]], mix('#10181e', '#8d9aa3', day)); }
    const h = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix('#0a1522', '#5fa6d6', day)}"/><stop offset="1" stop-color="${mix('#1c2b3b', mix('#ffc58a', '#cfe6f2', warm), day)}"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient><clipPath id="hole"><polygon points="${pts(Q(-Tk))}"/></clipPath></defs>`;
    const F = [[0, 0, 0], [r.w, 0, 0], [r.w, r.d, 0], [0, r.d, 0]]; let boards = '';
    const line = (a, z, col, w = 1.5) => { const m = P(...a), n = P(...z); return `<line x1="${m[0]}" y1="${m[1]}" x2="${n[0]}" y2="${n[1]}" stroke="${col}" stroke-width="${w}"/>`; };
    const grid = mix('#0f0d0b', '#6d4b39', day); for (let y = 1; y < r.d; y++) boards += line([0, y, 0], [r.w, y, 0], grid); for (let x = .5; x < r.w; x += .5) boards += line([x, 0, 0], [x, r.d, 0], grid, .8);
    const lit = S.patches(r, s).filter(p => p[0] !== 'back' && p[0] !== 'front').map(([n, p]) => poly(p, n === 'floor' ? wood : light, `data-face="${n}"`)).join('');
    view = { W, H, f, back, cx, cz, r, base: H - cz * f / back };
    let hot = ''; if (v.heat) { const M = heatMap(r); hot = poly(F, '#3a4a55'); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = heatCol(M[j * NX + i]); if (q) { const a = i / NX * r.w, b = (i + 1) / NX * r.w, e = j / NY * r.d, g = (j + 1) / NY * r.d; hot += poly([[a, e, 0], [b, e, 0], [b, g, 0], [a, g, 0]], `rgb(${q})`, `stroke="rgb(${q})" stroke-width=".8"`); } } }
    const mk = P(v.sx * r.w, v.sy * r.d, 0), ms = f / (back + r.d - v.sy * r.d) * .085, mark = `<g transform="translate(${mk[0]} ${mk[1]})"><ellipse rx="${ms * 1.5}" ry="${ms * .55}" fill="#1d2c36" fill-opacity=".45"/><path d="M0 0V${-ms * 2.2}" stroke="#fff" stroke-width="${ms * .28}"/><circle cy="${-ms * 2.6}" r="${ms * .75}" fill="#0b6fb0" stroke="#fff" stroke-width="${ms * .26}"/></g>`;
    const rev = [[0, 1, .55], [1, 2, .8], [2, 3, .35], [3, 0, .8]].map(([i, j, k]) => { const a = Q(0), o = Q(-Tk); return poly([a[i], a[j], o[j], o[i]], mix(side, '#e8eef0', day * k)); }).join('');
    let hole2 = ''; if (r.win2) { const g = r.win2, X = g.side === 'left' ? 0 : r.w, o = g.side === 'left' ? -Tk : r.w + Tk, R2 = x => [[x, g.at, g.sill], [x, g.at + g.w, g.sill], [x, g.at + g.w, g.top], [x, g.at, g.top]]; hole2 = poly(R2(X), mix('#1c2b3b', mix('#ffc58a', '#b5d9ee', warm), day), `stroke="${mix('#2a3a45', '#e8eef0', day)}" stroke-width="7" data-win2="1"`); }
    const label = (() => { const u = W / Math.max(300, $('frame').clientWidth), a = []; let last = 1e9; for (let y = Math.ceil(r.d - .15) - 1; y > 0; y--) { const p = P(r.w, y, 0); if (last - p[1] > 19 * u) { a.push([y, p, 13.5 * u]); last = p[1]; } } return a; })().map(([y, p, z]) => { return `<text x="${p[0] - 8}" y="${p[1] - 5}" text-anchor="end" font-size="${z.toFixed(1)}">${y}m</text>`; }).join('');
    const el = $('scene'); el.setAttribute('viewBox', `0 0 ${W} ${H.toFixed(1)}`);
    el.innerHTML = h + poly([[0, 0, 0], [r.w, 0, 0], [r.w, 0, r.h], [0, 0, r.h]], wall) + poly([[0, 0, r.h], [r.w, 0, r.h], [r.w, r.d, r.h], [0, r.d, r.h]], ceil) + poly([[0, 0, 0], [0, 0, r.h], [0, r.d, r.h], [0, r.d, 0]], side) + poly([[r.w, 0, 0], [r.w, 0, r.h], [r.w, r.d, r.h], [r.w, r.d, 0]], side) + poly(F, floor) + S.patches(r, s).filter(p => p[0] === 'front').map(([, p]) => poly(p, light, 'data-face="front"')).join('') + rev + `<g clip-path="url(#hole)">${out}</g>` + (v.heat ? hot : lit) + hole2 + `<g opacity=".55">${boards}</g><g fill="#fff" font-family="Body,sans-serif" stroke="#33231a" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${label}</g>` + mark;
  }
  const reach = (r, s) => { const p = S.own(r, s); return p.some(q => q[0] === 'back') ? r.d : Math.max(0, ...p.flatMap(q => q[1].map(a => a[1]))); };

  // 달마다 해가 난 비율: 평년 일조시간 / 해가 떠 있는 시간
  const share = {}; function clear(city) { if (share[city]) return share[city]; const up = Array(12).fill(0); for (let n = 1; n <= 365; n++) { const m = md(n)[0]; for (let t = 240; t < 1260; t += 10) if (S.sun(S.at(YEAR, 0, n, t + 5), ...CITY[city]).alt > 0) up[m] += 1 / 6; } return share[city] = up.map((u, m) => NORMALS[city][m] / u); }
  // 한 해 그림: 칸마다 해가 드는지와 얼마나 깊이 드는지
  let grid = null, suns = null, sunsOf = '';
  function year(r) {
    const nT = (T1 - T0) / STEP; if (sunsOf !== v.city) { sunsOf = v.city; suns = []; for (let n = 1; n <= 365; n++) for (let j = 0; j < nT; j++) suns.push(sunAt(n, T0 + j * STEP + STEP / 2)); }
    const c = document.createElement('canvas'), x = c.getContext('2d'), im = x.createImageData(365, nT); c.width = 365; c.height = nT; let sum = 0, real = 0; const pc = clear(v.city), days = new Uint8Array(366);
    for (let i = 0; i < 365; i++) for (let j = 0; j < nT; j++) {
      const s = suns[i * nT + j], on = s.alt > 0 && S.lit(r, s) >= S.MIN; let q = s.alt <= 0 ? [22, 37, 48] : [96, 130, 148];
      if (on) { sum += STEP; real += STEP * pc[md(i + 1)[0]]; days[i] = 1; const k = Math.min(1, reach(r, s) / Math.min(r.d, 5)); q = [255, Math.round(232 - 92 * k), Math.round(150 - 128 * k)]; }
      im.data.set([...q, 255], ((nT - 1 - j) * 365 + i) * 4);
    }
    x.putImageData(im, 0, 0); grid = c; const m = $('map'), b = m.getBoundingClientRect(), k = devicePixelRatio || 1; m.width = Math.round(b.width * k); m.height = Math.round(b.height * k); const g = m.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, m.width, m.height);
    const none = 365 - days.reduce((a, b) => a + b, 0); window.__year = { hours: sum / 60, none, real: real / 60 }; const best = pc.indexOf(Math.max(...pc)), low = pc.indexOf(Math.min(...pc)); $('usual').textContent = sum ? `보통 날씨라면 ${Math.round(real / 60).toLocaleString('ko')}시간쯤입니다. ${v.city}에서 해가 가장 잘 나는 달은 ${best + 1}월(${Math.round(pc[best] * 100)}%), 가장 안 나는 달은 ${low + 1}월(${Math.round(pc[low] * 100)}%)입니다.` : '';
    $('yearSay').textContent = sum ? `늘 맑다면 한 해에 ${Math.round(sum / 60).toLocaleString('ko')}시간. ${none ? `해가 전혀 들지 않는 날은 ${none}일입니다` : '하루도 빠짐없이 듭니다'}` : '이 창으로는 한 해 내내 해가 들지 않습니다';
  }
  function pin() { const m = $('map'); $('pin').style.left = m.offsetLeft + m.offsetWidth * (v.n - .5) / 365 + 'px'; $('pin').style.top = m.offsetTop + m.offsetHeight * (1 - (clamp(v.t, T0, T1) - T0) / (T1 - T0)) + 'px'; }
  function axis() {
    const m = $('map'); $('hours').innerHTML = [6, 9, 12, 15, 18].map(h => `<span style="top:${m.offsetTop + m.offsetHeight * (1 - (h * 60 - T0) / (T1 - T0))}px">${h === 12 ? '정오' : (h < 12 ? '오전' : '오후') + h % 12}</span>`).join('');
    const few = m.offsetWidth < 560; $('months').innerHTML = [...Array(12).keys()].filter(i => !few || i % 2 === 0).map(i => `<span style="left:${m.offsetLeft + m.offsetWidth * (Date.UTC(YEAR, i, 1) - Date.UTC(YEAR, 0, 1)) / 864e5 / 365}px">${i + 1}월</span>`).join('');
  }
  const MARK = [['동지', 11, 22], ['춘분', 2, 20], ['하지', 5, 21], ['추분', 8, 23]].map(([k, m, d]) => [k, Math.round((Date.UTC(YEAR, m, d) - Date.UTC(YEAR, 0, 0)) / 864e5)]);
  const spans = (r, n) => S.spans(r, ...CITY[v.city], YEAR, 0, n), total = a => a.reduce((x, [p, q]) => x + q - p, 0);
  function seasons(r) {
    $('rows').innerHTML = MARK.map(([k, n]) => { const a = spans(r, n), [m, d] = md(n); let deep = 0; for (const [p, q] of a) for (let t = p; t < q; t += 10) deep = Math.max(deep, reach(r, sunAt(n, t)));
      return `<div class="row"><b>${k} ${m + 1}/${d}</b><div class="bar" role="img" aria-label="${a.map(q => q.map(clock).join('부터 ')).join(', ') || '들지 않음'}">${a.map(([p, q]) => `<i style="left:${(p - T0) / 9.6}%;width:${(q - p) / 9.6}%"></i>`).join('')}<em style="left:50%" title="정오"></em></div><span>${a.length ? `${dur(total(a))}, ${!deep ? '옆 창으로만' : deep >= r.d - .01 ? '맞은편 벽까지' : `안쪽 ${deep.toFixed(1)}m까지`}` : '들지 않습니다'}</span></div>`; }).join('') + '<p class="hint">막대는 오전 4시부터 오후 8시까지이고 가운데 선이 정오입니다. 깊이는 그날 가장 깊이 들 때입니다.</p>';
  }
  // 담아 둔 집들. 같은 해 위치로 한 해와 동지, 하지의 시간을 센다
  const HK = 'room-sun-homes-1', KEYS = Object.keys(base); let homes = []; try { const o = JSON.parse(localStorage.getItem(HK)); if (Array.isArray(o)) homes = o.filter(h => h && typeof h.name === 'string' && h.v && CITY[h.v.city] && KEYS.every(k => typeof h.v[k] === typeof base[k])).slice(0, 6); } catch { }
  const sums = {}; function sum(q) { const key = JSON.stringify(q); if (sums[key]) return sums[key]; const r = room(q), C = CITY[q.city], h = n => total(S.spans(r, ...C, YEAR, 0, n)) / 60; let y = 0; for (let n = 3; n <= 365; n += 5) y += total(S.spans(r, ...C, YEAR, 0, n, 10)) / 60 * 5; return sums[key] = { year: y, win: h(MARK[0][1]), sum: h(MARK[2][1]) }; }
  const only = () => Object.fromEntries(KEYS.map(k => [k, v[k]])), escape = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  function compare() {
    const L = [['지금 적은 방', only()], ...homes.map(h => [h.name, h.v])].map(([n, q]) => [n, q, sum(q)]), mx = [Math.max(1, ...L.map(l => l[2].win)), Math.max(1, ...L.map(l => l[2].sum)), Math.max(1, ...L.map(l => l[2].year))]; if (!homes.length) { $('homeList').innerHTML = ''; return; }
    $('homeList').innerHTML = L.map(([n, q, s], i) => `<div class="home"><b>${escape(n)}</b><dl>${[['동지 하루', s.win, mx[0], dur(s.win * 60)], ['하지 하루', s.sum, mx[1], dur(s.sum * 60)], ['한 해', s.year, mx[2], `${(Math.round(s.year / 10) * 10).toLocaleString('ko')}시간쯤`]].map(([k, a, b, t]) => `<dt>${k}</dt><dd class="bar"><i style="left:0;width:${a / b * 100}%"></i></dd><dd>${t}</dd>`).join('')}</dl><div class="go">${i ? `<button type="button" data-open="${i - 1}">열기</button><button type="button" data-drop="${i - 1}" aria-label="${escape(n)} 빼기">빼기</button>` : ''}</div></div>`).join('');
  }
  // 재는 값마다 흔히 틀릴 만큼 더하고 빼 보아 한 해 시간의 변화가 큰 순서로 보인다
  let careJob = 0; const ERR = [['face', 5, '창 방향', '5도'], ['bdist', .1, '앞 건물 거리', '10%'], ['bfloors', 1, '앞 건물 층수', '한 층'], ['bw', .1, '앞 건물 너비', '10%'], ['bshift', 2, '앞 건물 좌우 자리', '2m'], ['eout', .2, '처마 길이', '20cm'], ['eup', .1, '처마 높이', '10cm'], ['top', .1, '창 위 높이', '10cm'], ['sill', .1, '창 아래 높이', '10cm'], ['ww', .1, '창 너비', '10cm']];
  function care() {
    const me = ++careJob; setTimeout(() => { if (me !== careJob) return; const q = only(), y0 = sum(q).year; if (!y0) { $('care').hidden = true; return; } $('care').hidden = false;
      const L = ERR.filter(([k]) => !(k[0] === 'b' && !v.hasBlock) && !(k[0] === 'e' && !v.eout)).map(([k, d, n, t]) => { const step = k === 'bdist' || k === 'bw' ? v[k] * d : d, D = [-1, 1].map(s => { const o = { ...q, [k]: k === 'face' ? (q.face + s * step + 360) % 360 : Math.max(k === 'bfloors' ? 1 : k === 'bshift' ? -999 : 0, q[k] + s * step) }; return Math.abs(sum(o).year - y0); }); return [n, t, Math.max(...D)]; }).sort((a, b) => b[2] - a[2]).slice(0, 5), mx = Math.max(1, L[0][2]);
      $('careSay').textContent = L[0][2] < y0 * .01 ? '조금씩 틀려도 결과는 거의 같습니다' : `가장 정확히 재야 할 값은 ${L[0][0]}입니다`; $('careRows').innerHTML = L.map(([n, t, d]) => `<div><span>${n} ${t} 틀리면</span><span class="bar"><i style="left:0;width:${d / mx * 100}%"></i></span><b>${Math.round(d).toLocaleString('ko')}시간</b></div>`).join(''); window.__care = L.map(l => [l[0], Math.round(l[2])]); }, 250);
  }
  const keepHomes = () => { try { localStorage.setItem(HK, JSON.stringify(homes)); } catch { } compare(); };
  $('saveHome').onclick = () => { if (homes.length >= 6) return $('homesHint').textContent = '여섯 집까지 담을 수 있습니다. 하나를 빼고 담아 주십시오.'; homes.push({ name: $('homeName').value.trim() || `${homes.length + 1}번 집`, v: only() }); $('homeName').value = ''; keepHomes(); };
  $('homeList').onclick = e => { const { open: o, drop: d } = e.target.dataset; if (d !== undefined) { homes.splice(+d, 1); keepHomes(); } if (o !== undefined) { v = { ...v, ...homes[+o].v }; if (v.eout > 0 || v.side2) $('more').open = true; form(); need(3); scrollTo({ top: 0 }); } };
  function moment(r) {
    const s = sunAt(v.n, v.t), o = S.open(r, s), [m, d] = md(v.n); scene(r, s); pin();
    const why = s.alt <= 0 ? '해가 떠 있지 않습니다' : o.frac < S.MIN && S.lit(r, s) >= S.MIN ? '옆 창으로 들어옵니다' : !o.q ? '해가 창 뒤쪽에 있습니다' : o.frac >= S.MIN ? (reach(r, s) >= r.d - .01 ? '맞은편 벽까지 들어옵니다' : `안쪽 ${reach(r, s).toFixed(1)}m까지 들어옵니다`) : v.hasBlock && S.open({ ...r, block: null }, s).frac >= S.MIN ? '앞 건물에 가렸습니다' : v.eout > 0 && S.open({ ...r, eave: null }, s).frac >= S.MIN ? '창 위 처마에 가렸습니다' : '비스듬해서 들지 않습니다';
    const hm = heatMap(r), hi = Math.min(NX - 1, Math.floor(v.sx * NX)), hj = Math.min(NY - 1, Math.floor(v.sy * NY)), mins = hm[hj * NX + hi], top = Math.max(...hm); $('spot').textContent = `파란 핀 자리에는 ${mins ? `하루 ${dur(mins)} 듭니다` : '이날 해가 들지 않습니다'}${top > mins + 14 ? `. 가장 오래 드는 자리는 ${dur(top)}` : top ? '. 이 방에서 가장 오래 드는 자리입니다' : ''}`; $('heat').setAttribute('aria-pressed', v.heat);
    $('now').textContent = `${clock(v.t)}, ${why}`; $('time').setAttribute('aria-valuetext', clock(v.t)); $('day').textContent = `${m + 1}월 ${d}일`; $('date').setAttribute('aria-valuetext', $('day').textContent);
  }
  function daily(r) { const a = spans(r, v.n), [m, d] = md(v.n), when = v.n === today ? '오늘' : `${m + 1}월 ${d}일`; $('say').textContent = a.length ? `${when} 이 방에는 ${a.map(([p, q]) => `${clock(p)}부터 ${clock(q)}까지`).join(', ')} 해가 듭니다` : `${when} 이 방에는 해가 들지 않습니다`; document.querySelectorAll('#jump button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === v.n)); return a; }
  function form() {
    for (const k of NUM) if (document.activeElement !== $(k)) $(k).value = v[k]; $('city').value = v.city; $('side2').value = v.side2; document.querySelectorAll('.two').forEach(e => e.hidden = !v.side2); $('face').value = v.face; $('faceOut').textContent = `${dirName(v.face)}쪽 ${v.face}°`; $('hasBlock').checked = v.hasBlock; $('blockBox').hidden = $('bhint').hidden = !v.hasBlock; $('blockBox').style.display = v.hasBlock ? '' : 'none';
    $('time').value = v.t; $('date').value = v.n; document.querySelectorAll('#dirs button').forEach((b, i) => b.setAttribute('aria-pressed', Math.round(v.face / 45) % 8 === i));
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { } };
  let want = 0; const need = k => { if (!want) requestAnimationFrame(() => { const w = want; want = 0; const r = room(); if (w > 1) daily(r); moment(r); if (w > 2) { year(r); seasons(r); compare(); care(); axis(); pin(); } save(); window.__ready = (window.__ready || 0) + 1; }); want = Math.max(want, k); };
  const stop = () => { clearInterval(timer); timer = 0; $('play').setAttribute('aria-pressed', 'false'); $('play').textContent = '하루 보기'; };

  $('dirs').innerHTML = DIR.map((d, i) => `<button type="button" data-i="${i}">${d}</button>`).join(''); $('city').innerHTML = Object.keys(CITY).map(c => `<option>${c}</option>`).join('');
  $('jump').innerHTML = [['오늘', today], ...MARK].map(([k, n]) => `<button type="button" data-n="${n}">${k}</button>`).join('');
  $('dirs').onclick = e => { const i = e.target.dataset.i; if (i) { v.face = i * 45; form(); need(3); } };
  $('jump').onclick = e => { const n = +e.target.dataset.n; if (n) { v.n = n; form(); need(2); } };
  let later = 0; $('face').oninput = e => { v.face = +e.target.value; form(); need(2); clearTimeout(later); later = setTimeout(() => need(3), 140); }; $('city').onchange = e => { v.city = e.target.value; need(3); }; $('side2').onchange = e => { v.side2 = e.target.value; fix(); form(); need(3); }; $('hasBlock').onchange = e => { v.hasBlock = e.target.checked; form(); need(3); };
  $('time').oninput = e => { stop(); v.t = +e.target.value; need(1); }; $('date').oninput = e => { v.n = +e.target.value; need(2); };
  // 다 적고 나서 반영한다. 비우면 앞의 값으로 돌아간다
  $('form').addEventListener('change', e => { const k = e.target.id; if (!NUM.includes(k)) return; const n = parseFloat(e.target.value); if (isFinite(n)) v[k] = n; fix(); for (const q of NUM) $(q).value = v[q]; need(3); });
  $('form').onsubmit = e => e.preventDefault(); $('reset').onclick = () => { v = { ...v, ...base }; form(); need(3); };
  $('play').onclick = () => { if (timer) return stop(); const a = []; for (let t = T0; t <= T1; t += 5) if (sunAt(v.n, t).alt > 0) a.push(t); const end = a.at(-1); if (v.t >= end || v.t < a[0]) v.t = a[0]; $('play').setAttribute('aria-pressed', 'true'); $('play').textContent = '멈추기'; timer = setInterval(() => { v.t += 5; if (v.t >= end) { v.t = end; stop(); } $('time').value = v.t; need(1); }, 60); };
  $('nowBtn').onclick = () => { const d = new Date(); v.n = Math.min(365, doy(d)); v.t = clamp(Math.round((d.getHours() * 60 + d.getMinutes()) / 5) * 5, T0, T1); stop(); form(); need(2); $('found').textContent = `${clock(v.t)}으로 맞췄습니다`; };
  $('find').onclick = () => { const m = [parseFloat($('mx').value), parseFloat($('my').value)], s = sunAt(v.n, v.t), say = t => { $('found').textContent = t; }; if (!m.every(isFinite)) return say('두 칸을 모두 적어 주십시오'); if (s.alt < 3) return say(`${clock(v.t)}에는 해가 너무 낮거나 떠 있지 않습니다. 날짜와 시각을 확인해 주십시오`); if (m[1] < .15 || v.sill < .15) return say('빛 자국이 창 벽에 너무 붙어 있어 각도를 알 수 없습니다. 해가 더 낮은 때에 다시 재십시오');
    const o = S.faceFrom(room(), s, m); if (!o || o.gap > .4) return say(`잰 자리와 맞는 각도가 없습니다. 이 시각에는 창 벽에서 ${o ? o.at[1].toFixed(1) : '?'}m쯤에 생겨야 합니다. 창 아래 높이와 시각을 확인해 주십시오`); const was = v.face; v.face = Math.round(o.face) % 360; form(); need(3); say(`창은 ${v.face}도를 봅니다(전에 적은 값 ${was}도). ${o.gap > .12 ? `잰 자리와 ${Math.round(o.gap * 100)}cm 어긋나니 한 번 더 재어 보십시오` : `잰 자리와 ${Math.round(o.gap * 100)}cm 안에서 맞습니다`}`); };
  $('heat').onclick = () => { v.heat = !v.heat; need(1); };
  // 그림에서 누른 곳을 바닥 자리로 되돌린다
  $('scene').onclick = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('scene').getScreenCTM().inverse()), { W, base: hz, f, back, cx, cz, r } = view, q = (p.y - hz) / cz; if (q <= f / (back + r.d)) return; const y = back + r.d - f / q, x = (p.x - W / 2) / q + cx; v.sx = clamp(x / r.w, .01, .99); v.sy = clamp(y / r.d, .01, .99); need(1); };
  $('scene').onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); v.sx = clamp(v.sx + d[0] / NX, .01, .99); v.sy = clamp(v.sy + d[1] / NY, .01, .99); need(1); };
  $('map').onclick = e => { const b = e.target.getBoundingClientRect(); stop(); v.n = clamp(Math.ceil((e.clientX - b.left) / b.width * 365), 1, 365); v.t = Math.round((T1 - (e.clientY - b.top) / b.height * (T1 - T0)) / 5) * 5; form(); need(2); };
  const ro = new ResizeObserver(() => { if (grid) need(3); }); ro.observe($('mapBox'));
  if (v.eout > 0 || v.side2) $('more').open = true;
  fix(); if (first) { const a = spans(room(), v.n); if (a.length) { const [p, q] = a.sort((x, y) => y[1] - y[0] - x[1] + x[0])[0]; v.t = Math.round((p + q) / 10) * 5; } } form(); need(3); window.__v = () => ({ ...v });
}
