// online.js - room codes, connecting two players and keeping their games in step
const onlineReady = () => !!(SUPABASE_URL && SUPABASE_KEY);
const myTag = Math.random().toString(36).slice(2);
let net = null;   // the current room
let sb = null;

function loadSupabase() {
  if (sb) return Promise.resolve(sb);
  return new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    tag.onload = () => resolve(sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY));
    tag.onerror = () => reject(new Error('could not reach the server'));
    document.head.appendChild(tag);
  });
}

// returns { send(message), close() }
async function openRoom(code, receive) {
  if (!onlineReady()) {                       // demo mode: tabs on one computer
    const channel = new BroadcastChannel('sluggers-' + code);
    channel.onmessage = e => receive(e.data);
    return { send: m => channel.postMessage(m), close: () => channel.close() };
  }
  const client = await loadSupabase();
  const channel = client.channel('sluggers-' + code, { config: { broadcast: { self: false }, presence: { key: myTag } } });
  channel.on('broadcast', { event: 'm' }, e => receive(e.payload));
  channel.on('presence', { event: 'leave' }, e => receive({ k: 'bye', from: e.key }));
  await new Promise((resolve, reject) => channel.subscribe(status => {
    if (status === 'SUBSCRIBED') { channel.track({ here: true }); resolve(); }
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') reject(new Error('connection failed'));
  }));
  return { send: m => channel.send({ type: 'broadcast', event: 'm', payload: m }), close: () => client.removeChannel(channel) };
}

const send = m => net && net.room && net.room.send(Object.assign({ from: myTag }, m));
const myCard = () => ({ name: save.name, team: save.team, color: save.color, logo: save.logo, ovr: overall(), roster: myRoster() });

function leaveRoom() {
  if (!net) return;
  send({ k: 'bye' });
  const room = net.room;
  net = null;
  if (room) setTimeout(() => room.close(), 100);
}
addEventListener('pagehide', () => send({ k: 'bye' }));

function multiplayer(message = '') {
  leaveRoom();
  const p = panel('Multiplayer', (onlineReady() ? '' : '<p style="background:#8a2b3a;padding:8px;border-radius:8px"><b>DEMO MODE:</b> only works between two tabs of this browser. See the README to play across devices.</p>')
    + `<p>${escapeHtml(message)}</p>`);
  p.appendChild(button('HOST MATCH', hostMatch));
  const input = document.createElement('input');
  input.placeholder = 'Enter 6-character code'; input.maxLength = 6; input.style.textTransform = 'uppercase';
  p.appendChild(input);
  p.appendChild(button('JOIN MATCH', () => joinMatch(input.value.trim().toUpperCase())));
  back(p, () => { leaveRoom(); mainMenu(); });
}

async function connect(role, code) {
  const session = net = { role, code, peer: null, ready: false, peerReady: false, room: null };
  try {
    const room = await openRoom(code, m => { if (net === session) receive(m); });
    if (net !== session) return room.close();
    session.room = room;
    return true;
  } catch (e) {
    if (net === session) multiplayer('Problem: ' + e.message);
  }
}

