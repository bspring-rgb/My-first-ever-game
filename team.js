// team.js - your saved data, players, upgrades, shop, career, missions and rankings
const SAVE_KEY = 'moonlight-sluggers';
const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Superstar'];
const RARITY_COLOR = { Common: '#c8cbd8', Uncommon: '#7ee08a', Rare: '#6fb3f2', Epic: '#c58bff', Legendary: '#ffb347', Superstar: '#ff6f91' };
const ABILITIES = { 'Eagle Eye': 'con', 'Moon Shot': 'pow', 'Jet Shoes': 'spd', 'Vacuum': 'fld', 'Cannon': 'arm', 'Fireballer': 'velo', 'Painter': 'ctl', 'Wipeout': 'brk' };
const STAT_NAMES = { con: 'Contact', pow: 'Power', spd: 'Speed', fld: 'Fielding', arm: 'Throwing', velo: 'Velocity', ctl: 'Control', brk: 'Break' };

// every player you can collect
const CARDS = {};
function card(p, rarity, ability) { CARDS[p.name] = Object.assign({ rarity, ability }, p); }
const STARTERS = HOME_ROSTER.hitters.concat(HOME_ROSTER.pitchers).map(p => p.name);
HOME_ROSTER.hitters.forEach((p, i) => card(p, i < 6 ? 'Common' : 'Uncommon', ['Jet Shoes', 'Eagle Eye', 'Moon Shot', 'Moon Shot', 'Cannon', 'Cannon', 'Jet Shoes', 'Eagle Eye', 'Vacuum'][i]));
HOME_ROSTER.pitchers.forEach((p, i) => card(p, 'Uncommon', ['Fireballer', 'Painter', 'Wipeout'][i]));
card(hitter('Jory Banks', 'C', 66, 66, 45, 78, 82), 'Common', 'Cannon');
card(hitter('Elio Marsh', 'SS', 72, 55, 78, 76, 72), 'Uncommon', 'Vacuum');
card(pitcher('Penny Stroud', 72, 76, 70), 'Uncommon', 'Painter');
card(hitter('Rafa Ibarra', '2B', 82, 58, 80, 84, 70), 'Rare', 'Eagle Eye');
card(hitter('Dex Molloy', '1B', 72, 90, 46, 68, 64), 'Rare', 'Moon Shot');
card(hitter('Sunny Okafor', 'CF', 76, 62, 94, 86, 70), 'Rare', 'Jet Shoes');
card(pitcher('Ivo Petrak', 84, 76, 76), 'Rare', 'Wipeout');
card(hitter('Lark Whitman', 'LF', 86, 74, 82, 76, 72), 'Epic', 'Eagle Eye');
card(hitter('Boone Ashby', 'DH', 70, 97, 44, 50, 60), 'Epic', 'Moon Shot');
card(hitter('Teo Vargas', '3B', 82, 82, 66, 86, 90), 'Epic', 'Cannon');
card(pitcher('Nyla Frost', 80, 92, 86), 'Epic', 'Painter');
card(hitter('Atlas Greer', 'RF', 86, 92, 74, 80, 94), 'Legendary', 'Moon Shot');
card(hitter('Zuri Kincaid', 'SS', 92, 76, 90, 94, 86), 'Legendary', 'Vacuum');
card(pitcher('Orion Blaze', 96, 84, 86), 'Legendary', 'Fireballer');
card(hitter('Nova Castellan', 'CF', 95, 90, 96, 92, 88), 'Superstar', 'Jet Shoes');
card(hitter('Kingsley Thunder', '1B', 90, 99, 62, 82, 80), 'Superstar', 'Moon Shot');
card(pitcher('Comet Reyes', 97, 93, 95), 'Superstar', 'Wipeout');

