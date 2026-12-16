/* Moonlight Sluggers — gameplay and presentation upgrade.
   Canvas-based 2.5D cartoon baseball presentation with hands-on fielding. */
(() => {
  const style = document.createElement('style');
  style.textContent = `
    html,body { background: radial-gradient(ellipse at 50% 12%,#294b7d 0%,#101c37 48%,#050914 100%) !important; }
    #wrap { border: 2px solid rgba(255,220,150,.5); border-radius: 22px; box-shadow: 0 28px 75px rgba(0,0,0,.65),0 0 28px rgba(72,145,230,.18); }
    .profile { top: 12px; left: 13px; right: 13px; padding: 9px 13px; border-radius: 13px; background: linear-gradient(110deg,rgba(7,17,39,.96),rgba(28,54,91,.96)); border: 1px solid rgba(255,218,140,.48); box-shadow: 0 6px 18px rgba(0,0,0,.38),inset 0 1px rgba(255,255,255,.16); font-size: 13px; }
    .profile small { color:#c9d9f5; font-weight:650; }
    .menu { top: 300px !important; left: 13px !important; right: 13px !important; bottom: 13px; padding: 13px !important; gap: 7px !important; grid-template-columns:1fr 1fr; align-content:start; border-radius:20px; background:linear-gradient(155deg,rgba(15,34,65,.97),rgba(4,12,28,.98)) !important; border:1px solid rgba(255,216,139,.5) !important; box-shadow:0 18px 38px rgba(0,0,0,.48),inset 0 1px rgba(255,255,255,.15) !important; backdrop-filter:blur(8px); }
    .menu:before { content:"CLUBHOUSE  /  MAIN MENU"; grid-column:1/-1; color:#b9cbed; font:900 10px system-ui; letter-spacing:2.2px; padding:0 3px 2px; text-align:left; }
    .menu button { min-height:42px !important; padding:8px 5px !important; border-radius:11px !important; border:1px solid rgba(183,211,250,.28) !important; background:linear-gradient(180deg,#45699b 0%,#27456f 55%,#182f51 100%) !important; color:#f7faff !important; box-shadow:0 4px 0 #0b1b32,0 7px 12px rgba(0,0,0,.24),inset 0 1px rgba(255,255,255,.18) !important; font-size:13px !important; font-weight:900 !important; letter-spacing:.65px; text-shadow:0 1px 2px rgba(0,0,0,.45); }
    .menu button:first-of-type { grid-column:1/-1; min-height:53px !important; font-size:21px !important; letter-spacing:1.8px; color:#243047 !important; background:linear-gradient(180deg,#ffe8a8 0%,#ffc95c 48%,#e99a32 100%) !important; border-color:#fff0c8 !important; box-shadow:0 5px 0 #9b5d1d,0 9px 18px rgba(255,177,60,.2),inset 0 1px rgba(255,255,255,.75) !important; }
    .menu button:active { transform:translateY(3px); }
    .panel { background:linear-gradient(150deg,rgba(19,40,74,.99),rgba(4,11,27,.99)) !important; border:1px solid rgba(255,214,133,.42) !important; }
    .row { bottom:12px; gap:7px; }
    .row button { min-height:48px; border-radius:12px; }
    .field-pad { display:grid; grid-template-columns:repeat(3,48px); grid-template-rows:repeat(2,44px); gap:5px; position:absolute; left:12px; bottom:80px; pointer-events:auto; }
    .field-pad button { min-height:42px; padding:2px; font-size:18px; border-radius:10px; touch-action:none; }
    .field-pad button:nth-child(1) { grid-column:2; grid-row:1; }
    .field-pad button:nth-child(2) { grid-column:1; grid-row:2; }
    .field-pad button:nth-child(3) { grid-column:2; grid-row:2; }
    .field-pad button:nth-child(4) { grid-column:3; grid-row:2; }
    .catch-ball { position:absolute; right:14px; bottom:86px; min-width:112px; min-height:52px; font-size:15px; border-radius:12px; pointer-events:auto; }
    @media (max-height:600px) { .field-pad { bottom:72px; } .catch-ball { bottom:76px; } }
  `;
  document.head.appendChild(style);

  // A cleaner batter's view: the catcher is deliberately kept out of the camera lane.
  if (typeof catcherBack === 'function') {
    const oldCatcherBack = catcherBack;
    catcherBack = function(...args) {
      if (game && iAmBatting() && cam.dir > 0) return;
      return oldCatcherBack(...args);
    };
  }

  // Fielding starts with the closest defender. Fly balls go to an outfielder;
  // grounders and liners use the closest available fielder.
  const oldStartLivePlay = startLivePlay;
  function pickFielder(kind, x, z) {
    const candidates = kind === 'fly' ? ['LF','CF','RF'] :
      ['P','1B','2B','SS','3B','LF','CF','RF'];
    return candidates.reduce((best,pos) => {
      const p = POS_SPOT[pos], b = POS_SPOT[best];
      return Math.hypot(p[0]-x,p[1]-z) < Math.hypot(b[0]-x,b[1]-z) ? pos : best;
    }, candidates[0]);
  }
  startLivePlay = function(kind,x,z,hang) {
    oldStartLivePlay(kind,x,z,hang);
    if (!game || game.online || !game.top || !play || kind === 'homer') return;
    const fielder = pickFielder(kind,play.x,play.z);
    play.userField = true;
    play.chaser = fielder;
    play.holder = fielder;
    play.fieldPos = { x:POS_SPOT[fielder][0], z:POS_SPOT[fielder][1] };
    play.fielder = { x:play.fieldPos.x, z:play.fieldPos.z };
    play.caught = false;
    play.outs = 0;
    play.call = kind === 'fly' ? 'GET UNDER IT!' : 'MOVE TO THE BALL!';
    play.fieldDeadline = Math.max(play.hang,play.get) + 2.6;
    play.get = play.fieldDeadline;
    setGoals();
    showControls();
  };

  const keys = new Set();
  const moveKeys = {
    arrowleft:[-1,0], a:[-1,0], arrowright:[1,0], d:[1,0],
    arrowup:[0,1], w:[0,1], arrowdown:[0,-1], s:[0,-1]
  };
  addEventListener('keydown', e => {
    if (!game || !play || !play.userField || state !== 'live') return;
    const k = e.key.toLowerCase();
    if (moveKeys[k] && play.phase === 'flight') {
      keys.add(k); e.preventDefault();
    }
    if ((e.code === 'Space' || k === 'e') && play.phase === 'flight') {
      e.preventDefault();
      e.stopImmediatePropagation();
      tryFieldNow();
    }
  }, true);
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  function moveFieldPlayer(sec) {
    if (!play || !play.userField || play.phase !== 'flight') return;
    let dx=0,dz=0;
    for (const k of keys) {
      const v=moveKeys[k];
      if (v) { dx+=v[0]; dz+=v[1]; }
    }
    const mag=Math.hypot(dx,dz) || 1;
    const speed=58;
    play.fieldPos.x=Math.max(-218,Math.min(218,play.fieldPos.x+dx/mag*speed*sec));
    play.fieldPos.z=Math.max(12,Math.min(345,play.fieldPos.z+dz/mag*speed*sec));
    play.fielder.x=play.fieldPos.x;
    play.fielder.z=play.fieldPos.z;
  }

  function secureBall() {
    if (!play || !play.userField || play.phase !== 'flight') return false;
    const dist=Math.hypot(play.fieldPos.x-play.x,play.fieldPos.z-play.z);
    if (dist > 22 || play.t < (play.kind === 'fly' || play.kind === 'line' ? play.hang*.58 : .08)) {
      play.call='GET CLOSER TO THE BALL!';
      return false;
    }
    const airborne=(play.kind==='fly'||play.kind==='line') && play.t <= play.hang+.12;
    play.phase='held';
    play.get=play.t;
    play.at=[play.fieldPos.x,play.fieldPos.z];
    play.holder=play.chaser;
    play.caught=airborne;
    play.call=airborne?'CAUGHT!':'BALL SECURED!';
    if (airborne) {
      play.outs=0;
      setGoals();
      SFX.mitt();
      umpire('Out!');
    } else {
      SFX.mitt();
    }
    showControls();
    return true;
  }
  function tryFieldNow() { secureBall(); }
  const oldUpdatePlay = updatePlay;
  updatePlay = function(sec) {
    if (play && play.userField && play.phase === 'flight') {
      moveFieldPlayer(sec);
      const distance=Math.hypot(play.fieldPos.x-play.x,play.fieldPos.z-play.z);
      const readyTime=(play.kind==='fly'||play.kind==='line')?play.hang*.62:.08;
      if (distance < 18 && play.t >= readyTime) secureBall();
      else if (play.t >= play.fieldDeadline) {
        // If the user does not reach it, the ball is eventually gathered at its resting spot.
        play.phase='held'; play.get=play.t; play.at=[play.x,play.z];
        play.holder=play.chaser; play.call='BALL PICKED UP — MAKE A THROW!';
        showControls();
      }
    }
    oldUpdatePlay(sec);
  };

  // Follow the controlled fielder with the wide field camera.
  const oldCamTarget=camTarget;
  camTarget=function() {
    if (play && play.userField && play.fieldPos) {
      return Object.assign({},CAMS.field,{x:play.fieldPos.x*.38});
    }
    return oldCamTarget();
  };

  // Draw only one controlled fielder; the normal AI movement for that player is disabled.
  const oldDrawPeople=drawPeople;
  drawPeople=function() {
    if (game && iAmBatting() && play && !play.userField) {
      const catcher=POS_SPOT.C;
      delete POS_SPOT.C;
      oldDrawPeople();
      POS_SPOT.C=catcher;
      return;
    }
    if (!play || !play.userField || !play.fieldPos) return oldDrawPeople();
    const oldChaser=play.chaser, oldUserField=play.userField;
    play.chaser='__USER_CONTROLLED__';
    play.userField=false;
    oldDrawPeople();
    play.userField=oldUserField;
    play.chaser=oldChaser;
    const p=project(play.fieldPos.x,play.fieldPos.z);
    const teamColor=TEAMS[0].color;
    const pose=play.phase==='flight' && Math.hypot(play.fieldPos.x-play.x,play.fieldPos.z-play.z)<26 ? 'catch' :
      play.phase==='throw' ? 'throw' : 'run';
    person(p.x,p.y,p.s*1.32,teamColor,pose,play.t*12,4);
  };

  // Replace the earlier experimental controls with a clear directional pad.
  const oldShowControls=showControls;
  showControls=function() {
    oldShowControls();
    ui.querySelectorAll('.field-pad,.catch-ball').forEach(el=>el.remove());
    if (!game || !play || !play.userField || state!=='live' || play.phase!=='flight') return;
    const pad=document.createElement('div');
    pad.className='field-pad';
    const addMove=(label,key) => {
      const b=document.createElement('button');
      b.type='button'; b.textContent=label; b.className='blue';
      const down=e=>{e.preventDefault();keys.add(key);};
      const up=e=>{e.preventDefault();keys.delete(key);};
      b.addEventListener('pointerdown',down);
      ['pointerup','pointercancel','pointerleave'].forEach(type=>b.addEventListener(type,up));
      pad.appendChild(b);
    };
    addMove('▲','w'); addMove('◀','a'); addMove('▼','s'); addMove('▶','d');
    const catchButton=document.createElement('button');
    catchButton.type='button'; catchButton.className='catch-ball'; catchButton.textContent='CATCH / FIELD';
    catchButton.addEventListener('click',tryFieldNow);
    ui.appendChild(pad); ui.appendChild(catchButton);
  };

  // New menu hero and in-game fielding prompts.
  const oldDraw=draw;
  draw=function() {
    oldDraw();
    if (!game) {
      const t=performance.now()/1000;
      const grad=ctx.createLinearGradient(0,72,0,292);
      grad.addColorStop(0,'rgba(4,11,28,.98)');
      grad.addColorStop(.55,'rgba(10,28,53,.94)');
      grad.addColorStop(1,'rgba(13,45,65,.20)');
      ctx.fillStyle=grad; ctx.fillRect(0,72,480,220);
      ctx.save();
      ctx.shadowColor='rgba(255,191,77,.65)'; ctx.shadowBlur=22;
      ctx.fillStyle='#fff1c9'; ctx.textAlign='center'; ctx.font='1000 39px system-ui';
      ctx.fillText('MOONLIGHT',240,151);
      ctx.fillStyle='#ffc65c'; ctx.font='1000 48px system-ui';
      ctx.fillText('SLUGGERS',240,201);
      ctx.restore();
      ctx.strokeStyle='rgba(255,222,157,.7)'; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(76,218); ctx.lineTo(404,218); ctx.stroke();
      ctx.fillStyle='#c9ddf8'; ctx.font='800 10px system-ui'; ctx.textAlign='center';
      ctx.fillText('BUILD YOUR CLUB  •  PLAY UNDER THE LIGHTS',240,237);
      ctx.save();
      ctx.globalAlpha=.95;
      person(82,284,15,save.color,'bat',Math.max(0,Math.sin(t*1.5)*1.2),1);
      person(398,284,15,'#2f62b8','windup',(Math.sin(t*2)+1)/2,2);
      ctx.restore();
    }
    if (game && play && play.userField) {
      rr(45,122,390,38,10,'rgba(5,14,31,.88)');
      const label=play.phase==='flight'?'MOVE: WASD / ARROWS     •     CATCH: SPACE':'THROW: PRESS 1–4 FOR A BASE';
      text(label,240,147,13,'#ffe3a0');
      if (play.phase==='flight') {
        const spot=project(play.x,play.z);
        ctx.save(); ctx.strokeStyle='rgba(255,226,120,.95)'; ctx.lineWidth=3;
        ctx.setLineDash([7,5]); ctx.beginPath(); ctx.ellipse(spot.x,spot.y,20,9,0,0,Math.PI*2); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      }
    }
  };

  // Restyle the live menu already created by game.js, and future menu openings.
  const oldMainMenu=mainMenu;
  mainMenu=function() { oldMainMenu(); };
  mainMenu();
})();