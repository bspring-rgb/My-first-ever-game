// game.js - pitching, batting, fielding, running and the rules
// the strike zone on the screen, as seen from behind the catcher (matches the batting camera)
const ZONE = { x: 206, y: 350, w: 68, h: 80 };
const POS_SPOT = { P: [0, 60], C: [0, -2.2], '1B': [58, 82], '2B': [30, 122], SS: [-30, 122], '3B': [-58, 82], LF: [-135, 222], CF: [0, 270], RF: [135, 222] };
const PITCHES = {
  Fastball: { time: 800, bend: 0, arc: 0 },
  Curveball: { time: 1100, bend: 25, arc: -70 },
  Slider: { time: 950, bend: 60, arc: -10 },
  Changeup: { time: 1300, bend: 0, arc: -30 },
};
const SWINGS = { contact: { timing: 150, reach: 46, boost: -0.04 }, power: { timing: 110, reach: 32, boost: 0.12 } };
const LEVELS = { Easy: 1.35, Normal: 1, Hard: 0.75 };
const BASE_NAMES = ['', 'first', 'second', 'third', 'home'];
const BASE_FIELDER = { 1: '1B', 2: '2B', 3: '3B', 4: 'C' };   // who catches a throw to each base

let game = null, state = 'menu', timer = 0, message = '', pitch = null, play = null;
let chosen = 'Fastball', swingType = 'contact', target = null, meter = 0, aim = { x: 240, y: 390 }, swingTime = 0, pendingHit = null;

const rand = (a, b) => a + Math.random() * (b - a);
const inZone = p => p.x >= ZONE.x && p.x <= ZONE.x + ZONE.w && p.y >= ZONE.y && p.y <= ZONE.y + ZONE.h;
const humanBats = () => game.online || !game.top;     // is a person running the bases?
const cpuFields = () => !game.online && !game.top;
const batTeam = () => game.top ? 1 : 0;               // 0 = you, 1 = opponent
const roster = t => t === 0 ? HOME_ROSTER : AWAY_ROSTER;
const batter = () => roster(batTeam()).hitters[game.order[batTeam()] % 9];
const currentPitcher = () => (game.top ? HOME_ROSTER : AWAY_ROSTER).pitchers[0];
const defender = pos => pos === 'P' ? currentPitcher() : roster(1 - batTeam()).hitters.find(p => p.pos === pos)
  || roster(1 - batTeam()).hitters.find(p => p.pos === 'DH');

function newGame(innings, level, extra) {
  game = { innings, level, online: false, mode: 'quick', inning: 1, top: true, score: [0, 0], line: [[], []], hits: [0, 0], homers: [0, 0], ks: [0, 0],
    order: [0, 0], outs: 0, balls: 0, strikes: 0, bases: [null, null, null], lastPitch: '' };
  Object.assign(game, extra);
  game.line[1][0] = 0;
  say('PLAY BALL!', 1300, 'start');
}

let afterSay = 'next';
function say(words, ms = 1000, then = 'next') { message = words; state = 'message'; timer = ms; afterSay = then; showControls(); tell('say', { words }); }
// send the guest what just happened
function tell(k, more) { if (game && game.online) send(Object.assign({ k, game }, more)); }

function startPlay() {
  pitch = null; play = null; target = null;
  if (game.top) state = 'choose';
  else { state = 'ready'; timer = 1100; }
  showControls();
  tell('turn');
}

// ---------- pitching ----------
function throwPitch(type, x, y) {
  const p = currentPitcher(), base = PITCHES[type];
  const speed = type === 'Changeup' ? 1 : 1.18 - p.velo / 400;
  const move = 0.5 + p.brk / 140;
  const time = base.time * speed;
  pitch = { type, x, y, t: 0, swung: false, time, bend: base.bend * move, arc: base.arc * move,
    mph: Math.max(50, Math.min(104, Math.round(98 - (time - 700) * 0.055))) };
  state = 'pitch';
  showControls();
  tell('pitch', { pitch });
}

function cpuPitch() {
  const types = Object.keys(PITCHES), type = types[Math.floor(Math.random() * types.length)];
  let x = rand(ZONE.x + 8, ZONE.x + ZONE.w - 8), y = rand(ZONE.y + 8, ZONE.y + ZONE.h - 8);
  if (Math.random() > 0.55 + currentPitcher().ctl / 500) x = Math.random() < 0.5 ? ZONE.x - 32 : ZONE.x + ZONE.w + 32;
  throwPitch(type, x, y);
}

