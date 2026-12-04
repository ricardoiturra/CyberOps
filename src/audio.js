import { emitEffect, setEffectsVolume, unlockEffects } from './sound-effects.js';
import { audioPresets } from './audio-presets.js';
import { enhanceGamePicker } from './game-picker.js';

const byId = id => document.getElementById(id);
const key = 'cyberops-audio-v1';
const settings = { master: 65, music: 50, effects: 65, muted: false };
try {
  const saved = JSON.parse(localStorage.getItem(key));
  for (const name of ['master', 'music', 'effects'])
    if (Number.isFinite(saved?.[name])) settings[name] = Math.min(100, Math.max(0, saved[name]));
  settings.muted = saved?.muted === true;
} catch {}

const soundRoot = import.meta.env.BASE_URL + 'audio/';
const generated = {};
const channels = [new Audio(), new Audio()];
for (const channel of channels) {
  channel.loop = true;
  channel.preload = 'auto';
}
const preview = new Audio();
let musicSlot = 'menu';
let scoreStage = 0;
let combatMusic = false;
let threatMode = 'calm';
let pendingThreat = 'calm';
let threatSeconds = 0;
let quietSeconds = 0;
let current = channels[0];
let previous = channels[1];
let fadeFrame = 0;
let transition = 0;
let mix = 1;
const fadeMs = 1250;

function urlFor(slot) {
  if (Object.hasOwn(generated, slot)) return soundRoot + 'generated/' + slot + '.mp3?v=' + generated[slot];
  const fallback = slot.endsWith('-calm') ? 'menu' : slot.endsWith('-combat') ? 'battle' : slot;
  return soundRoot + fallback + '.wav';
}
function musicVolume() {
  return settings.muted ? 0 : settings.master * settings.music / 10000;
}
function updateMix() {
  const volume = musicVolume();
  current.volume = volume * Math.sin(mix * Math.PI / 2);
  previous.volume = volume * Math.cos(mix * Math.PI / 2);
}
function stopMusic() {
  transition++;
  cancelAnimationFrame(fadeFrame);
  for (const channel of channels) {
    channel.pause();
    channel.loop = true;
  }
  mix = 1;
}

function prepareLoop(source) {
  if (!combatMusic || !previous.paused || previous.src === source) return;
  previous.src = source;
}

function applyMusic(loopOverlap = false) {
  if (!musicVolume() || document.hidden || !preview.paused) {
    stopMusic();
    return;
  }
  const source = new URL(urlFor(musicSlot), document.baseURI).href;
  if (!loopOverlap && current.src === source) {
    updateMix();
    if (current.paused) void current.play().catch(() => {});
    if (mix === 1) prepareLoop(source);
    return;
  }

  const request = ++transition;
  cancelAnimationFrame(fadeFrame);
  // If a new request arrives mid-fade, carry its loudest channel forward.
  if (!loopOverlap && !previous.paused && (previous.src === source || mix < .5)) {
    [current, previous] = [previous, current];
    mix = 1 - mix;
  }
  if (loopOverlap || current.src !== source) {
    const position = current.currentTime;
    const outgoing = current;
    current = previous;
    previous = outgoing;
    current.pause();
    current.loop = true;
    if (current.src !== source) current.src = source;
    if (loopOverlap) current.currentTime = 0;
    else if (scoreStage) {
      const duration = Number.isFinite(current.duration) && current.duration > 0 ? current.duration :
        source.endsWith('.wav') ? 12 : 24;
      current.currentTime = position % duration;
    }
    mix = 0;
  }

  if (previous.paused) mix = 1;
  const incoming = current;
  updateMix();
  void incoming.play().then(() => {
    if (request !== transition || incoming.paused) return;
    if (mix === 1) {
      prepareLoop(source);
      return;
    }
    const initial = mix;
    const duration = fadeMs * (1 - initial);
    const remaining = loopOverlap && Number.isFinite(previous.duration)
      ? Math.max(1, Math.min(duration, (previous.duration - previous.currentTime) * 1000)) : duration;
    // Prevent the outgoing file from wrapping natively before the crossfade finishes.
    if (loopOverlap) previous.loop = false;
    const start = performance.now();
    const fade = now => {
      if (request !== transition || incoming.paused) return;
      mix = initial + (1 - initial) * Math.max(0, Math.min(1, (now - start) / remaining));
      updateMix();
      if (mix < 1) fadeFrame = requestAnimationFrame(fade);
      else {
        previous.pause();
        previous.loop = true;
        prepareLoop(source);
      }
    };
    fadeFrame = requestAnimationFrame(fade);
  }).catch(() => {
    if (request !== transition) return;
    if (!previous.paused) {
      [current, previous] = [previous, current];
      current.loop = true;
      mix = 1;
      updateMix();
    }
  });
}
for (const channel of channels) {
  channel.addEventListener('timeupdate', () => {
    if (channel !== current || !combatMusic || mix < 1 || channel.paused || channel.seeking ||
        !Number.isFinite(channel.duration) || channel.duration <= 3) return;
    if (channel.duration - channel.currentTime <= (fadeMs + 250) / 1000) applyMusic(true);
  });
}
function setPreviewVolume() {
  preview.volume = musicVolume();
  if (!preview.volume) preview.pause();
}
function applyVolumes() {
  setEffectsVolume(settings.muted ? 0 : settings.master * settings.effects / 10000);
  applyMusic();
  setPreviewVolume();
}
export function setMusic(slot, stage = 0) {
  scoreStage = stage;
  combatMusic = false;
  threatMode = pendingThreat = 'calm';
  threatSeconds = quietSeconds = 0;
  musicSlot = stage ? 'stage-' + stage + '-calm' : slot;
  applyMusic();
}
export function updateCombatMusic(threat, dt) {
  if (!scoreStage) return;
  quietSeconds = threat === 'calm' ? quietSeconds + dt : 0;
  if (threat !== pendingThreat) {
    pendingThreat = threat;
    threatSeconds = 0;
  }
  threatSeconds += dt;
  const next = threat === 'calm' && quietSeconds < 7 ? threatMode : threat;
  if (next === threatMode || threatSeconds < (threat === 'bugs' ? .45 : .15)) return;
  threatMode = next;
  combatMusic = next !== 'calm';
  const bugTheme = scoreStage === 3 ? 1 : scoreStage === 7 ? 5 : scoreStage;
  const theme = next === 'boss' ? 7 : next === 'mecha' ? 3 : next === 'bugs' ? bugTheme : scoreStage;
  musicSlot = 'stage-' + theme + (combatMusic ? '-combat' : '-calm');
  applyMusic();
  if (next === 'boss') emitEffect('bossAlert');
  else if (next === 'mecha') emitEffect('mechaAlert');
  else if (next === 'bugs') emitEffect('bugUrgency');
}
for (const name of Object.keys(settings)) {
  const input = byId('audio-' + name);
  if (name === 'muted') input.checked = settings[name];
  else input.value = settings[name];
  input.addEventListener('input', () => {
    settings[name] = name === 'muted' ? input.checked : Number(input.value);
    try { localStorage.setItem(key, JSON.stringify(settings)); } catch {}
    applyVolumes();
  });
}
const dialog = byId('audio-dialog');
const developerPanel = byId('audio-developer');
const canDevelopAudio = import.meta.env.DEV && import.meta.env.MODE === 'audio';
let developerMode = false;
let refreshGenerationStatus = () => {};
export function setAudioTesterMode(active) {
  developerMode = canDevelopAudio && active;
  developerPanel.hidden = !developerMode;
  if (developerMode) refreshGenerationStatus();
  if (!developerMode) {
    preview.pause();
    applyMusic();
  }
}
// Keep the scrolling dialog in place during pointer activation. Keyboard focus remains available.
dialog.addEventListener('mousedown', event => {
  if (event.target.closest('button')) event.preventDefault();
});
for (const button of document.querySelectorAll('.open-audio'))
  button.onclick = () => dialog.showModal();
