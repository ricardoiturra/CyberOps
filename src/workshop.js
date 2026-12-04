import { saveCustomAsset } from './custom-assets.js';
import { enhanceGamePicker } from './game-picker.js';
import { enemySpec, levelSpec } from './workshop-specs.js';

const $ = id => document.getElementById(id);
const key = 'cyberops-workshop-v1';
const validators = { level: levelSpec, enemy: enemySpec };
function creations() {
  try {
    const entries = JSON.parse(localStorage.getItem(key));
    return Array.isArray(entries) ? entries.filter(item => typeof item?.id === 'string' &&
      Object.hasOwn(validators, item.kind) && validators[item.kind](item.spec)) : [];
  } catch { return []; }
}
export function getCreation(id) {
  const entry = creations().find(item => item.id === id);
  return entry && { ...entry, spec: validators[entry.kind](entry.spec) };
}

export function bindWorkshop({ test, play, music }) {
  const menu = $('developer-menu');
  const dialog = $('workshop-dialog');
  const form = $('workshop-form');
  const library = $('workshop-library');
  const prompt = $('workshop-prompt');
  const provider = $('workshop-provider');
  const mic = $('workshop-mic');
  const generate = $('workshop-generate');
  const status = $('workshop-status');
  const sound = $('workshop-sound');
  const cover = $('workshop-cover');
  const usesElevenLabs = kind => ['sound', 'cover', 'image'].includes(kind);
  const reply = $('workshop-reply');
  const download = $('workshop-download');
  const voice = $('workshop-voice');
  const enabled = import.meta.env.DEV && import.meta.env.MODE === 'audio';
  const controls = enhanceGamePicker(provider);
  let mode;
  let reference;
  let generatedAsset;
  const referenceLabel = $('workshop-reference');
  const saveAsset = $('workshop-save-asset');
  let recorder;
  let recordingTimer;
  let audioUrl;
  let replyUrl;
  let busy = false;
  let connectingMic = false;
  let availability = {};

  const sync = () => {
    generate.disabled = busy || !!recorder || connectingMic || !availability[usesElevenLabs(mode) ? 'elevenlabs' : provider.value];
    mic.disabled = busy || connectingMic || !availability.elevenlabs || !navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder;
    voice.disabled = !availability.elevenlabs;
  };
  provider.addEventListener('change', sync);
  async function openMenu() {
    if (!menu.open) menu.showModal();
    await refreshProviders();
  }
  async function refreshProviders() {
    const indicators = menu.querySelectorAll('[data-provider-status]');
    for (const indicator of indicators) {
      indicator.textContent = enabled ? 'Comprobando…' : 'Servidor local requerido';
      indicator.classList.remove('provider-ready');
    }
    if (!enabled) return;
    try {
      const states = await readAvailability();
      for (const indicator of indicators) {
        const configured = states[indicator.dataset.providerStatus] === true;
        indicator.textContent = configured ? 'OK · Clave detectada' : 'Falta clave';
        indicator.classList.toggle('provider-ready', configured);
      }
    } catch {
      for (const indicator of indicators) indicator.textContent = 'Sin conexión';
    }
  }
  $('play-tester').onclick = openMenu;
  $('developer-sprite-qa').onclick = () => {
    const frame = $('sprite-qa-frame');
    frame.src = 'http://127.0.0.1:4181/';
    $('sprite-qa-dialog').showModal();
  };
  $('sprite-qa-dialog').addEventListener('close', () => $('sprite-qa-frame').removeAttribute('src'));
  $('developer-sprite-simulator').onclick = async () => {
    const { openSpriteSimulator } = await import('./sprite-simulator.js');
    openSpriteSimulator();
  };
  $('developer-assets').onclick = async () => {
    const { openAssetCatalog } = await import('./asset-catalog.js');
    openAssetCatalog(asset => openWorkshop('image', asset));
  };
  bindVault(refreshProviders, enabled);
  $('developer-test').onclick = test;
  $('workshop-back').onclick = () => dialog.close();
  $('workshop-music').onclick = music;
  const endpoint = '/__cyberops_workshop';
  async function readAvailability() {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error('Servidor local no disponible.');
    return response.json();
  }
  async function request(kind, data) {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, ...data }) });
    if (!response.headers.get('content-type')?.includes('application/json'))
      throw new Error('Inicia el servidor con npm run dev:workshop.');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Solicitud rechazada.');
    return result;
  }
  function renderLibrary() {
    library.replaceChildren();
    const entries = creations();
    if (!entries.length) library.textContent = 'Todavía no hay niveles ni enemigos guardados.';
    for (const entry of entries) {
      const row = document.createElement('article');
      const title = document.createElement('strong');
      const details = document.createElement('p');
      const launch = document.createElement('button');
      title.textContent = entry.spec.name;
      details.textContent = entry.kind === 'level'
        ? entry.spec.waves + ' oleadas · ' + entry.spec.passengers + ' enemigos por nave'
        : 'Enemigo · ' + entry.spec.hp + ' PV · Daño ' + entry.spec.damage;
      launch.type = 'button';
      launch.textContent = entry.kind === 'level' ? 'Jugar nivel' : 'Probar enemigo';
      launch.onclick = () => play(entry.id);
      row.append(title, details, launch);
      library.append(row);
    }
  }
  function clearAudio() {
    for (const player of [sound, reply]) { player.pause(); player.removeAttribute('src'); player.hidden = true; }
    cover.hidden = true;
    cover.removeAttribute('src');
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (replyUrl) URL.revokeObjectURL(replyUrl);
    audioUrl = replyUrl = undefined;
    download.hidden = true;
    generatedAsset = undefined;
    saveAsset.hidden = true;
    download.removeAttribute('href');
  }
  const titles = { image: 'Crear imagen', cover: 'Crear GIF de portada', sound: 'Crear sonidos', level: 'Crear nivel', enemy: 'Crear enemigo', library: 'Niveles vibecodeados' };
  for (const trigger of document.querySelectorAll('[data-workshop]')) {
    trigger.onclick = () => openWorkshop(trigger.dataset.workshop);
  }
  async function openWorkshop(kind, asset) {
    mode = kind;
    reference = asset;
    referenceLabel.hidden = !asset;
    referenceLabel.textContent = asset ? 'Referencia visual · ' + asset.name : '';
    clearAudio();
    form.hidden = mode === 'library';
    library.hidden = mode !== 'library';
    $('workshop-title').textContent = titles[mode];
    $('workshop-provider-label').hidden = usesElevenLabs(mode);
    provider.nextElementSibling.hidden = usesElevenLabs(mode);
    $('workshop-music').hidden = mode !== 'sound' || !enabled;
    prompt.value = '';
    prompt.required = mode !== 'cover';
    prompt.placeholder = mode === 'cover' ? 'Opcional. Añade dirección artística a la secuencia de 12 fotogramas.' : '';
    $('workshop-skill').textContent = mode === 'library' ? '' : 'Skill · ' +
      (usesElevenLabs(mode) ? 'cyberops-assets' : 'cyberops-scenarios');
    prompt.maxLength = mode === 'sound' ? 800 : 1600;
    controls.close();
    status.textContent = mode === 'library' ? '' : enabled ? 'Comprobando proveedores…' : 'Ejecuta npm run dev:workshop para generar.';
    if (mode === 'library') renderLibrary();
    dialog.showModal();
    sync();
    if (!enabled || mode === 'library') { sync(); return; }
    try {
      availability = await readAvailability();
      if (!availability[provider.value] && (availability.openrouter || availability.deepseek)) {
        provider.value = availability.openrouter ? 'openrouter' : 'deepseek';
        controls.refresh();
      }
      if (dialog.open && mode === kind) status.textContent = usesElevenLabs(mode)
        ? (availability.elevenlabs ? '' : 'Configura ELEVENLABS_API_KEY.')
        : (availability.openrouter || availability.deepseek ? '' : 'Configura OPENROUTER_API_KEY o DEEPSEEK_API_KEY.');
    } catch { status.textContent = 'Servidor local de generación no disponible.'; }
    sync();
  }
  function mediaBlob(base64, type) {
    return new Blob([Uint8Array.from(atob(base64), char => char.charCodeAt(0))], { type });
  }
  async function encodeReference(asset) {
    const blob = asset.blob ?? await (await fetch(asset.url)).blob();
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#13151b';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', .8).split(',')[1];
    } finally { URL.revokeObjectURL(url); }
  }
  saveAsset.onclick = async () => {
    saveAsset.disabled = true;
    try {
      await saveCustomAsset(generatedAsset);
      $('asset-catalog').dispatchEvent(new Event('customassetschange'));
      saveAsset.hidden = true;
      status.textContent = 'Asset guardado en el catálogo de este navegador.';
    } catch (error) { status.textContent = error.message; }
    finally { saveAsset.disabled = false; }
  };
  function showGenerated(base64, type, name) {
    const blob = mediaBlob(base64, type);
    generatedAsset = { name, blob };
    audioUrl = download.href = URL.createObjectURL(blob);
    download.download = name;
    download.textContent = 'Descargar ' + name.split('.').at(-1).toUpperCase();
    download.hidden = saveAsset.hidden = false;
    return audioUrl;
  }
  form.onsubmit = async event => {
    event.preventDefault();
    if (generate.disabled || busy) return;
    const kind = mode;
    const draft = prompt.value.trim();
    if (!draft && kind !== 'cover') return;
    busy = true;
    sync();
    clearAudio();
    status.textContent = 'Generando…';
    try {
      const encoded = reference ? await encodeReference(reference) : undefined;
      if (!dialog.open || mode !== kind) return;
      const result = await request(kind, { provider: provider.value, prompt: draft, reference: encoded });
      if (!dialog.open || mode !== kind) return;
      let message;
      if (kind === 'cover' || kind === 'image') {
        let clip = result;
        const id = clip.id;
        for (let i = 0; i < 36 && ['pending', 'generating'].includes(clip.status); i++) {
          status.textContent = 'Generando imagen…';
          await new Promise(done => setTimeout(done, 10000));
          if (!dialog.open || mode !== kind) return;
          clip = await request(kind + '-status', { id });
        }
        if (!dialog.open || mode !== kind) return;
        const isGif = kind === 'cover';
        const media = isGif ? clip.gif : clip.image;
        if (clip.status !== 'completed' || !media) throw new Error('No se obtuvo la imagen. ID de ElevenLabs: ' + id);
        cover.src = showGenerated(media, isGif ? 'image/gif' : 'image/png', isGif ? 'cyberops-portada.gif' : 'cyberops-imagen.png');
        cover.alt = isGif ? 'Portada animada de CyberOps' : 'Imagen generada para CyberOps';
        cover.hidden = false;
        message = isGif ? 'GIF de ElevenLabs listo. Revisa el empalme del bucle.' : 'Imagen lista para descargar o guardar.';
      } else if (kind === 'sound') {
        sound.src = showGenerated(result.audio, 'audio/mpeg', 'cyberops-efecto.mp3');
        sound.hidden = false;
        message = 'Efecto generado. Puedes escucharlo o guardarlo.';
      } else {
        const spec = validators[kind](result.spec);
        if (!spec) throw new Error('Configuración inválida.');
        localStorage.setItem(key, JSON.stringify([{ id: crypto.randomUUID(), kind, spec }, ...creations()]));
        message = (kind === 'level' ? 'Nivel ' : 'Enemigo ') + spec.name + ' guardado en Niveles vibecodeados.';
      }
      status.textContent = message;
      if (dialog.open && mode === kind && voice.checked && availability.elevenlabs) {
        try {
          const spoken = await request('speak', { prompt: message });
          if (!dialog.open || mode !== kind) return;
          replyUrl = URL.createObjectURL(mediaBlob(spoken.audio, 'audio/mpeg'));
          reply.src = replyUrl;
          reply.hidden = false;
          void reply.play().catch(() => {});
        } catch {
          status.textContent = message + ' La respuesta de voz no estuvo disponible.';
        }
      }
    } catch (error) { status.textContent = error.message; }
    finally { busy = false; sync(); }
  };
  mic.onclick = async () => {
    if (recorder) { recorder.stop(); return; }
    connectingMic = true;
    sync();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!dialog.open) { stream.getTracks().forEach(track => track.stop()); return; }
      const recordingMode = mode;
      const capture = new MediaRecorder(stream);
      recorder = capture;
      const chunks = [];
      capture.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      capture.onstop = async () => {
        clearTimeout(recordingTimer);
        stream.getTracks().forEach(track => track.stop());
        recorder = undefined;
        mic.textContent = 'Dictar con micrófono';
        mic.setAttribute('aria-pressed', 'false');
        if (!dialog.open || mode !== recordingMode || !chunks.length) { sync(); return; }
        busy = true;
        sync();
        status.textContent = 'Transcribiendo…';
        try {
          const mime = capture.mimeType || chunks[0].type;
          const bytes = new Uint8Array(await new Blob(chunks, { type: mime }).arrayBuffer());
          if (bytes.length > 3_000_000) throw new Error('La grabación es demasiado grande.');
          let raw = '';
          for (const byte of bytes) raw += String.fromCharCode(byte);
          const result = await request('transcribe', { audio: btoa(raw), mime });
          if (dialog.open && mode === recordingMode) {
            prompt.value = result.text.slice(0, prompt.maxLength);
            status.textContent = 'Dictado listo para revisar y generar.';
          }
        } catch (error) { status.textContent = error.message; }
        finally { busy = false; sync(); }
      };
      capture.start();
      mic.textContent = 'Detener grabación';
      mic.setAttribute('aria-pressed', 'true');
      status.textContent = 'Grabando…';
      recordingTimer = setTimeout(() => { if (capture.state === 'recording') capture.stop(); }, 20_000);
    } catch {
      stream?.getTracks().forEach(track => track.stop());
      recorder = undefined;
      status.textContent = 'No se pudo acceder al micrófono.';
    } finally { connectingMic = false; sync(); }
  };
  dialog.addEventListener('close', () => {
    if (recorder?.state === 'recording') recorder.stop();
    clearAudio();
  });
}