const newEntry = () => ({ lvl: 1, xp: 0, pts: 0, up: {}, evo: 0, nick: '' });
const today = () => new Date().toLocaleDateString('en-CA');
const DEFAULTS = {
  name: 'Player', team: 'Comets', color: '#e8912d', logo: '⭐', coins: 0, gems: 10, xp: 0, wins: 0, losses: 0,
  innings: 9, level: 'Normal', sound: true, rp: 0, season: today().slice(0, 7), friends: [], id: '',
  owned: {}, lineup: [], pitcher: 'Ace Delgado', missions: null, lastLogin: '', streak: 0,
  league: 0, leagueWins: 0, items: [], gear: { bat: '#d9a867', glove: '#7a4a22', helmet: '', pants: '#e9e9ee', stadium: 'Night' },
};
let save = JSON.parse(JSON.stringify(DEFAULTS));
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY))); } catch (e) { /* no save yet */ }
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* saving is blocked */ } }
STARTERS.forEach(n => save.owned[n] = save.owned[n] || newEntry());
if (save.lineup.length !== 9) save.lineup = HOME_ROSTER.hitters.map(p => ({ name: p.name, pos: p.pos }));
if (!save.id) save.id = Math.random().toString(36).slice(2, 8).toUpperCase();

const displayName = n => (save.owned[n] && save.owned[n].nick) || n;
const escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const statKeys = c => c.pos === 'P' ? ['velo', 'ctl', 'brk'] : ['con', 'pow', 'spd', 'fld', 'arm'];
const GEAR_BOOST = { 'Pro Bats': 'pow', 'Gold Gloves': 'fld', 'Speed Cleats': 'spd' };

// a player's real ratings after levels, training, ability and equipment
function statsOf(name) {
  const c = CARDS[name], o = save.owned[name] || newEntry(), out = {};
  for (const k of statKeys(c)) {
    let v = c[k] + Math.floor(o.lvl / 5) + (o.up[k] || 0) * 2 + o.evo * 3;
    if (ABILITIES[c.ability] === k) v += 3 + RARITIES.indexOf(c.rarity);
    for (const item in GEAR_BOOST) if (GEAR_BOOST[item] === k && save.items.includes(item)) v += 3;
    out[k] = Math.min(99, v);
  }
  return out;
}
const rating = name => { const s = Object.values(statsOf(name)); return Math.round(s.reduce((a, b) => a + b, 0) / s.length); };
const overall = () => Math.round((save.lineup.reduce((s, l) => s + rating(l.name), 0) + rating(save.pitcher)) / 10);

function myRoster() {
  const make = (n, pos) => Object.assign({ con: 30, pow: 25, spd: 45, fld: 60, arm: 70 }, statsOf(n), { name: displayName(n), pos, rarity: CARDS[n].rarity });
  return { hitters: save.lineup.map(l => make(l.name, l.pos)), pitchers: [make(save.pitcher, 'P')] };
}

// ---------- career, missions, daily reward, season ----------
const LEAGUES = [
  { name: 'Beginner League', opp: 'Sprouts', color: '#3f9e55', boost: -12, mult: 1 },
  { name: 'Rookie League', opp: 'Otters', color: '#8a5a33', boost: -5, mult: 1.2 },
  { name: 'Pro League', opp: 'Owls', color: '#2f62b8', boost: 1, mult: 1.5 },
  { name: 'All-Star League', opp: 'Wolves', color: '#555d70', boost: 7, mult: 1.8 },
  { name: 'Superstar League', opp: 'Vipers', color: '#7a2fb8', boost: 13, mult: 2.2 },
  { name: 'Legends League', opp: 'Titans', color: '#b82f3f', boost: 19, mult: 3 },
];
const MISSIONS = [
  { key: 'homers', text: 'Hit 3 home runs', goal: 3, coins: 150, gems: 3 },
  { key: 'wins', text: 'Win 2 games', goal: 2, coins: 200, gems: 3 },
  { key: 'ks', text: 'Strike out 5 batters', goal: 5, coins: 120, gems: 2 },
  { key: 'hits', text: 'Get 5 hits', goal: 5, coins: 100, gems: 2 },
  { key: 'online', text: 'Win an online match', goal: 1, coins: 250, gems: 5 },
];
function missions() {
  if (!save.missions || save.missions.day !== today()) save.missions = { day: today(), progress: {}, claimed: {} };
  return save.missions;
}
function checkSeason() {
  const month = today().slice(0, 7);
  if (save.season === month) return '';
  const prize = Math.floor(save.rp / 2);
  save.coins += prize; save.rp = 0; save.season = month; store();
  return prize ? `New season! You earned ${prize} coins for last season.` : '';
}