// where the ball is in the field (feet): x sideways, y height, z away from home plate
function pitchWorld(p, t) {
  const tt = Math.min(t, 1.15), late = p.type === 'Slider' ? tt * tt : tt;
  const tx = (p.x - 240) / SCALE, ty = CAMS.bat.h - (p.y - CAMS.bat.hor) / SCALE;
  const sx = 0.4, sy = 5.6, sz = 56;
  return {
    x: sx + (tx - sx) * tt + Math.sin(Math.PI * Math.min(late, 1)) * p.bend / SCALE * 2,
    y: sy + (ty - sy) * tt - Math.sin(Math.PI * Math.min(tt, 1)) * p.arc / SCALE * 1.5,
    z: sz * (1 - tt),
  };
}
// the same spot on the batting-camera screen (this is what your swing is compared with)
function ballPosition() {
  const w = pitchWorld(pitch, pitch.t), p = projectIn(CAMS.bat, w.x, w.z, w.y);
  return { x: p.x, y: p.y, r: Math.max(3, 0.22 * p.s) };
}

const meterError = () => Math.sin(meter) * (85 - currentPitcher().ctl * 0.6);

function releasePitch() {
  if (state !== 'meter') return;
  const e = meterError(), x = target.x + e, y = target.y + e * 0.5;
  if (me() === 1) { send({ k: 'pitch', type: chosen, x, y }); state = 'wait'; showControls(); return; }
  throwPitch(chosen, x, y);
}

// ---------- batting ----------
function swingRules() {
  const b = batter(), s = SWINGS[swingType], ease = LEVELS[game.level];
  return { timing: s.timing * (0.75 + b.con / 250) * ease, reach: s.reach * (0.7 + b.con / 220) * ease, boost: s.boost };
}

function swing() {
  if (state !== 'pitch' || !iAmBatting() || pitch.swung) return;
  pitch.swung = true;
  swingTime = 220;
  const rules = swingRules(), ball = ballPosition();
  const late = Math.abs(pitch.t - 1) * pitch.time;
  const miss = Math.hypot(aim.x - ball.x, aim.y - ball.y);
  if (late > rules.timing || miss > rules.reach) return; // counted when the ball reaches the catcher
  const quality = 1 - 0.5 * late / rules.timing - 0.45 * miss / rules.reach;
  if (me() === 1) net.swing = { quality, boost: rules.boost };   // the host decides what happens
  else contact(quality, rules.boost);
}

function pitchArrived() {
  if (game.online && game.top) { state = 'await'; timer = 6000; return; }   // wait for the guest's swing
  SFX.mitt(); mittPop = 1;
  if (!game.top) {
    if (pitch.swung || inZone(pitch)) strike(); else ball();
    return;
  }
  // the computer decides whether to swing
  const b = batter(), p = currentPitcher(), good = inZone(pitch), hard = 2 - LEVELS[game.level];
  const repeat = pitch.type === game.lastPitch;
  game.lastPitch = pitch.type;
  if (Math.random() > (good ? 0.74 : 0.3 - b.con / 500)) { if (good) strike(); else ball(); return; }
  swingTime = 220;
  const nasty = (pitch.type === 'Fastball' ? p.velo : p.brk) / 100;
  const chance = (0.45 + b.con / 200 - nasty * 0.18 + (repeat ? 0.1 : 0) - (good ? 0 : 0.25)) * hard;
  if (Math.random() > chance) return strike();
  const middle = 1 - Math.min(1, Math.hypot(pitch.x - 240, pitch.y - 390) / 60);
  contact(rand(0.05, 0.75) + middle * 0.2 + (repeat ? 0.05 : 0), rand(-0.05, 0.08));
}

// ---------- the ball is hit ----------
function contact(quality, boost) {
  SFX.bat();
  if (quality < 0.22) return foul();
  const b = batter();
  const power = quality * 0.72 + b.pow / 100 * 0.3 + boost + rand(-0.08, 0.08);
  const roll = Math.random();
  let kind = roll < 0.42 ? 'ground' : roll < 0.68 ? 'line' : 'fly';
  if (power > 0.92 && quality > 0.6) kind = 'homer';
  const angle = rand(-42, 42) * Math.PI / 180;
  let dist, hang;
  if (kind === 'homer') { dist = 340 + (power - 0.92) * 300; hang = 3.6; }
  else if (kind === 'fly') { dist = 110 + power * 200; hang = 2.2 + power * 2; }
  else if (kind === 'line') { dist = 90 + power * 190; hang = 0.8 + power * 0.9; }
  else { dist = 90 + power * 150; hang = dist / (70 + power * 70); }
  dist = Math.max(55, kind === 'homer' ? dist : Math.min(dist, 320));
  const w = pitchWorld(pitch, Math.min(pitch.t, 1));
  hitFlash = { x: w.x, y: w.y, z: w.z, t: 0.3 };
  pendingHit = [kind, Math.sin(angle) * dist, Math.cos(angle) * dist, hang];
  state = 'impact'; timer = 280;
  showControls();
}

