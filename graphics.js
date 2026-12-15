// graphics.js - the camera, the stadium and the people
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const BASE_SPOTS = [[0, 0], [64, 64], [0, 127], [-64, 64], [0, 0]];

// Cameras. h = height in feet, d = distance, f = zoom, hor = horizon line on the screen,
// x = sideways shift, dir = 1 looks out at the field, -1 looks back at home plate.
const CAMS = {
  bat:   { h: 8.5, d: 15, f: 600, hor: 150, x: 0, dir: 1 },    // behind the catcher
  pitch: { h: 14, d: 95, f: 640, hor: 110, x: 0, dir: -1 },      // behind the pitcher
  field: { h: 200, d: 170, f: 560, hor: 40, x: 0, dir: 1 },      // wide view of the field
  end:   { h: 70, d: 90, f: 640, hor: 120, x: 0, dir: 1 },       // after the last out
};
const SCALE = 600 / 15;     // pixels per foot at home plate in the batting camera
let cam = Object.assign({}, CAMS.bat);
let camFade = 0, crowdEnergy = 0, hitFlash = null, mittPop = 0, SKY = ['#060a1f', '#2b3a73'];
let gearFor = () => null;

function projectIn(c, x, z, y = 0) {
  const s = c.f / Math.max(1, c.dir * z + c.d);
  return { x: 240 + c.dir * (x - c.x) * s, y: c.hor + (c.h - y) * s, s };
}
const project = (x, z, y = 0) => projectIn(cam, x, z, y);

// ease the camera toward where it should be; changing direction fades through dark
function updateCam(dt) {
  const t = camTarget();
  if ((t.dir || 1) !== cam.dir) {
    camFade = Math.min(1, camFade + dt / 200);
    if (camFade >= 1) Object.assign(cam, t);
  } else {
    camFade = Math.max(0, camFade - dt / 200);
    const k = 1 - Math.exp(-dt / 160);
    for (const key of ['h', 'd', 'f', 'hor', 'x']) cam[key] += (t[key] - cam[key]) * k;
  }
  crowdEnergy = Math.max(0, crowdEnergy - dt / 2500);
  mittPop = Math.max(0, mittPop - dt / 250);
  if (hitFlash && (hitFlash.t -= dt / 1000) <= 0) hitFlash = null;
}

