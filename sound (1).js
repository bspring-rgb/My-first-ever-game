// sound.js - all sounds are made by the browser, so there are no audio files
let audio = null, noise = null, soundOn = true;

function startAudio() {
  if (audio || !window.AudioContext) return;
  audio = new AudioContext();
  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  hiss(500, 0.015, 0, true); // quiet crowd in the background
}
function hiss(freq, volume, length, loop) {
  if (!audio || !soundOn) return;
  const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  src.buffer = noise; src.loop = !!loop;
  filter.type = 'bandpass'; filter.frequency.value = freq;
  gain.gain.value = volume;
  if (!loop) gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
  src.connect(filter).connect(gain).connect(audio.destination);
  src.start();
  if (!loop) src.stop(audio.currentTime + length);
  if (loop) ambience = gain;
}
let ambience = null;
function tone(freq, start, length, volume = 0.12, type = 'triangle') {
  if (!audio || !soundOn) return;
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime + start;
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t); osc.stop(t + length);
}
const SFX = {
  click: () => tone(660, 0, 0.07),
  bat: () => { hiss(2500, 0.9, 0.08); tone(190, 0, 0.1, 0.3, 'square'); },
  mitt: () => hiss(300, 0.8, 0.09),
  cheer: () => hiss(900, 0.25, 1.8),
  homer: () => { hiss(900, 0.4, 3); [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.15, 0.35)); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.18, 0.4)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * 0.3, 0.5)),
};
// the umpire uses the browser's voice
function umpire(words) {
  if (!soundOn || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(words);
  u.pitch = 0.6; u.rate = 1.15;
  speechSynthesis.speak(u);
}
function setSound(on) {
  soundOn = on;
  if (ambience) ambience.gain.value = on ? 0.015 : 0;
}