const runSpeed = p => (21 + p.spd * 0.11);
const throwTime = (from, to, arm) => 0.35 + Math.hypot(to[0] - from[0], to[1] - from[1]) / (95 + arm * 0.7);

function startLivePlay(kind, x, z, hang) {
  // who gets to the ball first, and can they catch it?
  let chaser = 'P', get = 1e9, spot = [x, z], caught = false;
  for (const pos of Object.keys(POS_SPOT)) {
    if (pos === 'C' || kind === 'homer') continue;
    const from = POS_SPOT[pos], speed = 17 + defender(pos).fld * 0.11;
    if (kind === 'ground') {
      // try to cut off the rolling ball along its path
      for (let u = 0.3; u <= 1; u += 0.05) {
        const at = [x * u, z * u], t = 0.25 + Math.hypot(at[0] - from[0], at[1] - from[1]) / speed;
        if (t <= hang * u + 0.15 && hang * u < get) { get = hang * u + 0.15; chaser = pos; spot = at; }
      }
    } else {
      const t = 0.35 + Math.max(0, Math.hypot(x - from[0], z - from[1]) - 7) / speed;
      if (t < get) { get = t; chaser = pos; }
    }
  }
  if (kind === 'fly' || kind === 'line') {
    caught = get <= hang && Math.random() > (100 - defender(chaser).fld) / 500;
    get = caught ? hang : Math.max(get, hang + 0.3);
  }
  if (kind === 'ground' && get === 1e9) { // got through: somebody chases it down
    for (const pos of ['LF', 'CF', 'RF']) {
      const from = POS_SPOT[pos], t = Math.hypot(x * 1.4 - from[0], z * 1.4 - from[1]) / (17 + defender(pos).fld * 0.11);
      if (t < get) { get = t; chaser = pos; spot = [x * 1.4, z * 1.4]; }
    }
    get = Math.max(get, hang * 1.4);
  }
  if (kind === 'homer') get = hang;

  play = { kind, x: spot[0], z: spot[1], hang, get, chaser, caught, t: 0, phase: 'flight', wait: 0, done: 0,
    outs: 0, runs: 0, scored: 0, forceOut: false, runners: [], throw: null, at: spot, call: '', holder: chaser, thrower: null, cover: {}, idle: 0 };
  const addRunner = (player, from) => play.runners.push({ player, from, d: from, goal: from, out: false, forced: false, speed: runSpeed(player) / 90 });
  for (let i = 2; i >= 0; i--) if (game.bases[i]) addRunner(game.bases[i], i + 1);
  addRunner(batter(), 0);   // lead runner first, batter last
  setGoals();
  state = 'live';
  showControls();
}

function setGoals() {
  const hit = play.runners[play.runners.length - 1];
  if (play.kind === 'homer') { play.runners.forEach(r => r.goal = 4); return; }
  if (play.caught) {
    hit.out = true; play.outs = 1; play.forceOut = true;
    // the computer tags up and scores on a deep fly; you press the number keys
    if (!humanBats()) for (const r of play.runners) if (r.from === 3 && !r.out && game.outs < 2 && Math.hypot(play.x, play.z) > 210) r.goal = 4;
    return;
  }
  let ahead = 5;
  for (const r of play.runners) {
    const i = game.bases.slice(0, r.from).every(Boolean);      // is this runner forced?
    r.forced = r.from === 0 || i;
    r.goal = r.forced ? r.from + 1 : r.from;
    if (r.from > 0) r.d = r.from + 0.18;                        // a small lead off the base
    if (!humanBats()) {
      // the computer takes another base if the runner can beat the throw
      let extra = play.kind !== 'ground' ? 3 : r.from > 1 ? 1 : 0;
      while (extra-- > 0 && r.goal < 4 && (r.goal + 1 - r.d) / r.speed <
        play.get + throwTime([play.x, play.z], BASE_SPOTS[r.goal + 1], defender(play.chaser).arm)) r.goal++;
    }
    if (r.goal < 4) r.goal = Math.min(r.goal, ahead - 1);
    if (r.goal === r.from) r.d = r.from;
    ahead = r.goal;
  }
}

