/* Moonlight Sluggers — user-controlled outfielding for pop flies.
   Uses the existing 2D projection for a deeper 2.5D fielding sequence. */
(() => {
  const originalStartLivePlay = startLivePlay;
  const originalDrawPeople = drawPeople;
  const originalShowControls = showControls;

  function nearestOutfielder(x, z) {
    return ["LF", "CF", "RF"].sort((a,b) =>
      Math.hypot(POS_SPOT[a][0]-x, POS_SPOT[a][1]-z) -
      Math.hypot(POS_SPOT[b][0]-x, POS_SPOT[b][1]-z))[0];
  }

  startLivePlay = function(kind, x, z, hang) {
    originalStartLivePlay(kind, x, z, hang);
    // When you are pitching, a high fly becomes a live fielding moment.
    if (!game || game.online || !game.top || kind !== "fly" || !play) return;
    const chaser = nearestOutfielder(x, z);
    play.userField = true;
    play.chaser = chaser;
    play.fielder = { x: POS_SPOT[chaser][0], z: POS_SPOT[chaser][1] };
    play.caught = false;
    play.outs = 0;
    play.call = "GET UNDER THE BALL!";
    play.get = play.hang;
    setGoals();
    showControls();
  };

  function moveFielder(dx, dz) {
    if (!play || !play.userField || play.phase !== "flight") return;
    const speed = 7.5;
    play.fielder.x = Math.max(-205, Math.min(205, play.fielder.x + dx * speed));
    play.fielder.z = Math.max(45, Math.min(335, play.fielder.z + dz * speed));
  }

  function attemptCatch() {
    if (!play || !play.userField || play.phase !== "flight") return;
    const distance = Math.hypot(play.fielder.x - play.x, play.fielder.z - play.z);
    const closeEnough = distance < 23;
    const timingOkay = play.t > play.hang * 0.48;
    if (closeEnough && timingOkay) {
      play.caught = true;
      play.call = "CAUGHT!";
      setGoals();
      SFX.mitt();
      umpire("Out!");
    } else {
      play.call = distance >= 23 ? "MOVE CLOSER TO THE LANDING SPOT!" : "WAIT FOR THE BALL TO COME DOWN!";
    }
  }

  const previousCamTarget = camTarget;
  camTarget = function() {
    if (play && play.userField && play.fielder) {
      return { h: 42, d: 82, f: 700, hor: 135, x: play.fielder.x * 0.35, dir: 1 };
    }
    return previousCamTarget();
  };

  const previousDraw = draw;
  draw = function() {
    previousDraw();
    if (!play || !play.userField || play.phase !== "flight" || !play.fielder) return;
    const landing = project(play.x, play.z, 0);
    const now = performance.now()/1000;
    const pulse = 1 + Math.sin(now*7)*0.12;
    ctx.save();
    ctx.strokeStyle = "rgba(255,235,120,.95)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(landing.x, landing.y, 19*pulse, 8*pulse, 0, 0, Math.PI*2); ctx.stroke();
    ctx.fillStyle = "rgba(255,220,90,.12)";
    ctx.beginPath(); ctx.ellipse(landing.x, landing.y, 19*pulse, 8*pulse, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    rr(70, 154, 340, 34, 10, "rgba(7,14,34,.82)");
    text("MOVE UNDER THE LANDING CIRCLE  •  SPACE / CATCH", 240, 176, 12, "#ffe08a");
  };

  drawPeople = function() {
    if (!play || !play.userField || !play.fielder) return originalDrawPeople();
    // Hide the automatic fielder sprite; draw the same player at the user's position.
    const old = POS_SPOT[play.chaser];
    POS_SPOT[play.chaser] = [10000, 10000];
    originalDrawPeople();
    POS_SPOT[play.chaser] = old;
    const p = project(play.fielder.x, play.fielder.z);
    const shirt = TEAMS[game.top ? 0 : 1].color;
    const nearing = Math.hypot(play.fielder.x-play.x, play.fielder.z-play.z) < 25;
    person(p.x, p.y, p.s * 1.25, shirt, nearing ? "catch" : "run", play.t * 12, 4);
  };

  showControls = function() {
    originalShowControls();
    if (!play || !play.userField || play.phase !== "flight") return;
    const pad = document.createElement("div");
    pad.className = "field-pad";
    const addMove = (label, dx, dz) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = label;
      b.addEventListener("click", () => moveFielder(dx, dz));
      pad.appendChild(b);
    };
    addMove("▲", 0, 1);
    addMove("◀", -1, 0);
    addMove("▼", 0, -1);
    addMove("▶", 1, 0);
    const catchButton = document.createElement("button");
    catchButton.type = "button"; catchButton.className = "catch-ball";
    catchButton.textContent = "CATCH!";
    catchButton.addEventListener("click", attemptCatch);
    ui.appendChild(pad);
    ui.appendChild(catchButton);
  };

  const style = document.createElement("style");
  style.textContent = `
    .field-pad { position:absolute; left:14px; bottom:88px; display:grid; grid-template-columns:repeat(2,48px); gap:5px; pointer-events:auto; }
    .field-pad button { min-height:42px; padding:4px; font-size:20px; border-radius:12px; }
    .catch-ball { position:absolute; right:16px; bottom:92px; min-width:112px; min-height:54px; font-size:17px; pointer-events:auto; }
    @media (max-height:600px) { .field-pad { bottom:76px; } .catch-ball { bottom:80px; } }
  `;
  document.head.appendChild(style);

  addEventListener("keydown", e => {
    if (!play || !play.userField || play.phase !== "flight") return;
    const keys = {
      ArrowLeft:[-1,0], a:[-1,0], ArrowRight:[1,0], d:[1,0],
      ArrowUp:[0,1], w:[0,1], ArrowDown:[0,-1], s:[0,-1]
    };
    const move = keys[e.key];
    if (move) { e.preventDefault(); moveFielder(move[0], move[1]); }
    if (e.code === "Space" || e.key.toLowerCase() === "e") { e.preventDefault(); attemptCatch(); }
  });
})();