function circle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function text(str, x, y, size, color = '#fff', align = 'center') {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}
function box(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function rr(x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function shape(points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
}
function line(points, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
  ctx.stroke();
}
const ring = (cx, cz, r) => Array.from({ length: 28 }, (_, i) =>
  project(cx + Math.cos(i / 28 * Math.PI * 2) * r, cz + Math.sin(i / 28 * Math.PI * 2) * r));
const quad = (x1, z1, x2, z2, y = 0) => [project(x1, z1, y), project(x2, z1, y), project(x2, z2, y), project(x1, z2, y)];

// little specks of dirt so the infield is not one flat color
const DIRT = (() => {
  let a = 12345;
  const r = () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296;
  return Array.from({ length: 260 }, () => ({ x: (r() - 0.5) * 190, z: r() * 160 - 12, dark: r() < 0.5 }))
    .filter(p => Math.abs(p.x) + Math.abs(p.z - 70) < 96);
})();
const STARS = Array.from({ length: 45 }, (_, i) => [(i * 137) % 480, (i * 71) % 170 + 4, i % 3 ? 1 : 1.8]);

function drawLights(t) {
  [60, 420].forEach((x, i) => {
    box(x - 3, 78, 6, 150, '#3d4670');
    const flick = 0.9 + Math.sin(t * 7 + i * 3) * 0.04 + crowdEnergy * 0.1;
    const g = ctx.createRadialGradient(x, 70, 2, x, 70, 80);
    g.addColorStop(0, `rgba(255,248,214,${0.85 * flick})`); g.addColorStop(1, 'rgba(255,248,214,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 80, 0, 160, 150);
    for (let k = 0; k < 8; k++) circle(x - 18 + (k % 4) * 12, 64 + Math.floor(k / 4) * 11, 5, '#fffbe6');
  });
}

function drawStands(back, R, t) {
  const wall = [], top = [], stands = [];
  for (let a = -75; a <= 75; a += 5) {
    const rad = a * Math.PI / 180, x = Math.sin(rad) * R, z = Math.cos(rad) * R * (back ? -1 : 1);
    wall.push(project(x, z)); top.push(project(x, z, 12)); stands.push(project(x, z, back ? 42 : 65));
  }
  shape([...stands, ...top.slice().reverse()], '#3b4368');
  const colors = ['#ff8fa3', '#8fd3ff', '#ffd166', '#e8e8f0', '#9be38a'], amp = 0.7 + crowdEnergy * 3.2;
  for (let row = 1; row < 6; row++) for (let i = 0; i < top.length - 1; i++) {
    const p = top[i], q = top[i + 1], up = stands[i], r = Math.max(1.3, Math.min(3, p.s * 1.4));
    for (let k = 0; k < 4; k++) {
      const u = (k + (row % 2) * 0.5) / 4, v = row / 6;
      const bob = Math.sin(t * 5 + i * 1.7 + k * 2.3 + row * 0.9) * amp * Math.min(1, p.s);
      circle(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u + (up.y - p.y) * v + bob, r, colors[(i * 7 + k * 3 + row) % 5]);
    }
  }
  return { wall, top };
}

function drawField() {
  const t = performance.now() / 1000, back = cam.dir < 0;
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, SKY[0]); sky.addColorStop(1, SKY[1]);
  box(0, 0, 480, 720, sky);
  if (SKY[0] === '#060a1f') STARS.forEach(([x, y, r]) => circle(x, y, r * (0.6 + 0.4 * Math.sin(t * 2 + x)), 'rgba(200,210,255,0.7)'));
  drawLights(t);
  const R = back ? 120 : 330;
  const { wall, top } = drawStands(back, R, t);
  shape([...wall, ...top.slice().reverse()], '#14452f');
  line(top.map(p => [p.x, p.y]), 2, '#ffd166');
  if (!back) {   // the big scoreboard on the outfield wall
    shape([project(-34, R - 1, 3), project(34, R - 1, 3), project(34, R - 1, 10.5), project(-34, R - 1, 10.5)], '#0b1220');
    for (let i = 0; i < 9; i++) shape([project(-32 + i * 7.2, R - 1.2, 4), project(-27 + i * 7.2, R - 1.2, 4), project(-27 + i * 7.2, R - 1.2, 9.5), project(-32 + i * 7.2, R - 1.2, 9.5)],
      i === 8 ? '#ffd166' : `rgba(143,211,255,${0.35 + 0.25 * Math.sin(t * 2 + i)})`);
  }

  // grass
  const first = wall[0], last = wall[wall.length - 1];
  const ground = [...wall, { x: last.x, y: 800 }, { x: first.x, y: 800 }];
  ctx.save();
  ctx.beginPath(); ground.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
  const g = ctx.createLinearGradient(0, 180, 0, 720);
  g.addColorStop(0, '#1d6e47'); g.addColorStop(1, '#34a063');
  box(0, 0, 480, 720, g);
  const z0 = back ? -140 : -10, z1 = back ? 70 : 340;
  for (let z = z0, i = 0; z < z1; z += 20, i++) if (i % 2) shape(quad(-450, z, 450, z + 20), 'rgba(0,0,0,0.075)');
  if (!back) {   // warning track along the wall
    const inner = [];
    for (let a = -75; a <= 75; a += 5) { const rad = a * Math.PI / 180; inner.push(project(Math.sin(rad) * (R - 16), Math.cos(rad) * (R - 16))); }
    shape([...wall, ...inner.slice().reverse()], '#9c6b43');
  }
  if (!back) {
    shape([project(0, -12), project(92, 80), project(62, 140), project(0, 162), project(-62, 140), project(-92, 80)], '#b07a4f');
    shape(ring(0, 0, 22), '#b07a4f');
  } else shape(ring(0, 0, 30), '#b07a4f');
  for (const p of DIRT) {
    if (back && Math.hypot(p.x, p.z) > 28) continue;
    const s = project(p.x, p.z);
    ctx.fillStyle = p.dark ? 'rgba(90,50,20,0.35)' : 'rgba(255,225,175,0.25)';
    ctx.fillRect(s.x, s.y, Math.max(1, s.s * 0.5), Math.max(1, s.s * 0.25));
  }
  if (!back) {   // the grass inside the diamond, mowed in stripes
    const inside = [project(0, 17), project(48, 64), project(0, 111), project(-48, 64)];
    shape(inside, '#2f9460');
    ctx.save();
    ctx.beginPath(); inside.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.clip();
    for (let z = 17, i = 0; z < 111; z += 9, i++) if (i % 2) shape(quad(-60, z, 60, z + 9), 'rgba(0,0,0,0.09)');
    ctx.restore();
  }
  // mound
  shape(ring(0, 60, 9), '#b07a4f');
  shape(ring(0, 60, 6.2), '#c28f62');
  shape(quad(-1.2, 59.8, 1.2, 60.4, 0.1), '#f4f4f4');
  // batter's boxes and chalk lines
  [[-6.2, -2.2], [2.2, 6.2]].forEach(([a, b]) => {
    const q = quad(a, -3, b, 3);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, q[0].s * 0.12);
    ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
  });
  const far = back ? 80 : 233;
  [1, -1].forEach(side => {
    const a = project(0, 0), b = project(side * far, far);
    line([[a.x, a.y], [b.x, b.y]], Math.max(1.5, a.s * 0.1), '#f4f4f4');
  });
  // bases and home plate (with a little shadow)
  [1, 2, 3].forEach(i => {
    const [x, z] = BASE_SPOTS[i];
    if (back && z > 70) return;
    shape(quad(x - 1.5 + 0.5, z - 1.5 - 0.5, x + 1.5 + 0.5, z + 1.5 - 0.5), 'rgba(0,0,0,0.3)');
    shape(quad(x - 1.5, z - 1.5, x + 1.5, z + 1.5, 0.4), '#fff');
    shape(quad(x - 1.5, z - 1.5, x + 1.5, z - 1.5 + 0.2, 0.2), '#c9ccd8');
  });
  const plate = [[-0.85, -0.85], [0.85, -0.85], [0.85, 0.3], [0, 1.1], [-0.85, 0.3]].map(([x, z]) => project(x, z, 0.1));
  shape(plate, '#fff');
  ctx.strokeStyle = '#c9ccd8'; ctx.lineWidth = 1;
  ctx.beginPath(); plate.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
  ctx.restore();
}

// ---------- people ----------
const SKIN = ['#f1c9a0', '#d9a066', '#a86f45', '#6f4527'];

// draws a person. x,y = between the feet, s = pixels per foot
function person(x, y, s, shirt, pose = 'ready', k = 0, look = 0) {
  const skin = SKIN[look % 4];
  const gear = gearFor(shirt) || { bat: '#d9a867', glove: '#7a4a22', helmet: '', pants: '#e9e9ee' };
  const cap = gear.helmet || shirt;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, (pose === 'slide' ? 3 : 1.5) * s, 0.35 * s, 0, 0, Math.PI * 2); ctx.fill();
  if (pose === 'slide') return slide(x, y, s, shirt, k, skin, gear, cap);
  if (pose === 'cheer') y -= Math.abs(Math.sin(k * 2)) * 0.9 * s;     // jumping for joy
  const P = (px, py) => [x + px * s, y - py * s];

  let hip = 2.9, lk = [-0.75, 1.55], lf = [-0.9, 0.1], rk = [0.75, 1.55], rf = [0.9, 0.1];
  let le = [-1.25, 3.55], lh = [-0.75, 2.75], re = [1.25, 3.55], rh = [0.75, 2.75];
  let batEnd = null;
  if (pose === 'run') {
    const a = Math.sin(k), b = Math.cos(k);
    lk = [-0.3 + a * 0.8, 1.6]; lf = [-0.3 + a * 1.3, 0.2 + Math.max(0, b) * 0.8];
    rk = [0.3 - a * 0.8, 1.6];  rf = [0.3 - a * 1.3, 0.2 + Math.max(0, -b) * 0.8];
    le = [-1, 3.6]; lh = [-0.8 - a, 3.6 - a * 0.5]; re = [1, 3.6]; rh = [0.8 + a, 3.6 + a * 0.5];
  } else if (pose === 'windup') {   // k: 0 to 1
    lk = [-1, 1.6 + k * 1.5]; lf = [-0.6, 0.1 + k * 1.5];
    re = [1.3 + k * 0.4, 4 + k]; rh = [1 + k, 3.6 + k * 2];
    le = [-1, 3.9]; lh = [0, 4];
  } else if (pose === 'throw') {
    lk = [-1.1, 1.4]; lf = [-1.6, 0.1]; rf = [1.3, 0.8];
    re = [0, 4]; rh = [-1.2, 2.8]; le = [-1.3, 3.5]; lh = [-0.9, 3.1];
  } else if (pose === 'bat') {      // k: 0 = ready, up to 1 = the swing
    const c = Math.max(0, Math.min(1, k)), mix = (a, b) => a + (b - a) * c;
    lf = [-1.3, 0.1]; rf = [1.3, 0.1]; lk = [-1, 1.5]; rk = [1, 1.5];
    le = [-0.5, 3.7]; lh = [mix(-0.9, 1.6), mix(4.4, 3.4)]; re = [0.9, 3.5]; rh = [mix(-0.8, 1.7), mix(4.6, 3.5)];
    batEnd = [mix(-1.9, 4.2), mix(7, 2.7)];
  } else if (pose === 'crouch') {
    hip = 1.6; lk = [-1.3, 1.5]; rk = [1.3, 1.5]; le = [-1.1, 2.3]; lh = [-0.2, 2.6]; re = [1, 2.2]; rh = [0.8, 1.4];
  } else if (pose === 'field') {    // scooping up a ground ball
    hip = 1.9; lk = [-1.3, 1.2]; rk = [1.3, 1.2]; lf = [-1.5, 0.1]; rf = [1.5, 0.1];
    le = [-0.9, 2.5]; lh = [-0.6, 0.8]; re = [0.9, 2.5]; rh = [0.6, 0.8];
  } else if (pose === 'catch') {    // reaching up for a fly ball
    le = [-1.1, 5.3]; lh = [-0.7, 7.1]; re = [1.1, 5.3]; rh = [0.8, 6.9];
  } else if (pose === 'cheer') {
    lk = [-0.9, 1.5]; rk = [0.9, 1.5]; le = [-1.8, 5.4]; lh = [-2.3, 7.4]; re = [1.8, 5.4]; rh = [2.3, 7.4];
  }
  const drop = hip - 2.9;
  le = [le[0], le[1] + drop * 0.5]; re = [re[0], re[1] + drop * 0.5];

  [[-0.38, lk, lf], [0.38, rk, rf]].forEach(([side, knee, foot]) => {
    line([P(side, hip), P(...knee)], 0.62 * s, gear.pants);
    line([P(...knee), P(...foot)], 0.46 * s, gear.pants);
    line([P((knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2), P(...foot)], 0.42 * s, shirt);
    line([P(foot[0] - 0.15, foot[1]), P(foot[0] + 0.3, foot[1])], 0.36 * s, '#1b1b22');
  });
  const sh = 4.7 + drop;
  shape([[-0.85, sh], [0.85, sh], [0.62, hip], [-0.62, hip]].map(p => ({ x: x + p[0] * s, y: y - p[1] * s })), shirt);
  line([P(-0.6, hip), P(0.6, hip)], 0.2 * s, '#1b1b22');
  [[-0.75, le, lh], [0.75, re, rh]].forEach(([side, elbow, hand]) => {
    line([P(side, sh - 0.15), P(...elbow)], 0.5 * s, shirt);
    line([P(...elbow), P(...hand)], 0.34 * s, skin);
    circle(...P(...hand), 0.2 * s, skin);
  });
  line([P(0, sh), P(0, sh + 0.4)], 0.4 * s, skin);
  circle(...P(0, sh + 0.75), 0.48 * s, skin);
  ctx.fillStyle = cap;
  ctx.beginPath(); ctx.arc(x, y - (sh + 0.85) * s, 0.53 * s, Math.PI, 0); ctx.fill();
  line([P(-0.2, sh + 0.9), P(0.75, sh + 0.9)], 0.16 * s, cap);
  if (pose !== 'bat' && pose !== 'run') circle(...P(...lh), 0.36 * s, gear.glove);
  if (pose === 'bat') {
    if (s > 15) text(String(2 + look), x, y - 3.5 * s, s * 0.9);
    const end = P(...batEnd), hand = P(...rh), mid = [hand[0] + (end[0] - hand[0]) * 0.45, hand[1] + (end[1] - hand[1]) * 0.45];
    line([hand, mid], 0.14 * s, gear.bat);
    line([mid, end], 0.3 * s, gear.bat);
    if (k > 0.1 && k < 0.9) { ctx.globalAlpha = 0.18; line([P(-1.9, 7), end], 0.3 * s, '#fff'); ctx.globalAlpha = 1; }   // swing trail
  }
}



// ---------- Moonlight Sluggers visual refresh ----------
// Add a richer broadcast-style stadium finish while preserving the
// original projection, player poses, and gameplay drawing API.
const _moonlightDrawField = drawField;
drawField = function () {
  _moonlightDrawField();

  // Soft stadium atmosphere and a dark broadcast fascia.
  const glow = ctx.createLinearGradient(0, 105, 0, 225);
  glow.addColorStop(0, 'rgba(7,13,35,0)');
  glow.addColorStop(0.55, 'rgba(7,13,35,.20)');
  glow.addColorStop(1, 'rgba(7,13,35,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 95, 480, 145);

  // Outfield wall panels with alternating team-color accents.
  for (let i = 0; i < 8; i++) {
    const x = 22 + i * 62;
    ctx.fillStyle = i % 2 ? 'rgba(10,30,49,.55)' : 'rgba(18,43,61,.58)';
    ctx.fillRect(x, 174 + (i % 2) * 3, 48, 15);
    ctx.fillStyle = i % 3 === 0 ? '#ffd166' : '#8fd3ff';
    ctx.fillRect(x + 5, 174 + (i % 2) * 3, 3, 15);
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.font = '800 6px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(['MOONLIGHT','SLUGGERS','ALL STAR','PLAY BALL'][i % 4], x + 27, 184 + (i % 2) * 3);
  }

  // Small roof lights and warm bloom make the park feel illuminated.
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const x = 36 + i * 51;
    const y = 92 + Math.sin(i * .8) * 5;
    const halo = ctx.createRadialGradient(x, y, 1, x, y, 17);
    halo.addColorStop(0, 'rgba(255,245,190,.32)');
    halo.addColorStop(1, 'rgba(255,245,190,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d1';
    ctx.beginPath(); ctx.roundRect(x - 4, y - 2, 8, 4, 2); ctx.fill();
  }
  ctx.restore();

  // Vignette gives the field a more finished, game-like frame.
  const shade = ctx.createRadialGradient(240, 360, 170, 240, 360, 520);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,5,20,.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 480, 720);
};

const _moonlightPerson = person;
person = function (x, y, s, shirt, pose = 'ready', k = 0, look = 0) {
  _moonlightPerson(x, y, s, shirt, pose, k, look);
  if (s < 8) return;

  ctx.save();
  // Crisp jersey piping and a subtle shoulder highlight.
  const top = y - 4.7 * s;
  const left = x - .76 * s;
  const width = 1.52 * s;
  ctx.strokeStyle = 'rgba(255,255,255,.48)';
  ctx.lineWidth = Math.max(1, .075 * s);
  ctx.beginPath();
  ctx.moveTo(left + .12 * s, top + .18 * s);
  ctx.lineTo(x - .58 * s, top + .55 * s);
  ctx.moveTo(x + .58 * s, top + .55 * s);
  ctx.lineTo(left + width - .12 * s, top + .18 * s);
  ctx.stroke();

  // Number panel and uniform center seam.
  if (s >= 13) {
    ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.font = '900 ' + Math.max(7, s * .58) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(2 + (look % 8)), x, y - 3.15 * s);
    ctx.strokeStyle = 'rgba(15,25,45,.28)';
    ctx.lineWidth = Math.max(1, s * .035);
    ctx.beginPath();
    ctx.moveTo(x, top + .25 * s);
    ctx.lineTo(x, y - 2.95 * s);
    ctx.stroke();
  }

  // Gloss on the helmet/cap and a tiny brim highlight.
  const headY = y - 5.45 * s;
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.beginPath();
  ctx.ellipse(x - .16 * s, headY - .04 * s, .20 * s, .10 * s, -.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.58)';
  ctx.lineWidth = Math.max(1, .06 * s);
  ctx.beginPath();
  ctx.moveTo(x - .18 * s, headY + .04 * s);
  ctx.lineTo(x + .38 * s, headY + .04 * s);
  ctx.stroke();

  // Bright sock bands and shoe shine make the silhouette read better.
  ctx.strokeStyle = 'rgba(255,255,255,.72)';
  ctx.lineWidth = Math.max(1, .08 * s);
  ctx.beginPath();
  ctx.moveTo(x - .62 * s, y - .72 * s);
  ctx.lineTo(x - .25 * s, y - .72 * s);
  ctx.moveTo(x + .25 * s, y - .72 * s);
  ctx.lineTo(x + .62 * s, y - .72 * s);
  ctx.stroke();
  ctx.restore();
};
// a runner sliding into a base, feet first
function slide(x, y, s, shirt, dir, skin, gear, cap) {
  const d = dir < 0 ? -1 : 1, P = (px, py) => [x + d * px * s, y - py * s];
  line([P(-1.2, 1.3), P(2.8, 0.6)], 0.55 * s, gear.pants);
  line([P(-1.2, 1.3), P(1.2, 2.0)], 0.5 * s, gear.pants);
  line([P(1.2, 2.0), P(0.5, 0.7)], 0.45 * s, gear.pants);
  line([P(-1.2, 1.4), P(-3.4, 2.3)], 1.5 * s, shirt);
  line([P(-3, 2.6), P(-3.3, 4.3)], 0.4 * s, skin);
  circle(...P(-4.1, 2.9), 0.5 * s, skin);
  circle(...P(-4.15, 3.2), 0.42 * s, cap);
  circle(...P(2.9, 0.6), 0.35 * s, '#1b1b22');
  ctx.globalAlpha = 0.35;
  [[2.6, 0.3], [3.4, 0.7], [4, 0.2]].forEach(([a, b]) => circle(...P(a, b), 0.6 * s, '#e0c090'));
  ctx.globalAlpha = 1;
}

