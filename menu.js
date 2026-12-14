// menu.js - menus, buttons, saving, controls and drawing the screen
const ui = document.getElementById('ui');
const wrap = document.getElementById('wrap');
const SAVE_KEY = 'moonlight-sluggers';
let save = { name: 'Player', team: 'Comets', color: '#e8912d', coins: 0, xp: 0, wins: 0, losses: 0, innings: 9, level: 'Normal', sound: true };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY))); } catch (e) { /* no save yet */ }
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* saving is blocked */ } }
setSound(save.sound);

const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const playerLevel = () => Math.floor(save.xp / 200) + 1;
function overall() {
  const h = HOME_ROSTER.hitters.reduce((s, p) => s + (p.con + p.pow + p.spd + p.fld + p.arm) / 5, 0) / 9;
  const p = HOME_ROSTER.pitchers.reduce((s, q) => s + (q.velo + q.ctl + q.brk) / 3, 0) / 3;
  return Math.round((h * 9 + p) / 10);
}

function button(label, onClick, cls = '') {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = cls;
  // pointerdown so swings and throws are not delayed
  const act = () => { startAudio(); SFX.click(); onClick(); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); act(); });
  b.addEventListener('click', e => { if (e.detail === 0) act(); });
  return b;
}
function add(tag, cls, html = '') {
  const el = document.createElement(tag);
  el.className = cls; el.innerHTML = html;
  ui.appendChild(el);
  return el;
}

function mainMenu() {
  state = 'menu'; game = null; play = null; cam = BAT_CAM; ui.innerHTML = '';
  add('div', 'profile', `${escapeHtml(save.name)} &nbsp;·&nbsp; Level ${playerLevel()} &nbsp;·&nbsp; 🪙 ${save.coins}
    <div class="bar"><i style="width:${save.xp % 200 / 2}%"></i></div>
    <small>${save.xp % 200}/200 XP &nbsp;·&nbsp; Team rating ${overall()} &nbsp;·&nbsp; ${save.wins} W ${save.losses} L</small>`);
  const m = add('div', 'menu');
  m.append(button('PLAY GAME', pregame), button('HOW TO PLAY', howTo, 'blue'), button('SETTINGS', settings, 'blue'));
}

function howTo() {
  ui.innerHTML = '';
  const p = add('div', 'panel', `<h2>How to play</h2>
    <p><b>Batting:</b> move the yellow ring to where the ball will cross, then press SWING (or Space) as it arrives. On a computer you can also click.</p>
    <p><b>Contact swing</b> is easier to connect. <b>Power swing</b> is harder but hits farther.</p>
    <p><b>Pitching:</b> pick a pitch, tap a spot, then press THROW when the marker is in the middle. Mixing pitches fools batters.</p>
    <p><b>Fielding:</b> when your player has the ball, choose a base. Throw to second and then first for a double play.</p>`);
  p.appendChild(button('BACK', mainMenu));
}

function settings() {
  ui.innerHTML = '';
  const option = (v, now) => `<option ${v === now ? 'selected' : ''}>${v}</option>`;
  const p = add('div', 'panel', `<h2>Settings</h2>
    <label>Username<input id="name" maxlength="14" value="${escapeHtml(save.name)}"></label>
    <label>Team name<input id="team" maxlength="10" value="${escapeHtml(save.team)}"></label>
    <label>Team color<input id="color" type="color" value="${save.color}" style="height:44px"></label>
    <label>Innings<select id="innings">${option(9, save.innings)}${option(3, save.innings)}</select></label>
    <label>Difficulty<select id="level">${Object.keys(LEVELS).map(k => option(k, save.level)).join('')}</select></label>
    <label>Sound<select id="sound">${option('On', save.sound ? 'On' : 'Off')}${option('Off', save.sound ? 'On' : 'Off')}</select></label>`);
  const val = id => p.querySelector('#' + id).value;
  p.appendChild(button('SAVE', () => {
    Object.assign(save, { name: val('name').trim() || 'Player', team: val('team').trim() || 'Comets', color: val('color'),
      innings: Number(val('innings')), level: val('level'), sound: val('sound') === 'On' });
    setSound(save.sound); store(); mainMenu();
  }));
}

