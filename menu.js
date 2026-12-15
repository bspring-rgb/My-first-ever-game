// menu.js - main menu, game buttons, results, controls and drawing the screen
const ui = document.getElementById('ui');
const wrap = document.getElementById('wrap');
let TEAMS = [{ name: '', team: 'Comets', color: '#e8912d', logo: '⭐' }, { team: 'Owls', color: '#2f62b8', logo: '🦉' }];
let confetti = [];
const me = () => net && net.role === 'guest' ? 1 : 0;     // which team you control
const iAmBatting = () => (game.top ? 1 : 0) === me();

function button(label, onClick, cls = '') {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = cls;
  const act = () => { startAudio(); SFX.click(); onClick(); };
  if (cls === 'fast') {   // swings and throws must not be delayed
    b.addEventListener('pointerdown', e => { e.preventDefault(); act(); });
    b.addEventListener('click', e => { if (e.detail === 0) act(); });
  } else b.addEventListener('click', act);
  return b;
}
function add(tag, cls, html = '') {
  const el = document.createElement(tag);
  el.className = cls; el.innerHTML = html;
  ui.appendChild(el);
  return el;
}
function toast(words) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = words;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}
function burst() {
  for (let i = 0; i < 120; i++) confetti.push({ x: rand(0, 480), y: rand(-200, 0), vx: rand(-60, 60), vy: rand(80, 260), c: `hsl(${rand(0, 360)} 90% 65%)`, life: 2.5 });
}

const playerLevel = () => Math.floor(save.xp / 200) + 1;
function applyStyle() {
  SKY = { Night: ['#060a1f', '#2b3a73'], Sunset: ['#4a2360', '#ff9e5e'], Day: ['#3f8fe0', '#bfe6ff'] }[save.gear.stadium];
}
gearFor = shirt => shirt === TEAMS[me()].color ? save.gear : null;

function mainMenu() {
  leaveRoom();
  state = 'menu'; game = null; play = null; cam = BAT_CAM; ui.innerHTML = '';
  TEAMS = [{ team: save.team, color: save.color, logo: save.logo }, { team: 'Owls', color: '#2f62b8', logo: '🦉' }];
  const note = checkSeason();
  add('div', 'profile', `${save.logo} ${escapeHtml(save.name)} · Level ${playerLevel()} · 🪙 ${save.coins} · 💎 ${save.gems}
    <div class="bar"><i style="width:${save.xp % 200 / 2}%"></i></div>
    <small>${save.xp % 200}/200 XP · Team rating ${overall()} · ${save.wins} W ${save.losses} L</small>`);
  const m = add('div', 'menu');
  const daily = save.lastLogin !== today() ? ' 🎁' : '';
  [['PLAY GAME', () => startMatch('quick'), ''], ['CAREER', career], ['MULTIPLAYER', () => multiplayer()], ['MY TEAM', () => myTeam()],
    ['COLLECTION', collection], ['UPGRADES', upgrades], ['SHOP', shop], ['MISSIONS' + daily, missionScreen],
    ['RANKINGS', () => rankings()], ['CUSTOMIZE', customize], ['SETTINGS', settings], ['HOW TO PLAY', howTo]]
    .forEach(([label, fn, cls], i) => m.appendChild(button(label, fn, cls ?? 'blue')));
  if (note) toast(note);
}

function howTo() {
  const p = panel('How to play', `<p><b>Batting:</b> move the ring to where the ball will cross, then press SWING (or Space) as it arrives. On a computer you can also click.</p>
    <p><b>Contact swing</b> is easier to connect. <b>Power swing</b> is harder but hits farther.</p>
    <p><b>Pitching:</b> pick a pitch, tap a spot, then press THROW when the marker is in the middle. Mixing pitches fools batters.</p>
    <p><b>Fielding:</b> your players run to the ball. You choose the base to throw to. Throw to second and then first for a double play.</p>`);
  back(p);
}