async function hostMatch() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = Array.from({ length: 6 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  if (!await connect('host', code)) return;
  const p = panel('Your room code', `<p class="code">${code}</p><p id="note" style="text-align:center">Waiting for your friend...</p>`);
  p.appendChild(button('COPY CODE', () => {
    const done = ok => { p.querySelector('#note').textContent = ok ? 'Copied! Waiting for your friend...' : 'Could not copy. Read the code to your friend.'; };
    navigator.clipboard ? navigator.clipboard.writeText(code).then(() => done(true), () => done(false)) : done(false);
  }));
  back(p, () => multiplayer());
}

async function joinMatch(code) {
  if (code.length !== 6) return toast('Codes have 6 characters');
  if (!await connect('guest', code)) return;
  const session = net;
  panel('Joining ' + code, '<p>Looking for the room...</p>');
  send({ k: 'hello', card: myCard() });
  setTimeout(() => { if (net === session && !session.peer) multiplayer('No room found with code ' + code); }, 6000);
}

function lobby() {
  const them = net.peer;
  const p = panel('Match lobby', `<table><tr><th>You</th><th>Opponent</th></tr>
    <tr><td>${save.logo} ${escapeHtml(save.name)}</td><td>${escapeHtml(them.logo)} ${escapeHtml(them.name)}</td></tr>
    <tr><td>${escapeHtml(save.team)} (${overall()})</td><td>${escapeHtml(them.team)} (${Number(them.ovr)})</td></tr>
    <tr><td>${net.ready ? '✅ Ready' : 'Not ready'}</td><td>${net.peerReady ? '✅ Ready' : 'Not ready'}</td></tr></table>
    <p><b>Their lineup:</b> ${them.roster.hitters.concat(them.roster.pitchers).map(h => escapeHtml(h.name) + ' (' + escapeHtml(h.pos) + ')').join(', ')}</p>
    <p>${net.role === 'host' ? 'You pitch first.' : 'You bat first.'}</p>`);
  if (!net.ready) p.appendChild(button('READY', () => { net.ready = true; send({ k: 'ready' }); lobby(); maybeStart(); }));
  p.appendChild(button('LEAVE', () => multiplayer(), 'blue'));
}

function maybeStart() {
  if (net.role !== 'host' || !net.ready || !net.peerReady) return;
  net.ready = net.peerReady = false;
  HOME_ROSTER.hitters = myRoster().hitters; HOME_ROSTER.pitchers = myRoster().pitchers;
  AWAY_ROSTER.hitters = net.peer.roster.hitters; AWAY_ROSTER.pitchers = net.peer.roster.pitchers;
  TEAMS = [myCard(), net.peer];
  if (TEAMS[0].color === TEAMS[1].color) TEAMS[1] = Object.assign({}, TEAMS[1], { color: TEAMS[0].color === '#2f62b8' ? '#b82f3f' : '#2f62b8' });
  send({ k: 'start', teams: TEAMS, rosters: [HOME_ROSTER, AWAY_ROSTER] });
  newGame(save.innings, 'Normal', { online: true, mode: 'online' });
}

function receive(m) {
  if (m.k === 'hello' && net.role === 'host') {
    if (net.peer && net.peerTag !== m.from) return send({ k: 'full', to: m.from });
    net.peer = m.card; net.peerTag = m.from;
    send({ k: 'welcome', to: m.from, card: myCard() });
    return lobby();
  }
  if (m.to && m.to !== myTag) return;
  if (m.k === 'welcome' && net.role === 'guest') { net.peer = m.card; net.peerTag = m.from; return lobby(); }
  if (m.k === 'full') return multiplayer('That room is full.');
  if (m.from !== net.peerTag) return;          // ignore anyone else
  if (m.k === 'bye') {
    const text = `${net.peer.name} disconnected.`;
    return multiplayer(text);
  }
  if (m.k === 'ready') { net.peerReady = true; if (!game || state === 'over') { if (state !== 'over') lobby(); else toast('Opponent wants a rematch'); } return maybeStart(); }
  if (net.role === 'host') hostReceive(m); else guestReceive(m);
}

// ---------- the host runs the game; the guest sends taps and draws what happens ----------
function hostReceive(m) {
  if (!game) return;
  if (m.k === 'pitch' && !game.top && state === 'ready' && PITCHES[m.type]) throwPitch(m.type, m.x, m.y);
  if (m.k === 'bat' && game.top && (state === 'pitch' || state === 'await')) {
    SFX.mitt();
    if (m.quality !== null) contact(m.quality, m.boost);
    else if (m.swung || inZone(pitch)) strike();
    else ball();
  }
  if (m.k === 'throw' && !game.top && state === 'live') throwTo(m.base);
  if (m.k === 'run' && game.top && state === 'live') runTo(m.base);
}

function guestReceive(m) {
  if (m.k === 'start') {
    TEAMS = m.teams;
    Object.assign(HOME_ROSTER, m.rosters[0]); Object.assign(AWAY_ROSTER, m.rosters[1]);
    return;
  }
  if (!m.game) return;
  const wasOver = state === 'over';
  game = m.game;
  if (m.k === 'say') { state = 'message'; message = m.words; play = null; pitch = null; umpireFor(m.words); }
  else if (m.k === 'turn') { play = null; pitch = null; target = null; state = game.top ? 'ready' : 'choose'; timer = 1100; }
  else if (m.k === 'pitch' && game.top) { play = null; pitch = m.pitch; pitch.t = 0; pitch.swung = false; net.swing = null; state = 'pitch'; }
  else if (m.k === 'live') {
    if (!play) SFX.bat();
    const phase = play && play.phase;
    play = m.play; state = 'live';
    if (play.phase === phase) return;
  } else if (m.k === 'over') { play = null; pitch = null; if (!wasOver) endGame(); return; }
  showControls();
}
const umpireFor = words => { if (/STRIKE|BALL|WALK/.test(words)) umpire(words); else if (/HOME RUN/.test(words)) SFX.homer(); };

// the guest moves things along between messages
function guestUpdate(dt) {
  if (swingTime > 0) swingTime -= dt;
  if (state === 'ready') timer -= dt;
  else if (state === 'meter') meter += dt / 230;
  else if (state === 'pitch') {
    pitch.t += dt / pitch.time;
    const limit = game.top ? 1 + swingRules().timing / pitch.time : 1;
    if (pitch.t >= limit) {
      if (game.top) send(Object.assign({ k: 'bat', quality: null, boost: 0, swung: pitch.swung }, net.swing));
      state = 'wait';
    }
  } else if (state === 'live') {
    const sec = dt / 1000;
    play.t += sec;
    if (play.throw) play.throw.t += sec;
    if (!(play.caught && play.t < play.get)) play.runners.forEach(r => { if (!r.out) r.d = Math.min(r.goal, r.d + r.speed * sec); });
  }
}

// ---------- leaderboard ----------
async function postScore() {
  if (!onlineReady()) return;
  try {
    const client = await loadSupabase();
    await client.from('leaderboard').upsert({ id: save.id, name: save.name, wins: save.wins, losses: save.losses, ovr: overall(), rp: save.rp, season: save.season });
  } catch (e) { console.warn('Could not post score', e); }
}
async function loadBoard(ids) {
  const client = await loadSupabase();
  let q = client.from('leaderboard').select('*').eq('season', save.season).order('rp', { ascending: false }).limit(20);
  if (ids) q = q.in('id', ids);
  const { data, error } = await q;
  if (error) throw error;
  return data;
}