dialog.addEventListener('close', () => { preview.pause(); applyMusic(); });
preview.addEventListener('ended', () => applyMusic());
function wakeAudio(event) {
  if (!event.isTrusted) return;
  void unlockEffects();
  applyVolumes();
}
document.addEventListener('pointerdown', wakeAudio, { capture: true, once: true });
document.addEventListener('keydown', wakeAudio, { capture: true, once: true });
document.addEventListener('click', event => {
  if (!event.isTrusted) return;
  applyVolumes();
  if (event.target.closest?.('button:not(:disabled), summary, [role="option"]')) {
    void unlockEffects()?.then(() => emitEffect('command'));
  }
}, { capture: true });
document.addEventListener('visibilitychange', () => applyMusic());

void fetch(soundRoot + 'generated/manifest.json')
  .then(response => response.ok ? response.json() : {})
  .then(manifest => {
    for (const slot of Object.keys(audioPresets))
      if (Number.isFinite(manifest?.[slot])) generated[slot] = manifest[slot];
    applyMusic();
  }).catch(() => applyMusic());

if (canDevelopAudio) {
  const slotInput = byId('audio-slot');
  const promptInput = byId('audio-prompt');
  const generate = byId('audio-generate');
  const status = byId('audio-dev-status');
  for (const [slot, { label }] of Object.entries(audioPresets))
    slotInput.add(new Option(label, slot));
  enhanceGamePicker(slotInput);
  const fillPrompt = () => { promptInput.value = audioPresets[slotInput.value].prompt; };
  slotInput.onchange = fillPrompt;
  fillPrompt();
  refreshGenerationStatus = () => {
    generate.disabled = true;
    void fetch('/__cyberops_audio').then(response => response.json()).then(({ configured }) => {
    generate.disabled = !configured;
    status.textContent = configured
      ? 'Generar usa créditos de ElevenLabs y sustituye la pista local de esa pista.'
      : 'Agrega ELEVENLABS_API_KEY a .env.local y reinicia npm run dev:workshop. La clave se lee en el servidor local.';
  }).catch(() => { status.textContent = 'Modo de audio local no disponible.'; });
  };
  const previewButton = byId('audio-preview');
  previewButton.onclick = () => {
    if (!developerMode) return;
    if (!musicVolume()) { status.textContent = 'Sube el volumen o desactiva el silencio para escuchar.'; return; }
    stopMusic();
    preview.src = urlFor(slotInput.value);
    setPreviewVolume();
    void preview.play().catch(() => { status.textContent = 'No se pudo reproducir la pista.'; applyMusic(); });
  };
  generate.onclick = async () => {
    if (!developerMode) return;
    const slot = slotInput.value;
    generate.disabled = true;
    status.textContent = 'Generando ' + audioPresets[slot].label.toLowerCase() + '…';
    try {
      const response = await fetch('/__cyberops_audio', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot, prompt: promptInput.value })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'El servidor rechazó la generación.');
      generated[slot] = result.version;
      status.textContent = 'Audio guardado y aplicado. Pulsa Escuchar para probarlo.';
      applyMusic();
    } catch (error) { status.textContent = error.message; }
    finally { generate.disabled = false; }
  };
}