// ---------- screens ----------
function panel(title, html = '') {
  state = 'menu'; game = null; play = null; cam = BAT_CAM; ui.innerHTML = '';
  return add('div', 'panel', `<h2>${title}</h2>${html}`);
}
const back = (p, to = mainMenu) => p.appendChild(button('BACK', to, 'blue'));
const stars = n => '★'.repeat(n);
function cardRow(name) {
  const c = CARDS[name], o = save.owned[name];
  return `<b style="color:${RARITY_COLOR[c.rarity]}">${escapeHtml(displayName(name))}</b> · ${c.pos} · ${rating(name)} OVR<br><small>${c.rarity}${o ? ' · Lv ' + o.lvl + ' ' + stars(o.evo) : ' · not owned'}</small>`;
}
function tile(p, html, onClick) {
  const b = button('', onClick, 'card');
  b.innerHTML = html;
  p.appendChild(b);
  return b;
}
// a small picture of the player in uniform
function portrait(name) {
  const c = CARDS[name], i = Object.keys(CARDS).indexOf(name), fancy = RARITIES.indexOf(c.rarity);
  const cap = fancy >= 4 ? '#ffd700' : fancy === 3 ? '#c58bff' : save.color;
  const skin = ['#f1c9a0', '#d9a066', '#a86f45', '#6f4527'][i % 4];
  return `<svg viewBox="0 0 100 110" width="130" style="display:block;margin:auto">
    ${fancy >= 2 ? `<circle cx="50" cy="55" r="50" fill="${RARITY_COLOR[c.rarity]}" opacity=".3"/>` : ''}
    <path d="M18 110 Q20 72 50 70 Q80 72 82 110Z" fill="${save.color}"/>
    <circle cx="50" cy="45" r="30" fill="${skin}"/><path d="M19 40 Q22 8 50 9 Q78 8 81 40Z" fill="${cap}"/>
    <rect x="45" y="33" width="42" height="7" rx="3" fill="${cap}"/>
    <circle cx="40" cy="50" r="4" fill="#222"/><circle cx="61" cy="50" r="4" fill="#222"/>
    <path d="M40 62 Q50 ${66 + i % 3 * 3} 61 62" stroke="#222" stroke-width="3" fill="none"/>
    <text x="50" y="100" text-anchor="middle" font-size="20" font-weight="800" fill="#fff">${save.logo}</text></svg>`;
}

function collection() {
  const have = Object.keys(save.owned).length;
  const p = panel('Player Collection', `<p>${have} of ${Object.keys(CARDS).length} players. Tap one to inspect.</p>`);
  Object.keys(CARDS).sort((a, b) => RARITIES.indexOf(CARDS[b].rarity) - RARITIES.indexOf(CARDS[a].rarity))
    .forEach(n => tile(p, cardRow(n), () => inspect(n, collection)));
  back(p);
}

const xpNeeded = lvl => 50 + lvl * 10;
function inspect(name, from) {
  const c = CARDS[name], o = save.owned[name], s = statsOf(name);
  const p = panel(escapeHtml(displayName(name)), portrait(name) +
    `<p style="text-align:center"><b style="color:${RARITY_COLOR[c.rarity]}">${c.rarity}</b> ${c.pos} · ${rating(name)} OVR<br>
    Ability: ${c.ability} (+${3 + RARITIES.indexOf(c.rarity)} ${STAT_NAMES[ABILITIES[c.ability]]})</p>` +
    (o ? `<p style="text-align:center">Level ${o.lvl} · XP ${o.xp}/${xpNeeded(o.lvl)} · Training points ${o.pts} ${stars(o.evo)}</p>` : '<p style="text-align:center">Get this player from packs in the Shop.</p>'));
  for (const k of statKeys(c)) {
    const row = document.createElement('div');
    row.className = 'stat';
    row.innerHTML = `<span>${STAT_NAMES[k]}</span><div class="bar"><i style="width:${s[k]}%"></i></div><b>${s[k]}</b>`;
    if (o && o.pts > 0 && s[k] < 99) row.appendChild(button('+', () => { o.pts--; o.up[k] = (o.up[k] || 0) + 1; store(); inspect(name, from); }));
    p.appendChild(row);
  }
  if (o) {
    const need = o.evo === 0 ? 10 : 25, cost = o.evo === 0 ? 500 : 1500;
    if (o.evo < 2) p.appendChild(button(`EVOLVE (level ${need}, ${cost} coins)`, () => {
      if (o.lvl < need) return toast('Reach level ' + need + ' first');
      if (save.coins < cost) return toast('Not enough coins');
      save.coins -= cost; o.evo++; store(); burst(); SFX.homer(); inspect(name, from);
    }));
    const input = document.createElement('input');
    input.maxLength = 16; input.value = displayName(name);
    p.appendChild(input);
    p.appendChild(button('RENAME', () => { o.nick = input.value.trim(); store(); inspect(name, from); }, 'blue'));
  }
  back(p, from);
}

