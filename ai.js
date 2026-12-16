/* Moonlight AI — in-game chat screen.
   A secure server endpoint must be configured before live AI replies can work.
   Never place an AI provider secret key in this public repository. */
(() => {
  const style = document.createElement('style');
  style.textContent = `
    .ai-secret {
      position:absolute; right:22px; top:238px; z-index:5;
      width:42px; min-height:38px; padding:4px; border-radius:50%;
      font-size:21px; color:#fff4c5; opacity:.78;
      background:linear-gradient(145deg,#314c7c,#111e3d);
      border:1px solid rgba(255,220,145,.55);
      box-shadow:0 4px 12px rgba(0,0,0,.35),0 0 14px rgba(255,209,102,.16);
    }
    .ai-panel { display:flex; flex-direction:column; gap:10px; }
    .ai-heading { display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .ai-heading h2 { margin:0; }
    .ai-status { color:#b8c9e9; font-size:11px; text-align:center; }
    .ai-messages {
      min-height:260px; max-height:390px; overflow:auto; padding:10px;
      border-radius:13px; background:rgba(3,9,24,.62);
      border:1px solid rgba(180,205,255,.18);
    }
    .ai-message { max-width:90%; margin:7px 0; padding:10px 12px; border-radius:13px;
      color:#f7f9ff; white-space:pre-wrap; overflow-wrap:anywhere; font-size:14px; line-height:1.4; }
    .ai-message.bot { background:#233b66; border:1px solid rgba(180,210,255,.16); }
    .ai-message.user { margin-left:auto; background:#72562a; border:1px solid rgba(255,220,145,.2); }
    .ai-compose { display:flex; gap:7px; align-items:stretch; }
    .ai-compose input { min-width:0; flex:1; }
    .ai-compose button { width:86px; margin:4px 0 0; }
    .ai-back { margin-top:0 !important; }
  `;
  document.head.appendChild(style);

  function addMessage(log, text, who) {
    const item = document.createElement('div');
    item.className = 'ai-message ' + who;
    item.textContent = text;
    log.appendChild(item);
    log.scrollTop = log.scrollHeight;
  }

  window.addMoonlightAIButton = function() {
    const secret = document.createElement('button');
    secret.type = 'button';
    secret.className = 'ai-secret';
    secret.textContent = '✦';
    secret.title = 'Secret: Moonlight AI';
    secret.setAttribute('aria-label', 'Open Moonlight AI');
    secret.addEventListener('click', openMoonlightAI);
    ui.appendChild(secret);
  };

  function openMoonlightAI() {
    ui.innerHTML = '';
    const panel = document.createElement('section');
    panel.className = 'panel ai-panel';
    panel.innerHTML = `
      <div class="ai-heading"><h2>✦ MOONLIGHT AI</h2></div>
      <div class="ai-status">YOUR CLUBHOUSE ASSISTANT</div>
      <div class="ai-messages" aria-live="polite"></div>
      <div class="ai-compose">
        <input type="text" maxlength="1200" placeholder="Ask Moonlight AI anything…" aria-label="Message Moonlight AI">
        <button type="button">SEND</button>
      </div>
      <button type="button" class="blue ai-back">BACK TO GAME</button>
    `;
    ui.appendChild(panel);
    const log = panel.querySelector('.ai-messages');
    const input = panel.querySelector('input');
    const send = panel.querySelector('.ai-compose button');
    addMessage(log, 'Welcome to Moonlight AI! I can be your baseball and general-purpose assistant once the secure AI connection is activated.', 'bot');

    async function submit() {
      const message = input.value.trim();
      if (!message) return;
      input.value = '';
      addMessage(log, message, 'user');
      const endpoint = window.MOONLIGHT_AI_ENDPOINT || '';
      if (!endpoint) {
        addMessage(log, 'The chat screen is ready, but the live AI service has not been connected yet. It needs a secure server setup; an AI secret key must never be placed in the public game files.', 'bot');
        return;
      }
      send.disabled = true;
      send.textContent = '…';
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message })
        });
        if (!response.ok) throw new Error('AI service unavailable');
        const data = await response.json();
        if (!data || typeof data.reply !== 'string') throw new Error('Unexpected AI response');
        addMessage(log, data.reply, 'bot');
      } catch (_) {
        addMessage(log, 'Moonlight AI could not connect right now. Please try again later.', 'bot');
      } finally {
        send.disabled = false;
        send.textContent = 'SEND';
        input.focus();
      }
    }
    send.addEventListener('click', submit);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); submit(); }
    });
    panel.querySelector('.ai-back').addEventListener('click', mainMenu);
    input.focus();
  }
})();