function pregame() {
  ui.innerHTML = '';
  const rows = HOME_ROSTER.hitters.map((p, i) => `<tr><td>${i + 1}</td><td style="text-align:left">${p.name}</td><td>${p.pos}</td><td>${p.con}</td><td>${p.pow}</td><td>${p.spd}</td><td>${p.fld}</td><td>${p.arm}</td></tr>`).join('');
  const p = add('div', 'panel', `<h2>Your lineup</h2>
    <table><tr><th>#</th><th>Name</th><th>Pos</th><th>Con</th><th>Pow</th><th>Spd</th><th>Fld</th><th>Arm</th></tr>${rows}</table>
    <label>Choose your starting pitcher</label>`);
  HOME_ROSTER.pitchers.forEach((q, i) => p.appendChild(button(`${q.name}  ·  Speed ${q.velo}  Control ${q.ctl}  Break ${q.brk}`, () => {
    myPitcher = i;
    newGame(save.innings, save.level);
  }, 'blue')));
  p.appendChild(button('BACK', mainMenu));
}

// buttons shown during a game
function showControls() {
  ui.innerHTML = '';
  if (!game || state === 'menu' || state === 'over') return;
  const quit = button('II', pause, 'quit');
  ui.appendChild(quit);
  const row = add('div', 'row');
  if (state === 'choose') {
    Object.keys(PITCHES).forEach(n => row.appendChild(button(n, () => { chosen = n; state = 'aim'; showControls(); }, 'blue')));
  } else if (state === 'aim') {
    row.appendChild(button('Change pitch', () => { state = 'choose'; showControls(); }, 'blue'));
  } else if (state === 'meter') {
    row.appendChild(button('THROW', releasePitch));
  } else if (!game.top && (state === 'ready' || state === 'pitch')) {
    for (const type of ['contact', 'power'])
      row.appendChild(button(type.toUpperCase(), () => { swingType = type; showControls(); }, 'blue' + (swingType === type ? ' on' : '')));
    row.appendChild(button('SWING', swing));
  } else if (state === 'live' && game.top && play.phase === 'held') {
    ['1ST', '2ND', '3RD', 'HOME'].forEach((n, i) => row.appendChild(button(n, () => throwTo(i + 1))));
  }
}

function pause() {
  const was = state;
  state = 'paused'; ui.innerHTML = '';
  const p = add('div', 'panel', '<h2>Paused</h2>');
  p.append(button('RESUME', () => { state = was; showControls(); }), button('QUIT GAME', mainMenu, 'blue'));
}

function endGame() {
  const [you, them] = game.score, won = you > them;
  const coins = 50 + you * 10 + (won ? 100 : 0), xp = 40 + game.hits[0] * 5 + game.homers * 15 + (won ? 60 : 0);
  save.coins += coins; save.xp += xp; save[won ? 'wins' : 'losses']++;
  store();
  state = 'over'; ui.innerHTML = '';
  won ? SFX.win() : SFX.lose();
  const count = Math.max(game.innings, game.inning);
  const head = Array.from({ length: count }, (_, i) => `<th>${i + 1}</th>`).join('');
  const line = (t, name) => `<tr><td><b>${name}</b></td>${Array.from({ length: count }, (_, i) => `<td>${game.line[t][i] ?? '-'}</td>`).join('')}<td><b>${game.score[t]}</b></td><td>${game.hits[t]}</td></tr>`;
  const p = add('div', 'panel', `<h2>${won ? 'YOU WIN!' : 'YOU LOSE'}</h2>
    <table><tr><th></th>${head}<th>R</th><th>H</th></tr>${line(1, 'Owls')}${line(0, escapeHtml(save.team))}</table>
    <p>Home runs: ${game.homers} &nbsp; Strikeouts thrown: ${game.strikeouts}</p>
    <p>+${coins} coins &nbsp; +${xp} XP</p>`);
  p.append(button('PLAY AGAIN', pregame), button('MAIN MENU', mainMenu, 'blue'));
}