// the catcher seen from behind, with his mitt up where the pitch is going
function catcherBack(x, y, s, shirt, mitt, pop) {
  const P = (px, py) => [x + px * s, y - py * s];
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y, 2.2 * s, 0.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  [-1, 1].forEach(sd => {
    line([P(sd * 0.7, 1.9), P(sd * 1.6, 1.25)], 0.8 * s, '#dfe1ea');
    line([P(sd * 1.6, 1.25), P(sd * 1.2, 0.25)], 0.7 * s, '#2a2f4a');
    line([P(sd * 1.0, 0.1), P(sd * 1.55, 0.1)], 0.42 * s, '#1b1b22');
  });
  shape([[-1.5, 3.9], [1.5, 3.9], [1.1, 1.8], [-1.1, 1.8]].map(p => ({ x: x + p[0] * s, y: y - p[1] * s })), shirt);
  line([P(-0.9, 3.7), P(0.9, 2.3)], 0.13 * s, 'rgba(0,0,0,0.35)');
  line([P(0.9, 3.7), P(-0.9, 2.3)], 0.13 * s, 'rgba(0,0,0,0.35)');
  line([P(-1.1, 1.9), P(1.1, 1.9)], 0.3 * s, '#1b1b22');
  circle(...P(0, 4.55), 0.62 * s, '#1c2347');
  line([P(-0.6, 4.4), P(0.6, 4.4)], 0.12 * s, '#0b0f26');
  const m = mitt || P(-0.5, 3.0);
  line([P(-1.3, 3.6), m], 0.55 * s, shirt);
  line([P(1.3, 3.6), P(1.0, 2.4)], 0.5 * s, shirt);
  circle(...P(1.0, 2.3), 0.25 * s, '#f1c9a0');
  circle(m[0], m[1], 0.75 * s, '#7a4a22');
  circle(m[0], m[1], 0.4 * s, '#93602f');
  if (pop > 0) {   // pop! the pitch hits the mitt
    ctx.strokeStyle = `rgba(255,255,255,${pop})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(m[0], m[1], (1 + (1 - pop) * 1.6) * s, 0, Math.PI * 2); ctx.stroke();
  }
}

// the baseball: white with red stitches and a short trail
let trail = [], ballShown = false;
function ballSprite(p, r) {
  ballShown = true;
  trail.push({ x: p.x, y: p.y, r });
  if (trail.length > 7) trail.shift();
  trail.forEach((q, i) => { ctx.globalAlpha = i / trail.length * 0.3; circle(q.x, q.y, q.r * 0.9, '#fff'); });
  ctx.globalAlpha = 1;
  circle(p.x, p.y, r, '#fff');
  if (r > 4) {
    ctx.strokeStyle = '#d33'; ctx.lineWidth = Math.max(1, r * 0.16);
    ctx.beginPath(); ctx.arc(p.x - r * 1.05, p.y, r * 0.9, -0.7, 0.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x + r * 1.05, p.y, r * 0.9, Math.PI - 0.7, Math.PI + 0.7); ctx.stroke();
  }
}

// a flash where the bat meets the ball
function drawImpact() {
  if (!hitFlash) return;
  const p = project(hitFlash.x, hitFlash.z, hitFlash.y), a = Math.min(1, hitFlash.t / 0.3), r = (1.2 - a) * 70 + 10;
  ctx.globalAlpha = a;
  for (let i = 0; i < 10; i++) {
    const ang = i / 10 * Math.PI * 2;
    line([[p.x + Math.cos(ang) * r * 0.4, p.y + Math.sin(ang) * r * 0.4], [p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r]], 3, '#fff3b0');
  }
  circle(p.x, p.y, r * 0.3, '#fff');
  ctx.globalAlpha = 1;
}