// number keys 1-4 while batting: send the runners to that base
function runTo(n) {
  if (!play || !humanBats() || play.kind === 'homer' || play.phase === 'loose') return;
  let ahead = 5;
  for (const r of play.runners) {              // lead runner first, so nobody passes anybody
    if (r.out || r.d >= 4) continue;
    let goal = r.goal;
    if (n > goal) goal = n;
    else if (n < goal && r.d <= n) goal = Math.max(n, r.forced ? r.from + 1 : r.from);   // stop at that base
    if (goal < 4) goal = Math.min(goal, ahead - 1);
    if (goal > r.goal && r.goal === r.from) r.d = Math.max(r.d, r.from + 0.18);
    r.goal = goal;
    ahead = goal;
  }
}

const moving = () => play.runners.filter(r => !r.out && r.d < r.goal);

function throwTo(base) {
  if (!play || play.phase !== 'held' || !(base >= 1 && base <= 4) || BASE_FIELDER[base] === play.holder) return;
  const arm = defender(play.holder).arm;
  play.thrower = play.holder;
  play.throw = { from: play.at, to: BASE_SPOTS[base], base, t: 0, time: throwTime(play.at, BASE_SPOTS[base], arm) };
  play.phase = 'throw';
  showControls();
}

function cpuThrow() {
  const arm = defender(play.holder).arm;
  const options = moving().map(r => ({ r, left: (r.goal - r.d) / r.speed,
    need: throwTime(play.at, BASE_SPOTS[r.goal], arm) })).filter(o => o.need < o.left && BASE_FIELDER[o.r.goal] !== play.holder);
  if (!options.length) { play.wait = 0; return; }               // no play to make: look again in a moment
  // get the lead forced runner when a double play is possible, otherwise the lead runner
  const forced = options.filter(o => o.r.forced);
  const pick = (game.outs + play.outs < 2 && forced.length > 1) ? forced[0] : options[0];
  throwTo(pick.r.goal);
}

function throwArrived() {
  const base = play.throw.base;
  play.at = BASE_SPOTS[base];
  play.throw = null;
  const r = moving().find(q => q.goal === base);          // a runner who has not got there yet is tagged
  if (r) {
    r.out = true; play.outs++;
    play.forceOut = r.forced;
    play.call = play.outs >= 2 ? 'DOUBLE PLAY!' : 'OUT at ' + BASE_NAMES[base] + '!';
    umpire('Out!'); SFX.mitt();
  } else if (play.runners.some(q => !q.out && q.goal === base && q.from !== base)) {
    play.call = 'SAFE at ' + BASE_NAMES[base] + '!';
    umpire('Safe!');
  }
  play.holder = BASE_FIELDER[base];                        // the baseman now has the ball
  play.cover[play.holder] = BASE_SPOTS[base];
  play.phase = 'held';
  play.wait = 0;
  showControls();
}

function toLoose() { play.phase = 'loose'; showControls(); }

function updatePlay(sec) {
  play.t += sec;
  if (swingTime > 0) swingTime -= sec * 1000;
  const inAir = play.t < play.get;
  let front = null;                         // the runner ahead of this one
  for (const r of play.runners) {
    if (!r.out && r.d < r.goal && !(play.caught && inAir)) {   // on a caught fly the tag-up runner waits for the catch
      let d = Math.min(r.goal, r.d + r.speed * sec);
      if (front !== null && front < 4) d = Math.min(d, Math.max(r.d, front - 0.12));    // no passing
      r.d = d;
      if (r.d >= 4) play.scored++;
    }
    if (!r.out) front = r.d;
  }
  if (play.phase === 'flight' && !inAir) {
    if (play.kind === 'homer') { toLoose(); SFX.homer(); crowdEnergy = 1; }
    else {
      play.phase = 'held';
      play.at = [play.x, play.z];
      play.wait = 0;
      if (play.caught) { play.call = 'CAUGHT!'; umpire('Out!'); SFX.mitt(); }
      showControls();
    }
  } else if (play.phase === 'held') {
    play.wait += sec;
    if (game.outs + play.outs >= 3) toLoose();
    else if (!moving().length) {
      // nobody is running: the person batting gets a moment to send a runner on
      play.idle += sec;
      if (!humanBats() || play.idle > 1.4) toLoose();
    } else {
      play.idle = 0;
      if (cpuFields()) { if (play.wait > 0.25) cpuThrow(); }        // computer is fielding
      else if (play.wait > (game.online ? 4 : 2.5)) cpuThrow();     // you took too long
    }
  } else if (play.phase === 'throw') {
    play.throw.t += sec;
    if (play.throw.t >= play.throw.time) throwArrived();
  }
  const over = game.outs + play.outs >= 3 && play.phase !== 'flight';
  if (over || (play.phase === 'loose' && !moving().length)) {
    play.done += sec;
    if (play.done > 0.9) endPlay();
  }
}