// ---------- controls on the field ----------
function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * 480 / r.width, y: (e.clientY - r.top) * 720 / r.height };
}
const clampAim = p => ({ x: Math.max(140, Math.min(340, p.x)), y: Math.max(460, Math.min(645, p.y)) });
canvas.addEventListener('pointermove', e => { if (game && !game.top) aim = clampAim(toCanvas(e)); });
canvas.addEventListener('pointerdown', e => {
  startAudio();
  if (!game) return;
  const p = toCanvas(e);
  if (!game.top) {
    aim = clampAim(p);
    if (e.pointerType === 'mouse') swing();        // on phones, use the SWING button
  } else if (state === 'aim' && p.y > 440 && p.y < 645 && p.x > 130 && p.x < 350) {
    target = p; meter = 0; state = 'meter'; showControls();
  } else if (state === 'meter') releasePitch();
});
addEventListener('keydown', e => {
  if (e.code !== 'Space' || !game) return;
  e.preventDefault();
  if (state === 'meter') releasePitch(); else swing();
});

// ---------- drawing ----------
const teamColor = comets => comets ? save.color : '#2f62b8';

function drawPeople() {
  const fieldShirt = teamColor(game.top), runShirt = teamColor(!game.top);
  const wide = !!play, grow = wide ? 2.4 : 1, list = [];
  const put = (x, z, shirt, pose, k, look) => {
    const s = project(x, z);
    list.push({ y: s.y, go: () => person(s.x, s.y, s.s * grow, shirt, pose, k, look) });
  };
  Object.keys(POS_SPOT).forEach((pos, i) => {
    let [x, z] = POS_SPOT[pos], pose = pos === 'C' ? 'crouch' : 'ready', k = 0;
    if (!wide && pos === 'C') return;
    if (pos === 'P' && state === 'ready') { pose = 'windup'; k = 1 - Math.max(0, timer) / 1100; }
    if (pos === 'P' && state === 'pitch') pose = 'throw';
    if (play && pos === play.chaser && play.kind !== 'homer') {
      const u = Math.min(1, play.t / play.get);
      // a fielder that misses a fly ball stops short, then picks it up
      x += (play.x - x) * u; z += (play.z - z) * u;
      if (u < 1) { pose = 'run'; k = play.t * 14; } else if (play.phase === 'throw' && play.throw.t < 0.3) pose = 'throw';
    }
    put(x, z, fieldShirt, pose, k, i);
  });
  if (play) {
    play.runners.forEach((r, i) => {
      if (r.out || r.d >= 4) return;
      const n = Math.min(3, Math.floor(r.d)), u = r.d - n, a = BASE_SPOTS[n], b = BASE_SPOTS[n + 1];
      const running = r.d < r.goal && !(play.caught && play.t < play.get);
      put(a[0] + (b[0] - a[0]) * u - (r.d === 0 ? 4 : 0), a[1] + (b[1] - a[1]) * u, runShirt, running ? 'run' : 'ready', play.t * 14, i + 2);
    });
  } else {
    game.bases.forEach((r, i) => { if (r) put(BASE_SPOTS[i + 1][0] - 5, BASE_SPOTS[i + 1][1], runShirt, 'ready', 0, i + 2); });
    put(-3.1, 0, runShirt, 'bat', swingTime > 0 ? 1 : 0, 1);
  }
  list.sort((a, b) => a.y - b.y).forEach(o => o.go());
}

function drawBall() {
  let x, z, y;
  if (play.throw) {
    const u = Math.min(1, play.throw.t / play.throw.time), a = play.throw.from, b = play.throw.to;
    x = a[0] + (b[0] - a[0]) * u; z = a[1] + (b[1] - a[1]) * u; y = 5 + Math.sin(Math.PI * u) * 14;
  } else if (play.phase === 'flight') {
    const u = Math.min(1, play.t / Math.min(play.hang, play.get));
    x = play.x * u; z = play.z * u;
    y = play.kind === 'ground' ? 1 + Math.abs(Math.sin(u * 12)) * 4 * (1 - u)
      : 3 * (1 - u) + Math.sin(Math.PI * u) * (play.kind === 'line' ? 25 : 90);
  } else {
    if (play.kind === 'homer') return;
    [x, z] = play.at; y = 4;
  }
  const shadow = project(x, z), s = project(x, z, y);
  circle(shadow.x, shadow.y, 3, 'rgba(0,0,0,0.35)');
  circle(s.x, s.y, 5, '#fff');
}

