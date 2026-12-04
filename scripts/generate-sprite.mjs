import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { coverPayload, readWorkshopPrompt } from './workshop-skills.js';

const { values } = parseArgs({ options: {
  name: { type: 'string' }, prompt: { type: 'string' }, generate: { type: 'boolean' },
  resume: { type: 'string' }, 'cover-loop': { type: 'boolean' }
} });
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.name ?? '')) throw new Error('Usa --name con un nombre en minúsculas y guiones.');
if (values.resume && (!/^[\w-]+$/.test(values.resume) || values.generate || values.prompt || values['cover-loop']))
  throw new Error('Para recuperar un trabajo usa solo --name y --resume ID.');
const output = new URL('../art-drafts/' + values.name + '.png', import.meta.url);
let payload;
if (!values.resume) {
  const cover = values['cover-loop'];
  if (!values.prompt && !cover) throw new Error('Usa --prompt con la ruta de un archivo de texto.');
  const prompt = (values.prompt ? await readFile(values.prompt, 'utf8') : await readWorkshopPrompt('cover')).trim();
  if (!prompt) throw new Error('El archivo de prompt está vacío.');
  payload = cover ? await coverPayload('', prompt) :
    { model_id: 'gemini-3-pro-image', aspect_ratio: '1:1', resolution: '2K', prompt };
  if (!values.generate) {
    console.log(JSON.stringify({ ...payload, ...(cover ? { images: ['cyberops-cover.jpg'] } : {}) }, null, 2));
    console.log('Borrador de destino: ' + fileURLToPath(output));
    process.exit(0);
  }
}

if (await stat(output).catch(error => { if (error.code !== 'ENOENT') throw error; return null; }))
  throw new Error('Ya existe un borrador con ese nombre. Usa otro nombre para conservarlo.');
const root = fileURLToPath(new URL('../', import.meta.url));
const env = loadEnv('audio', root, 'ELEVENLABS_');
const key = process.env.ELEVENLABS_API_KEY || env.ELEVENLABS_API_KEY;
if (!key) throw new Error('Configura ELEVENLABS_API_KEY en .env.audio.local.');
const base = 'https://api.elevenlabs.io/v1/flows/image';
async function request(url, options) {
  const response = await fetch(url, { ...options, headers: { 'xi-api-key': key, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    const json = await response.json().catch(() => null);
    const code = json?.detail?.status ?? json?.detail?.code;
    const detail = typeof code === 'string' && /^[a-z0-9_-]{1,64}$/i.test(code) ? ' · ' + code : '';
    throw new Error('ElevenLabs · HTTP ' + response.status + detail);
  }
  return response.json();
}
const id = values.resume ?? (await request(base, { method: 'POST', body: JSON.stringify(payload) })).id;
if (typeof id !== 'string' || !/^[\w-]+$/.test(id)) throw new Error('La API no devolvió un ID válido.');
console.log('Generación · ' + id);
for (let attempt = 0; attempt < 75; attempt++) {
  const result = await request(base + '/' + id);
  if (result.status === 'failed') throw new Error('Falló la generación ' + id + '.');
  if (result.status === 'completed') {
    if (result.content_mime_type !== 'image/png' || new URL(result.content_url).protocol !== 'https:')
      throw new Error('La API no devolvió un PNG descargable.');
    // The signed download URL needs no API credential.
    const download = await fetch(result.content_url, { signal: AbortSignal.timeout(30_000) });
    if (!download.ok) throw new Error('No se pudo descargar el PNG de ' + id + '.');
    const bytes = Buffer.from(await download.arrayBuffer());
    if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('El contenido descargado no es PNG.');
    await mkdir(new URL('../art-drafts/', import.meta.url), { recursive: true });
    await writeFile(output, bytes, { flag: 'wx' });
    console.log(fileURLToPath(output));
    process.exit(0);
  }
  await sleep(2500);
}
throw new Error('La generación aún no terminó. Recupera el resultado con --resume ' + id + '.');
