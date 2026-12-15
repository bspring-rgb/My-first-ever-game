// graphics.js - draws the stadium and the players
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const BASE_SPOTS = [[0, 0], [64, 64], [0, 127], [-64, 64], [0, 0]];
const BAT_CAM = { h: 12, d: 24, f: 800, hor: 230 };
const FIELD_CAM = { h: 200, d: 170, f: 560, hor: 40 };
let cam = BAT_CAM;
let SKY = ['#060a1f', '#2b3a73'];
let gearFor = () => null;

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

// turn a spot on the field into a spot on the screen
function project(x, z, y = 0) {
  const s = cam.f / (z + cam.d);
  return { x: 240 + x * s, y: cam.hor + (cam.h - y) * s, s };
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
const ring = (cx, cz, r) => Array.from({ length: 24 }, (_, i) =>
  project(cx + Math.cos(i / 24 * Math.PI * 2) * r, cz + Math.sin(i / 24 * Math.PI * 2) * r));

function drawField() {
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, SKY[0]); sky.addColorStop(1, SKY[1]);
  box(0, 0, 480, 720, sky);
  const wall = [], top = [], stands = [];
  for (let a = -75; a <= 75; a += 5) {
    const x = Math.sin(a * Math.PI / 180) * 330, z = Math.cos(a * Math.PI / 180) * 330;
    wall.push(project(x, z)); top.push(project(x, z, 12)); stands.push(project(x, z, 65));
  }
  // light towers
  [60, 420].forEach(x => {
    box(x - 3, 75, 6, 180, '#4b557f');
    for (let i = 0; i < 8; i++) circle(x - 18 + (i % 4) * 12, 70 + Math.floor(i / 4) * 11, 5, '#fff8d6');
  });
  shape([...stands, ...top.slice().reverse()], '#3b4368');
  const colors = ['#ff8fa3', '#8fd3ff', '#ffd166', '#e8e8f0', '#9be38a'];
  for (let row = 1; row < 6; row++) top.forEach((p, i) => {
    if (i === top.length - 1) return;
    for (let k = 0; k < 4; k++) {
      const q = top[i + 1], u = (k + (row % 2) * 0.5) / 4, v = row / 6;
      const upper = stands[i];
      circle(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u + (upper.y - p.y) * v, 2.4, colors[(i * 7 + k * 3 + row) % 5]);
    }
  });
  // grass
  const low = wall[0].y;
  shape([...wall, { x: 900, y: low }, { x: 900, y: 800 }, { x: -400, y: 800 }, { x: -400, y: low }], '#2a8a58');
  for (let z = 0; z < 320; z += 40) {
    const a = project(0, z + 20).y, b = project(0, z).y;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, a, 480, b - a);
  }
  shape([...wall, ...top.slice().reverse()], '#14452f');
  line(top.map(p => [p.x, p.y]), 2, '#ffd166');
  // infield dirt, grass diamond, mound, plate
  shape([project(0, -12), project(92, 80), project(62, 140), project(0, 162), project(-62, 140), project(-92, 80)], '#b07a4f');
  shape([project(0, 17), project(48, 64), project(0, 111), project(-48, 64)], '#2f9460');
  shape(ring(0, 60, 9), '#b07a4f');
  shape(ring(0, 0, 13), '#b07a4f');
  [1, -1].forEach(side => {
    const a = project(0, 0), b = project(side * 233, 233);
    line([[a.x, a.y], [b.x, b.y]], 2, '#f4f4f4');
  });
  [1, 2, 3].forEach(i => {
    const [x, z] = BASE_SPOTS[i];
    shape([project(x, z - 3), project(x + 3, z), project(x, z + 3), project(x - 3, z)], '#fff');
  });
  shape([project(-0.8, -0.8), project(0.8, -0.8), project(0.8, 0.2), project(0, 1), project(-0.8, 0.2)], '#fff');
}

const SKIN = ['#f1c9a0', '#d9a066', '#a86f45', '#6f4527'];

// draws a person. x,y = between the feet, s = pixels per foot
function person(x, y, s, shirt, pose = 'ready', k = 0, look = 0) {
  const P = (px, py) => [x + px * s, y - py * s];
  const gear = gearFor(shirt) || { bat: '#d9a867', glove: '#7a4a22', helmet: '', pants: '#e9e9ee' };
  const cap = gear.helmet || shirt;
  const skin = SKIN[look % 4];
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y, 1.5 * s, 0.35 * s, 0, 0, Math.PI * 2); ctx.fill();

  let hip = 2.9, lk = [-0.75, 1.55], lf = [-0.9, 0.1], rk = [0.75, 1.55], rf = [0.9, 0.1];
  let le = [-1.25, 3.55], lh = [-0.75, 2.75], re = [1.25, 3.55], rh = [0.75, 2.75];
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
  } else if (pose === 'bat') {
    lf = [-1.3, 0.1]; rf = [1.3, 0.1]; lk = [-1, 1.5]; rk = [1, 1.5];
    le = [-0.5, 3.7]; lh = k ? [1.6, 3.4] : [-0.9, 4.4]; re = [0.9, 3.5]; rh = k ? [1.7, 3.5] : [-0.8, 4.6];
  } else if (pose === 'crouch') {
    hip = 1.6; lk = [-1.3, 1.5]; rk = [1.3, 1.5]; le = [-1.1, 2.3]; lh = [-0.2, 2.6]; re = [1, 2.2]; rh = [0.8, 1.4];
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
    const end = k ? P(4, 2.9) : P(-1.9, 7);
    line([P(...rh), end], 0.2 * s, gear.bat);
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