function upgrades() {
  const p = panel('Upgrades', `<p>Players earn XP in games. Each level gives 1 training point. 🪙 ${save.coins}</p>`);
  Object.keys(save.owned).sort((a, b) => save.owned[b].pts - save.owned[a].pts)
    .forEach(n => tile(p, cardRow(n) + ` · <b>${save.owned[n].pts} points</b>`, () => inspect(n, upgrades)));
  back(p);
}

function select(p, label, options, value, onChange) {
  const l = document.createElement('label');
  l.textContent = label;
  const s = document.createElement('select');
  options.forEach(([v, t]) => s.add(new Option(t, v, false, v === value)));
  s.addEventListener('change', () => onChange(s.value));
  l.appendChild(s);
  p.appendChild(l);
  return s;
}

function myTeam(scroll = 0) {
  const p = panel(`${save.logo} ${escapeHtml(save.team)} · ${overall()} OVR`);
  const redraw = () => { store(); myTeam(p.scrollTop); };
  const hitters = Object.keys(save.owned).filter(n => CARDS[n].pos !== 'P');
  const label = n => `${displayName(n)} (${rating(n)} ${CARDS[n].pos})`;
  save.lineup.forEach((slot, i) => {
    select(p, `Batting ${i + 1}: plays ${slot.pos}`, hitters.map(n => [n, label(n)]), slot.name, v => {
      const other = save.lineup.find(l => l.name === v);
      if (other) other.name = slot.name;   // swap the two players
      slot.name = v; redraw();
    });
    select(p, '', POSITIONS.map(x => [x, 'Position: ' + x]), slot.pos, v => {
      save.lineup.find(l => l.pos === v).pos = slot.pos; slot.pos = v; redraw();
    });
  });
  select(p, 'Starting pitcher', Object.keys(save.owned).filter(n => CARDS[n].pos === 'P').map(n => [n, label(n)]), save.pitcher, v => { save.pitcher = v; redraw(); });
  const bench = Object.keys(save.owned).filter(n => n !== save.pitcher && !save.lineup.some(l => l.name === n));
  p.insertAdjacentHTML('beforeend', `<p><b>Bench:</b> ${bench.map(n => escapeHtml(displayName(n))).join(', ') || 'empty'}</p>`);
  p.appendChild(button('COMPARE PLAYERS', () => compare(save.lineup[0].name, save.lineup[1].name)));
  back(p);
  p.scrollTop = scroll;
}

function compare(a, b) {
  const p = panel('Compare');
  const options = Object.keys(save.owned).map(n => [n, displayName(n)]);
  select(p, 'Player 1', options, a, v => compare(v, b));
  select(p, 'Player 2', options, b, v => compare(a, v));
  const sa = statsOf(a), sb = statsOf(b), keys = [...new Set([...statKeys(CARDS[a]), ...statKeys(CARDS[b])])];
  const cell = (v, w) => `<td style="color:${v > w ? '#4fd18b' : '#fff'}">${v ?? '-'}</td>`;
  p.insertAdjacentHTML('beforeend', `<table>${keys.map(k => `<tr>${cell(sa[k], sb[k])}<th>${STAT_NAMES[k]}</th>${cell(sb[k], sa[k])}</tr>`).join('')}
    <tr>${cell(rating(a), rating(b))}<th>Overall</th>${cell(rating(b), rating(a))}</tr></table>`);
  back(p, () => myTeam());
}

function career() {
  const L = LEAGUES[save.league];
  const p = panel('Career Mode', `<p>Win 3 games to move up.</p>` + LEAGUES.map((l, i) =>
    `<p style="opacity:${i <= save.league ? 1 : 0.45}">${i < save.league ? '✅' : i === save.league ? '▶️' : '🔒'} <b>${l.name}</b> vs ${l.opp}<br><small>Rewards x${l.mult}</small></p>`).join(''));
  p.appendChild(button(`PLAY ${L.opp.toUpperCase()} (${save.leagueWins}/3 wins)`, () => startMatch('career')));
  back(p);
}