function settings() {
  const option = (v, now) => `<option ${v === now ? 'selected' : ''}>${v}</option>`;
  const p = panel('Settings', `<label>Username<input id="name" maxlength="14" value="${escapeHtml(save.name)}"></label>
    <label>Innings<select id="innings">${option(9, save.innings)}${option(3, save.innings)}</select></label>
    <label>Difficulty<select id="level">${Object.keys(LEVELS).map(k => option(k, save.level)).join('')}</select></label>
    <label>Sound<select id="sound">${option('On', save.sound ? 'On' : 'Off')}${option('Off', save.sound ? 'On' : 'Off')}</select></label>`);
  const val = id => p.querySelector('#' + id).value;
  p.appendChild(button('SAVE', () => {
    Object.assign(save, { name: val('name').trim() || 'Player', innings: Number(val('innings')), level: val('level'), sound: val('sound') === 'On' });
    setSound(save.sound); store(); mainMenu();
  }));
  back(p);
}

// a game against the computer: 'quick' or 'career'
function startMatch(mode) {
  const L = mode === 'career' ? LEAGUES[save.league] : { opp: 'Owls', color: '#2f62b8', boost: 0 };
  Object.assign(HOME_ROSTER, myRoster());
  const boost = p => {
    const out = Object.assign({}, p);
    for (const k in STAT_NAMES) if (out[k] !== undefined) out[k] = Math.max(20, Math.min(99, out[k] + L.boost));
    return out;
  };
  AWAY_ROSTER.hitters = AWAY_BASE.hitters.map(boost);
  AWAY_ROSTER.pitchers = AWAY_BASE.pitchers.map(boost);
  TEAMS = [{ team: save.team, color: save.color, logo: save.logo },
    { team: L.opp, color: L.color === save.color ? '#b82f3f' : L.color, logo: '🦉' }];
  newGame(save.innings, save.level, { mode });
}
const AWAY_BASE = { hitters: AWAY_ROSTER.hitters, pitchers: AWAY_ROSTER.pitchers };

// buttons shown during a game
function showControls() {
  ui.innerHTML = '';
  if (!game || state === 'menu' || state === 'over') return;
  ui.appendChild(button('II', pause, 'quit'));
  const row = add('div', 'row');
  if (state === 'choose') {
    Object.keys(PITCHES).forEach(n => row.appendChild(button(n, () => { chosen = n; state = 'aim'; showControls(); }, 'blue')));
  } else if (state === 'aim') {
    row.appendChild(button('Change pitch', () => { state = 'choose'; showControls(); }, 'blue'));
  } else if (state === 'meter') {
    row.appendChild(button('THROW', releasePitch, 'fast'));
  } else if (iAmBatting() && (state === 'ready' || state === 'pitch')) {
    for (const type of ['contact', 'power'])
      row.appendChild(button(type.toUpperCase(), () => { swingType = type; showControls(); }, 'blue' + (swingType === type ? ' on' : '')));
    row.appendChild(button('SWING', swing, 'fast'));
  } else if (state === 'live' && !iAmBatting() && play.phase === 'held') {
    ['1ST', '2ND', '3RD', 'HOME'].forEach((n, i) => row.appendChild(button(n, () => {
      if (me() === 1) send({ k: 'throw', base: i + 1 }); else throwTo(i + 1);
    }, 'fast')));
  }
}

function pause() {
  const online = game && game.online, was = state;
  if (!online) state = 'paused';        // an online game keeps going
  ui.innerHTML = '';
  const p = add('div', 'panel', `<h2>${online ? 'Menu' : 'Paused'}</h2>`);
  p.append(button('RESUME', () => { if (!online) state = was; showControls(); }), button('QUIT GAME', mainMenu, 'blue'));
}

