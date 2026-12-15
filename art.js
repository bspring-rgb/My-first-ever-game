/* Moonlight Sluggers — cartoon broadcast art layer.
   Additive renderer: keeps the original game rules and drawing API intact. */
(() => {
  const g = window;
  if (typeof drawField !== "function" || typeof person !== "function" || !g.ctx) return;
  const originalField = drawField;
  const originalPerson = person;
  const c = ctx;

  function rounded(x,y,w,h,r,fill,stroke) {
    c.beginPath(); c.roundRect(x,y,w,h,r);
    if (fill) { c.fillStyle=fill; c.fill(); }
    if (stroke) { c.strokeStyle=stroke; c.lineWidth=Math.max(1,w*.035); c.stroke(); }
  }
  function stadiumOverlay() {
    const t = performance.now()/1000;
    c.save();
    // Roof trusses and upper-deck fascia.
    const roof = c.createLinearGradient(0,0,0,116);
    roof.addColorStop(0,"rgba(3,8,24,.96)");
    roof.addColorStop(.72,"rgba(9,20,47,.86)");
    roof.addColorStop(1,"rgba(9,20,47,0)");
    c.fillStyle=roof; c.fillRect(0,0,480,116);
    c.strokeStyle="rgba(160,195,255,.20)"; c.lineWidth=2;
    c.beginPath(); c.moveTo(0,18); c.quadraticCurveTo(240,78,480,18); c.stroke();
    for(let i=0;i<13;i++){
      const x=18+i*37, y=25+Math.sin(i*.52)*8;
      c.strokeStyle="rgba(179,204,255,.12)"; c.lineWidth=2;
      c.beginPath(); c.moveTo(x,0); c.lineTo(x+((i%2)?12:-12),48); c.stroke();
      const glow=c.createRadialGradient(x,y,1,x,y,18);
      glow.addColorStop(0,"rgba(255,248,216,.34)"); glow.addColorStop(1,"rgba(255,248,216,0)");
      c.fillStyle=glow; c.beginPath(); c.arc(x,y,18,0,Math.PI*2); c.fill();
    }
    // Center scoreboard plate.
    c.shadowColor="rgba(0,0,0,.6)"; c.shadowBlur=12; c.shadowOffsetY=4;
    rounded(153,12,174,54,9,"#101b36","rgba(255,215,135,.72)");
    c.shadowBlur=0; c.shadowOffsetY=0;
    c.fillStyle="#ffd166"; c.textAlign="center"; c.font="900 10px system-ui";
    c.fillText("MOONLIGHT PARK",240,28);
    c.fillStyle="#fff"; c.font="1000 17px system-ui"; c.letterSpacing="1px";
    c.fillText("SLUGGERS",240,47);
    c.fillStyle="rgba(255,255,255,.72)"; c.font="700 6px system-ui";
    c.fillText("PLAY UNDER THE LIGHTS",240,58);
    // Animated ribbon lights along the upper deck.
    for(let i=0;i<24;i++){
      const x=10+i*20, a=.25+.25*(.5+.5*Math.sin(t*2+i*.8));
      c.fillStyle=`rgba(255,209,102,${a})`; c.fillRect(x,76,8,2);
    }
    c.restore();
  }
  drawField = function() {
    originalField();
    stadiumOverlay();
  };

  person = function(x,y,s,shirt,pose="ready",k=0,look=0) {
    originalPerson(x,y,s,shirt,pose,k,look);
    if (s < 9 || pose === "slide") return;
    c.save();
    // A rounded, shaded jersey shell gives the original character a toy-like finish.
    const top=y-4.62*s, w=1.52*s, h=1.72*s, left=x-w/2;
    const jersey=c.createLinearGradient(left,top,left+w,top+h);
    jersey.addColorStop(0,"rgba(255,255,255,.25)");
    jersey.addColorStop(.32,"rgba(255,255,255,.06)");
    jersey.addColorStop(1,"rgba(0,0,0,.23)");
    rounded(left,top,w,h,Math.max(2,.23*s),jersey,"rgba(255,255,255,.26)");
    // Shoulder seams, collar and center piping.
    c.strokeStyle="rgba(255,255,255,.72)"; c.lineWidth=Math.max(1,.09*s);
    c.beginPath(); c.moveTo(x-.58*s,top+.18*s); c.quadraticCurveTo(x,top+.58*s,x+.58*s,top+.18*s); c.stroke();
    c.strokeStyle="rgba(12,22,44,.28)"; c.lineWidth=Math.max(1,.045*s);
    c.beginPath(); c.moveTo(x,top+.48*s); c.lineTo(x,y-2.98*s); c.stroke();
    // Number patch with a subtle stitched edge.
    if(s>=12){
      rounded(x-.31*s,y-3.95*s,.62*s,.58*s,Math.max(2,.08*s),"rgba(8,18,40,.52)","rgba(255,255,255,.35)");
      c.fillStyle="#fff"; c.textAlign="center"; c.textBaseline="middle";
      c.font=`1000 ${Math.max(7,.38*s)}px system-ui`;
      c.fillText(String(2+(look%8)),x,y-3.66*s);
    }
    // Small helmet highlight and brim rim.
    const hy=y-5.43*s;
    c.fillStyle="rgba(255,255,255,.32)";
    c.beginPath(); c.ellipse(x-.16*s,hy-.08*s,.22*s,.09*s,-.25,0,Math.PI*2); c.fill();
    c.strokeStyle="rgba(255,255,255,.7)"; c.lineWidth=Math.max(1,.055*s);
    c.beginPath(); c.moveTo(x-.18*s,hy+.12*s); c.quadraticCurveTo(x+.12*s,hy+.19*s,x+.43*s,hy+.12*s); c.stroke();
    // Shoe and sock accents.
    c.strokeStyle="rgba(255,255,255,.8)"; c.lineWidth=Math.max(1,.09*s);
    c.beginPath(); c.moveTo(x-.65*s,y-.68*s); c.lineTo(x-.24*s,y-.68*s);
    c.moveTo(x+.24*s,y-.68*s); c.lineTo(x+.65*s,y-.68*s); c.stroke();
    c.restore();
  };
})();