function missionScreen() {
  const m = missions();
  const p = panel('Daily Missions', `<p>Login streak: ${save.streak} day(s). 🪙 ${save.coins} 💎 ${save.gems}</p>`);
  if (save.lastLogin !== today()) p.appendChild(button('CLAIM DAILY REWARD', () => {
    const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('en-CA');
    save.streak = save.lastLogin === yesterday ? save.streak + 1 : 1;
    save.lastLogin = today();
    const coins = 100 + Math.min(save.streak, 7) * 20;
    save.coins += coins; save.gems += 2; store(); SFX.win(); missionScreen(); toast(`+${coins} coins, +2 gems`);
  }));
  MISSIONS.forEach(q => {
    const n = Math.min(q.goal, m.progress[q.key] || 0);
    p.insertAdjacentHTML('beforeend', `<p><b>${q.text}</b> (${n}/${q.goal})<br><small>${q.coins} coins, ${q.gems} gems</small></p><div class="bar"><i style="width:${n / q.goal * 100}%"></i></div>`);
    if (n >= q.goal && !m.claimed[q.key]) p.appendChild(button('CLAIM', () => {
      m.claimed[q.key] = true; save.coins += q.coins; save.gems += q.gems; store(); SFX.win(); missionScreen();
    }));
  });
  back(p);
}

// ---------- shop ----------
const PACKS = [
  { name: 'Bronze Pack', price: 300, money: 'coins', odds: [55, 28, 12, 4, 0.9, 0.1] },
  { name: 'Gold Pack', price: 900, money: 'coins', odds: [20, 30, 30, 15, 4, 1] },
  { name: 'Star Pack', price: 30, money: 'gems', odds: [0, 0, 50, 32, 14, 4] },
];
const ITEMS = [
  ['Pro Bats', 800, '+3 power for your team'], ['Gold Gloves', 800, '+3 fielding'], ['Speed Cleats', 800, '+3 speed'],
  ['Black Bat', 200, 'bat', '#222222'], ['Pink Bat', 200, 'bat', '#ff77aa'], ['Red Glove', 200, 'glove', '#c0392b'], ['Blue Glove', 200, 'glove', '#2456c9'],
  ['Gold Helmet', 400, 'helmet', '#ffd700'], ['Black Helmet', 250, 'helmet', '#1b1b22'], ['Gray Uniform', 300, 'pants', '#9aa0ad'], ['Black Uniform', 300, 'pants', '#33363f'],
  ['Sunset Stadium', 500, 'stadium', 'Sunset'], ['Day Stadium', 500, 'stadium', 'Day'],
];
function openPack(pack) {
  let roll = Math.random() * 100, r = 0;
  while (r < 5 && roll >= pack.odds[r]) roll -= pack.odds[r++];
  const pool = Object.keys(CARDS).filter(n => CARDS[n].rarity === RARITIES[r]);
  const name = pool[Math.floor(Math.random() * pool.length)];
  const dupe = !!save.owned[name];
  if (dupe) save.owned[name].pts += 2; else save.owned[name] = newEntry();
  save[pack.money] -= pack.price;
  store();
  const p = panel('Opening...', '<div class="shake">🎁</div>');
  setTimeout(() => {
    if (!p.isConnected) return;
    p.innerHTML = `<h2 style="color:${RARITY_COLOR[RARITIES[r]]}">${RARITIES[r]}!</h2><div class="reveal">${portrait(name)}<h2>${name}</h2></div>
      <p style="text-align:center">${dupe ? 'Already owned: +2 training points' : 'New player!'}</p>`;
    r >= 3 ? (SFX.homer(), burst()) : SFX.win();
    back(p, shop);
  }, 1200);
}
function shop() {
  const p = panel('Shop', `<p>🪙 ${save.coins} · 💎 ${save.gems}<br><small>Game money only. Nothing costs real money.</small></p>`);
  PACKS.forEach(k => {
    p.insertAdjacentHTML('beforeend', `<p><b>${k.name}</b><br><small>${RARITIES.map((r, i) => r + ' ' + k.odds[i] + '%').join(' · ')}</small></p>`);
    p.appendChild(button(`OPEN (${k.price} ${k.money})`, () => save[k.money] >= k.price ? openPack(k) : toast('Not enough ' + k.money)));
  });
  p.insertAdjacentHTML('beforeend', '<h2>Equipment and style</h2>');
  ITEMS.forEach(([name, price, a, value]) => {
    const owned = save.items.includes(name);
    tile(p, `<b>${name}</b> · ${owned ? (value ? 'owned, tap to use' : 'owned') : price + ' coins'}<br><small>${value ? 'Changes your ' + a : a}</small>`, () => {
      if (!owned) {
        if (save.coins < price) return toast('Not enough coins');
        save.coins -= price; save.items.push(name);
      }
      if (value) save.gear[a] = value;
      store(); applyStyle(); const top = p.scrollTop; shop(); ui.querySelector('.panel').scrollTop = top;
    });
  });
  back(p);
}