function bindVault(refreshProviders, enabled) {
  const dialog = $('vault-dialog');
  const form = $('vault-form');
  const status = $('vault-status');
  const lock = $('vault-lock');
  const endpoint = '/__cyberops_vault';
  const buttons = [...form.querySelectorAll('button[type="submit"], #vault-lock')];
  const sync = (states = {}) => {
    buttons[0].disabled = !enabled;
    buttons[1].disabled = !states.exists || states.unlocked;
    lock.disabled = !states.unlocked;
    status.textContent = !enabled ? 'Inicia el servidor con npm run dev:workshop.'
      : states.unlocked ? 'Bóveda desbloqueada en este servidor.'
      : states.exists ? 'Bóveda bloqueada.' : 'Introduce tus claves y guarda la bóveda.';
  };
  async function send(data) {
    const response = await fetch(endpoint, data ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    } : undefined);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Bóveda no disponible.');
    return result;
  }
  $('developer-vault').onclick = async () => {
    form.reset();
    dialog.showModal();
    sync();
    if (!enabled) return;
    try { sync(await send()); } catch (error) { status.textContent = error.message; }
  };
  $('vault-back').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { form.reset(); void refreshProviders(); });
  let busy = false;
  async function change(data) {
    if (busy) return;
    busy = true;
    buttons.forEach(button => { button.disabled = true; });
    try {
      const states = await send(data);
      form.reset();
      sync(states);
    } catch (error) {
      const states = await send().catch(() => ({}));
      sync(states);
      form.elements.namedItem('password').value = '';
      status.textContent = error.message;
    } finally { busy = false; }
  }
  form.onsubmit = event => {
    event.preventDefault();
    const { password, ...keys } = Object.fromEntries(new FormData(form));
    const action = event.submitter.value;
    void change({ action, password, ...(action === 'save' ? { keys } : {}) });
  };
  lock.onclick = () => change({ action: 'lock' });
}