function drawScoreboard() {
  box(0, 0, 480, 56, '#151c3d');
  text(save.team + ' ' + game.score[0], 12, 24, 17, '#ffd166', 'left');
  text('Owls ' + game.score[1], 12, 47, 17, '#8fd3ff', 'left');
  text((game.top ? '▲ ' : '▼ ') + game.inning, 165, 35, 20);
  text('B ' + game.balls + '  S ' + game.strikes + '  O ' + Math.min(3, game.outs + (play ? play.outs : 0)), 285, 35, 18);
  [[446, 30], [426, 14], [406, 30]].forEach(([x, y], i) => {
    ctx.save(); ctx.translate(x, y + 6); ctx.rotate(Math.PI / 4);
    box(-7, -7, 14, 14, game.bases[i] ? '#ffd166' : '#4a5280');
    ctx.restore();
  });
  const b = batter(), p = currentPitcher();
  box(0, 56, 480, 24, 'rgba(11,16,38,0.75)');
  text(`At bat: ${b.name} (CON ${b.con} POW ${b.pow})`, 8, 73, 12, '#fff', 'left');
  text(`P: ${p.name}`, 415, 73, 12, '#fff', 'right');
}

function hint(words) {
  box(40, 420, 400, 30, 'rgba(11,16,38,0.7)');
  text(words, 240, 441, 16);
}

function draw() {
  cam = play ? FIELD_CAM : BAT_CAM;
  drawField();
  if (!game) {
    const t = performance.now() / 1000;
    text('MOONLIGHT', 240, 190, 52, '#fdf3c4');
    text('SLUGGERS', 240, 245, 52, '#ffd166');
    person(70, 405 + Math.sin(t * 3) * 3, 22, teamColor(true), 'bat', Math.sin(t * 1.5) > 0.85 ? 1 : 0, 1);
    person(410, 405, 22, teamColor(false), 'windup', (Math.sin(t * 2) + 1) / 2, 2);
    person(240, 395, 18, teamColor(true), 'run', t * 8, 3);
    return;
  }
  drawPeople();
  drawScoreboard();
  if (play) {
    drawBall();
    if (play.call) text(play.call, 240, 130, 30, '#fdf3c4');
    if (game.top && play.phase === 'held') hint('Throw to which base?');
    return;
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ZONE.x, ZONE.y, ZONE.w, ZONE.h);
  if (state === 'pitch') { const b = ballPosition(); circle(b.x, b.y, b.r, '#fff'); }
  if (!game.top && (state === 'ready' || state === 'pitch')) {
    ctx.strokeStyle = swingType === 'power' ? '#ff5d73' : '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(aim.x, aim.y, swingRules().reach * 0.6, 0, Math.PI * 2); ctx.stroke();
  }
  if (state === 'choose') hint('Pick your pitch');
  if (state === 'aim') hint('Tap where to throw the ' + chosen.toLowerCase());
  if (state === 'meter') {
    circle(target.x, target.y, 7, '#ff5d73');
    hint('Press THROW when the marker is in the middle');
    box(90, 462, 300, 16, '#4a5280');
    box(218, 462, 44, 16, '#4fd18b');
    box(237 + Math.sin(meter) * 147, 455, 6, 30, '#fff');
  }
  if (state === 'message') {
    box(20, 380, 440, 60, 'rgba(11,16,38,0.75)');
    text(message, 240, 421, 32, '#fdf3c4');
  }
}

function resize() {
  const s = Math.min(innerWidth / 480, innerHeight / 720);
  wrap.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', resize);
resize();
mainMenu();

let last = performance.now();
function loop(now) {
  update(Math.min(50, now - last));
  last = now;
  if (state !== 'paused') draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