// ---------- after the game ----------
function reward() {
  const t = me(), you = game.score[t], won = you > game.score[1 - t], mode = game.mode;
  const mult = mode === 'career' ? LEAGUES[save.league].mult : mode === 'online' ? 1.5 : 1;
  const coins = Math.round((50 + you * 10 + (won ? 100 : 0)) * mult);
  const xp = Math.round((40 + game.hits[t] * 5 + game.homers[t] * 15 + (won ? 60 : 0)) * mult);
  const notes = [`+${coins} coins, +${xp} XP`];
  const before = playerLevel();
  save.coins += coins; save.xp += xp; save[won ? 'wins' : 'losses']++;
  checkSeason();
  save.rp = Math.max(0, save.rp + (won ? Math.round(25 * mult) : -10));
  if (playerLevel() > before) { save.gems += 5; notes.push(`Level up! You are level ${playerLevel()} (+5 gems)`); }

  const m = missions().progress;
  const bump = (k, n) => m[k] = (m[k] || 0) + n;
  bump('homers', game.homers[t]); bump('hits', game.hits[t]); bump('ks', game.ks[t]);
  if (won) bump('wins', 1);
  if (won && mode === 'online') bump('online', 1);

  // your players gain experience
  for (const name of save.lineup.map(l => l.name).concat(save.pitcher)) {
    const o = save.owned[name];
    if (o.lvl >= 50) continue;
    o.xp += Math.round((60 + (won ? 40 : 0)) * mult);
    while (o.lvl < 50 && o.xp >= xpNeeded(o.lvl)) { o.xp -= xpNeeded(o.lvl); o.lvl++; o.pts++; notes.push(`${displayName(name)} reached level ${o.lvl}`); }
  }
  if (mode === 'career' && won && ++save.leagueWins >= 3) {
    save.leagueWins = 0;
    if (save.league < 5) { save.league++; save.gems += 10; notes.push(`Promoted to the ${LEAGUES[save.league].name}! +10 gems`); }
    else { save.coins += 1000; notes.push('LEGENDS CHAMPION! +1000 coins'); }
  }
  store(); postScore();
  return { won, notes };
}

function endGame() {
  const t = me(), { won, notes } = reward(), mode = game.mode, innings = Math.max(game.innings, game.inning);
  state = 'over'; ui.innerHTML = '';
  won ? (SFX.win(), burst()) : SFX.lose();
  const head = Array.from({ length: innings }, (_, i) => `<th>${i + 1}</th>`).join('');
  const line = i => `<tr><td><b>${escapeHtml(TEAMS[i].team)}</b></td>${Array.from({ length: innings }, (_, n) => `<td>${game.line[i][n] ?? '-'}</td>`).join('')}<td><b>${game.score[i]}</b></td><td>${game.hits[i]}</td></tr>`;
  const p = add('div', 'panel', `<h2>${won ? 'YOU WIN!' : 'YOU LOSE'}</h2>
    <div style="overflow:auto"><table><tr><th></th>${head}<th>R</th><th>H</th></tr>${line(1)}${line(0)}</table></div>
    <p>Home runs: ${game.homers[t]} · Strikeouts thrown: ${game.ks[t]}</p>
    ${notes.map((n, i) => `<p class="gain" style="animation-delay:${i * 0.25}s">${escapeHtml(n)}</p>`).join('')}`);
  if (mode === 'online') p.append(button('REMATCH', () => { net.ready = true; send({ k: 'ready' }); toast('Waiting for your opponent...'); maybeStart(); }));
  else p.append(button('PLAY AGAIN', () => startMatch(mode)));
  p.append(button('MAIN MENU', mainMenu, 'blue'));
}