function customize() {
  const p = panel('Customize', `<p>Rename players from their page in Player Collection. Buy more styles in the Shop.</p>`);
  const name = document.createElement('input');
  name.maxLength = 10; name.value = save.team;
  const color = document.createElement('input');
  color.type = 'color'; color.value = save.color; color.style.height = '44px';
  p.append('Team name', name, 'Team color', color);
  select(p, 'Logo', ['⭐', '🌙', '⚡', '🔥', '🦅', '🐻', '🐉'].map(x => [x, x]), save.logo, v => save.logo = v);
  const gearChoice = (label, key, basic) => {
    const owned = ITEMS.filter(i => i[2] === key && save.items.includes(i[0])).map(i => [i[3], i[0]]);
    select(p, label, [[basic, 'Standard'], ...owned], save.gear[key], v => save.gear[key] = v);
  };
  gearChoice('Bat', 'bat', '#d9a867'); gearChoice('Glove', 'glove', '#7a4a22'); gearChoice('Helmet', 'helmet', '');
  gearChoice('Uniform pants', 'pants', '#e9e9ee'); gearChoice('Stadium', 'stadium', 'Night');
  p.appendChild(button('SAVE', () => { save.team = name.value.trim() || 'Comets'; save.color = color.value; store(); applyStyle(); mainMenu(); }));
}

// ---------- rankings ----------
function rankings(tab = 'global') {
  const games = save.wins + save.losses;
  const note = checkSeason();
  const p = panel('Rankings', `<p>${note}</p><p>Season ${save.season}<br><b>${save.rp}</b> ranking points · ${save.wins} W ${save.losses} L · ${games ? Math.round(save.wins / games * 100) : 0}% · ${overall()} OVR<br>Your friend code: <b>${save.id}</b></p>`);
  const list = document.createElement('div');
  p.appendChild(list);
  if (!onlineReady()) list.innerHTML = '<p><i>Leaderboards need Supabase. See the README.</i></p>';
  else {
    p.appendChild(button(tab === 'global' ? 'SHOW FRIENDS' : 'SHOW GLOBAL', () => rankings(tab === 'global' ? 'friends' : 'global')));
    const input = document.createElement('input');
    input.placeholder = "Friend's code"; input.maxLength = 6;
    p.appendChild(input);
    p.appendChild(button('ADD FRIEND', () => {
      const code = input.value.trim().toUpperCase();
      if (code && !save.friends.includes(code)) save.friends.push(code);
      store(); rankings('friends');
    }, 'blue'));
    list.textContent = 'Loading...';
    loadBoard(tab === 'friends' ? [save.id, ...save.friends] : null).then(rows => {
      list.innerHTML = `<h2>${tab === 'global' ? 'Global' : 'Friends'}</h2><table><tr><th>#</th><th>Name</th><th>W</th><th>L</th><th>Win%</th><th>OVR</th><th>Pts</th></tr>${rows.map((r, i) =>
        `<tr><td>${i + 1}</td><td>${escapeHtml(r.name)}</td><td>${r.wins}</td><td>${r.losses}</td><td>${Math.round(r.wins / Math.max(1, r.wins + r.losses) * 100)}</td><td>${r.ovr}</td><td>${r.rp}</td></tr>`).join('')}</table>`;
    }).catch(e => list.textContent = 'Could not load the leaderboard: ' + e.message);
  }
  back(p);
}