function addRuns(n) {
  const t = batTeam();
  game.score[t] += n;
  game.line[t][game.inning - 1] = (game.line[t][game.inning - 1] || 0) + n;
}

function endPlay() {
  const p = play, t = batTeam(), hitterRunner = p.runners[p.runners.length - 1];
  const third = game.outs + p.outs >= 3;
  const runs = third && p.forceOut ? 0 : p.scored;
  game.outs += p.outs;
  addRuns(runs);
  game.bases = [null, null, null];
  for (const r of p.runners) if (!r.out && r.d < 4) {
    const i = Math.max(1, Math.round(r.d >= r.goal ? r.goal : Math.ceil(r.d))) - 1;
    game.bases[i] = r.player;
  }
  let words = p.call || 'SAFE!';
  if (!hitterRunner.out && !(third && p.forceOut)) {
    game.hits[t]++;
    const reached = Math.round(hitterRunner.goal);
    words = p.kind === 'homer' ? 'HOME RUN!' : ['', 'SINGLE!', 'DOUBLE!', 'TRIPLE!', 'HOME RUN!'][reached];
    if (p.kind === 'homer') { game.homers[t]++; burst(); }
  }
  if (runs) { words += '  +' + runs; SFX.cheer(); crowdEnergy = 1; }
  play = null;
  nextBatter();
  say(words, 1400);
}

// ---------- rules ----------
function nextBatter() { game.order[batTeam()]++; game.balls = 0; game.strikes = 0; }

function walk() {
  const b = game.bases, who = batter();
  if (b[0] && b[1] && b[2]) addRuns(1);
  if (b[0] && b[1]) b[2] = b[1];
  if (b[0]) b[1] = b[0];
  b[0] = who;
  nextBatter();
  umpire('Ball four');
  say('WALK');
}
function strike() {
  game.strikes++;
  if (game.strikes >= 3) {
    game.outs++;
    game.ks[1 - batTeam()]++;
    nextBatter(); umpire("Strike three! You're out!"); say('STRIKEOUT!');
  } else { umpire('Strike!'); say('STRIKE ' + game.strikes, 750); }
}
function ball() {
  game.balls++;
  if (game.balls >= 4) walk();
  else { umpire('Ball'); say('BALL ' + game.balls, 750); }
}
function foul() {
  if (game.strikes < 2) game.strikes++;
  umpire('Foul ball'); say('FOUL BALL', 750);
}

function finishGame() { tell('over'); endGame(); }

function afterMessage() {
  if (afterSay === 'start' || !game) return startPlay();
  const [you, them] = game.score, last = game.inning >= game.innings;
  if (!game.top && last && you > them) return finishGame();   // walk-off
  if (game.outs < 3) return startPlay();
  game.outs = 0; game.balls = 0; game.strikes = 0;
  game.bases = [null, null, null];
  if (game.top) {
    if (last && you > them) return finishGame();
    game.top = false;
    game.line[0][game.inning - 1] = game.line[0][game.inning - 1] || 0;
    return say('YOUR TURN TO BAT', 1300, 'start');
  }
  if (last && you !== them) return finishGame();
  game.inning++;
  game.top = true;
  game.line[1][game.inning - 1] = 0;
  say(game.inning > game.innings ? 'EXTRA INNINGS!' : 'YOUR TURN TO PITCH', 1300, 'start');
}

// ---------- main loop ----------
function update(dt) {
  if (state !== 'paused') updateCam(dt);
  if (state === 'menu' || state === 'paused' || state === 'over') return;
  if (me() === 1) return guestUpdate(dt);
  if (swingTime > 0 && state !== 'live') swingTime -= dt;
  if (state === 'ready') { timer -= dt; if (timer <= 0 && !game.online) cpuPitch(); }
  else if (state === 'await') { timer -= dt; if (timer <= 0) { if (inZone(pitch)) strike(); else ball(); } }
  else if (state === 'pitch') {
    pitch.t += dt / pitch.time;
    const limit = game.top ? 1 : 1 + swingRules().timing / pitch.time;
    if (pitch.t >= limit) pitchArrived();
  } else if (state === 'meter') meter += dt / 230;
  else if (state === 'impact') { timer -= dt; if (timer <= 0) startLivePlay(...pendingHit); }
  else if (state === 'live') {
    updatePlay(dt / 1000);
    if (game.online && state === 'live') { game.sync = (game.sync || 0) + dt; if (game.sync > 120) { game.sync = 0; tell('live', { play }); } }
  }
  else if (state === 'message') { timer -= dt; if (timer <= 0) afterMessage(); }
}