// ---------- controls on the field ----------
function toCanvas(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * 480 / r.width, y: (e.clientY - r.top) * 720 / r.height };
}
const clampAim = p => ({ x: Math.max(140, Math.min(340, p.x)), y: Math.max(460, Math.min(645, p.y)) });
canvas.addEventListener('pointermove', e => { if (game && iAmBatting()) aim = clampAim(toCanvas(e)); });
canvas.addEventListener('pointerdown', e => {
  startAudio();
  if (!game) return;
  const p = toCanvas(e);
  if (iAmBatting()) {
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
function drawPeople() {
  const fieldShirt = TEAMS[game.top ? 0 : 1].color, runShirt = TEAMS[game.top ? 1 : 0].color;
  const wide = !!play, grow = wide ? 2.4 : 1, list = [];
  const put = (x, z, shirt, pose, k, look) => {
    const s = project(x, z);
    list.push({ y: s.y, go: () => person(s.x, s.y, s.s * grow, shirt, pose, k, look) });
  };
  Object.keys(POS_SPOT).forEach((pos, i) => {
    let [x, z] = POS_SPOT[pos], pose = pos === 'C' ? 'crouch' : 'ready', k = 0;
    if (!wide && pos === 'C') return;
    if (pos === 'P' && state === 'ready') { pose = 'windup'; k = Math.min(1, 1 - timer / 1100); }
    if (pos === 'P' && state === 'pitch') pose = 'throw';
    if (play && pos === play.chaser && play.kind !== 'homer') {
      const u = Math.min(1, play.t / play.get);
      x += (play.x - x) * u; z += (play.z - z) * u;
      if (u < 1) { pose = 'run'; k = play.t * 14; } else if (play.throw && play.throw.t < 0.3) pose = 'throw';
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
    // rare players glow
    const fancy = RARITIES.indexOf(batter().rarity);
    if (fancy >= 2) {
      const s = project(-3.1, 0, 3);
      ctx.globalAlpha = 0.25 + Math.sin(performance.now() / 200) * 0.08;
      circle(s.x, s.y, 95, RARITY_COLOR[batter().rarity]);
      ctx.globalAlpha = 1;
    }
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
  text(TEAMS[0].logo + ' ' + TEAMS[0].team + ' ' + game.score[0], 8, 24, 15, '#ffd166', 'left');
  text(TEAMS[1].logo + ' ' + TEAMS[1].team + ' ' + game.score[1], 8, 47, 15, '#8fd3ff', 'left');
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
  text(`P: ${p.name}`, 425, 73, 12, '#fff', 'right');
  if (game.online) text(iAmBatting() ? `YOUR TURN: BAT · vs ${net.peer.name}` : `YOUR TURN: PITCH · vs ${net.peer.name}`, 240, 98, 13, '#4fd18b');
}

function hint(words) {
  box(40, 420, 400, 30, 'rgba(11,16,38,0.7)');
  text(words, 240, 441, 16);
}

function drawConfetti() {
  confetti.forEach(c => box(c.x, c.y, 6, 9, c.c));
}

function draw() {
  cam = play ? FIELD_CAM : BAT_CAM;
  drawField();
  if (!game) {
    const t = performance.now() / 1000;
    // Branded stadium marquee behind the title.
    const banner = ctx.createLinearGradient(48, 90, 432, 210);
    banner.addColorStop(0, 'rgba(8,17,43,.88)');
    banner.addColorStop(.5, 'rgba(25,45,83,.88)');
    banner.addColorStop(1, 'rgba(8,17,43,.88)');
    ctx.fillStyle = banner;
    ctx.beginPath(); ctx.roundRect(42, 88, 396, 126, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.62)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    ctx.fillRect(64, 96, 352, 2);
    ctx.save();
    ctx.shadowColor = 'rgba(255,190,70,.55)';
    ctx.shadowBlur = 18;
    text('MOONLIGHT', 240, 143, 46, '#fdf3c4');
    text('SLUGGERS', 240, 188, 46, '#ffd166');
    ctx.restore();
    text('BASEBALL CLUB  •  PLAY UNDER THE LIGHTS', 240, 204, 9, '#b9d5ff');
    person(60, 285 + Math.sin(t * 3) * 3, 14, save.color, 'bat', Math.sin(t * 1.5) > 0.85 ? 1 : 0, 1);
    person(420, 285, 14, '#2f62b8', 'windup', (Math.sin(t * 2) + 1) / 2, 2);
    person(240, 275, 12, save.color, 'run', t * 8, 3);
    drawConfetti();
    return;
  }
  drawPeople();
  drawScoreboard();
  if (play) {
    drawBall();
    if (play.call) text(play.call, 240, 130, 30, '#fdf3c4');
    if (!iAmBatting() && play.phase === 'held') hint('Throw to which base?');
    return drawConfetti();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ZONE.x, ZONE.y, ZONE.w, ZONE.h);
  if (state === 'pitch') { const b = ballPosition(); circle(b.x, b.y, b.r, '#fff'); }
  if (iAmBatting() && (state === 'ready' || state === 'pitch')) {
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
  drawConfetti();
}

function resize() {
  const s = Math.min(innerWidth / 480, innerHeight / 720);
  wrap.style.transform = `translate(-50%, -50%) scale(${s})`;
}
addEventListener('resize', resize);
resize();
setSound(save.sound);
applyStyle();
store();
mainMenu();

let last = performance.now();
function loop(now) {
  const dt = Math.min(50, now - last);
  update(dt);
  confetti.forEach(c => { c.x += c.vx * dt / 1000; c.y += c.vy * dt / 1000; c.life -= dt / 1000; });
  confetti = confetti.filter(c => c.life > 0);
  last = now;
  if (state !== 'paused') draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
