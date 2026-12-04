import { deleteCustomAsset, listCustomAssets, saveCustomAsset } from './custom-assets.js';
import { previewSequence } from './asset-previews.js';
import active from './asset-inventory.json';
import { audioPresets } from './audio-presets.js';

const images = import.meta.glob('./assets/*.{png,jpg,webp}', { eager: true, query: '?url', import: 'default' });
const localAudio = import.meta.env.BASE_URL + 'audio/';
const originals = [
  ...Object.entries(images).map(([path, url]) => {
    const name = path.split('/').at(-1);
    return { name, url, kind: 'image', origin: 'original', used: !!active[name] };
  }),
  ...['menu', 'battle', 'defeat'].map(slot => ({
    name: slot + '.wav', url: localAudio + slot + '.wav', kind: 'audio', origin: 'original', used: true
  }))
];

export function openAssetCatalog(onReference) {
  const dialog = document.getElementById('asset-catalog');
  const list = document.getElementById('asset-catalog-list');
  const counts = document.getElementById('asset-catalog-count');
  const form = document.getElementById('asset-catalog-filters');
  const editor = document.getElementById('asset-editor');
  const message = document.getElementById('asset-message');
  const clearSequence = document.getElementById('asset-clear-sequence');
  const urls = [];
  const objectUrl = blob => { const url = URL.createObjectURL(blob); urls.push(url); return url; };
  const release = () => { for (const url of urls.splice(0)) URL.revokeObjectURL(url); };
  let generated = [];
  let custom = [];
  let editing;
  let pending = false;
  function action(label, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = handler;
    return button;
  }
  function edit(item) {
    editing = item;
    editor.reset();
    editor.elements.assetName.value = item?.name ?? '';
    editor.elements.file.required = !item;
    clearSequence.hidden = !item?.sequence;
    editor.hidden = false;
    editor.elements.assetName.focus();
  }
  async function refresh() {
    custom = await listCustomAssets();
    if (dialog.open) render();
  }
  async function mutate(operation) {
    if (pending) return;
    pending = true;
    message.textContent = '';
    try { await operation(); await refresh(); }
    catch (error) { message.textContent = error.message || 'El navegador no pudo guardar el cambio.'; }
    finally { pending = false; }
  }
  document.getElementById('asset-add').onclick = () => edit();
  document.getElementById('asset-cancel').onclick = () => { editor.hidden = true; };
  editor.onsubmit = event => {
    event.preventDefault();
    const current = editing;
    const { assetName, file, sequence, clearSequence } = Object.fromEntries(new FormData(editor));
    void mutate(async () => {
      await saveCustomAsset({ id: current?.id, name: assetName, blob: file.size ? file : current?.blob,
        sequence: sequence.size ? sequence : clearSequence ? undefined : current?.sequence });
      editor.hidden = true;
      form.elements.origin.value = 'custom';
      form.elements.usage.value = '';
      message.textContent = 'Asset guardado en este navegador.';
    });
  };
  function render() {
    const { origin, usage } = Object.fromEntries(new FormData(form));
    release();
    const local = custom.map(item => ({ ...item, kind: item.blob.type.startsWith('image/') ? 'image' : 'audio', origin: 'custom', used: false }));
    const visible = [...local, ...generated, ...originals].filter(item => (!origin || item.origin === origin) &&
      (!usage || item.used === (usage === 'active')));
    list.replaceChildren();
    counts.textContent = visible.length + ' assets';
    for (const item of visible) {
      const card = document.createElement('article');
      const title = document.createElement('strong');
      title.textContent = item.name;
      const label = document.createElement('p');
      label.textContent = (item.origin === 'custom' ? 'Custom' : 'Original del juego') + ' · ' + (item.used ? 'En uso' : 'En desuso');
      const preview = document.createElement(item.kind === 'image' ? 'img' : 'audio');
      const source = item.blob ? objectUrl(item.blob) : item.url;
      const sequence = item.sequence ? objectUrl(item.sequence) : item.origin === 'original' ? previewSequence(item.name) : undefined;
      preview.src = item.kind === 'image' ? sequence ?? source : source;
      if (item.kind === 'image') {
        preview.alt = '';
        preview.loading = 'lazy';
      } else {
        preview.controls = true;
        preview.preload = 'none';
        preview.setAttribute('aria-label', item.name);
      }
      card.append(preview, title, label);
      if (item.kind === 'audio' && sequence) {
        const animation = document.createElement('img');
        animation.src = sequence;
        animation.alt = 'Secuencia de ' + item.name;
        animation.loading = 'lazy';
        card.prepend(animation);
      }
      if (item.kind === 'image') {
        card.append(action('Usar como referencia', () => onReference({ name: item.name, blob: item.blob, url: item.url })));
      }
      if (item.id) {
        const link = document.createElement('a');
        link.href = source;
        link.download = item.name;
        link.textContent = 'Descargar';
        const confirmation = document.createElement('div');
        confirmation.hidden = true;
        confirmation.append(action('Confirmar borrado', () => mutate(async () => {
          await deleteCustomAsset(item.id);
          if (editing?.id === item.id) editor.hidden = true;
          message.textContent = 'Asset eliminado.';
        })), action('Cancelar', () => { confirmation.hidden = true; }));
        card.append(link, action('Editar', () => edit(item)), action('Eliminar', () => { confirmation.hidden = false; }), confirmation);
      }
      list.append(card);
    }
  }
  form.onchange = render;
  editor.hidden = true;
  message.textContent = '';
  dialog.showModal();
  void refresh().catch(() => { message.textContent = 'No se pudo abrir el catálogo local.'; });
  render();
  void fetch(localAudio + 'generated/manifest.json').then(async response => {
    if (!response.ok) return;
    const manifest = await response.json();
    const custom = Object.entries(manifest).filter(([slot, version]) => Object.hasOwn(audioPresets, slot) && Number.isFinite(version));
    generated = custom.map(([slot, version]) => ({
      name: audioPresets[slot].label, url: localAudio + 'generated/' + slot + '.mp3?v=' + version,
      kind: 'audio', origin: 'custom', used: true
    }));
    if (dialog.open) render();
  }).catch(() => {});
  const onChange = () => { void refresh().catch(() => { message.textContent = 'No se pudo actualizar el catálogo local.'; }); };
  dialog.addEventListener('customassetschange', onChange);
  dialog.onclose = () => {
    dialog.removeEventListener('customassetschange', onChange);
    for (const player of list.querySelectorAll('audio')) player.pause();
    release();
  };
}
