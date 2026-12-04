import { mkdir, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { loadEnv } from 'vite';

const effects = {
  missile: [.9, 'Short sci-fi missile ignition, hot engine and fast flyby, dry, no explosion or music.'],
  emp: [1.2, 'A short expanding electromagnetic discharge with a descending static tail and an electronic cutoff, no music.'],
  perimeter: [1.5, 'A sharp futuristic perimeter breach warning, two ascending pulses followed by a descending alarm tone, dry, no voice.'],
  'mecha-step': [.5, 'One heavy metallic mechanical footfall on an urban concrete street, low impact, short pneumatic tail.'],
  'mecha-attack': [.7, 'One heavy metallic blade sweep and impact from a giant industrial robot, no music or voice.'],
  console: [.5, 'A single dry, subtle tactical command console confirmation chirp with a short tactile click.'],
  research: [.6, 'Short three-note electronic terminal message notification, distinct from a console button, no voice.']
};
const { values, positionals } = parseArgs({
  options: { generate: { type: 'boolean' } },
  allowPositionals: true
});
const slots = positionals.length ? [...new Set(positionals)] : Object.keys(effects);
if (slots.some(slot => !Object.hasOwn(effects, slot))) throw new Error('Efecto desconocido.');
const root = fileURLToPath(new URL('../', import.meta.url));
const key = values.generate ? process.env.ELEVENLABS_API_KEY || loadEnv('audio', root, 'ELEVENLABS_').ELEVENLABS_API_KEY : null;
for (const slot of slots) {
  const [duration_seconds, text] = effects[slot];
  console.log(slot + ' · ' + duration_seconds + ' s');
  if (!values.generate) continue;
  const path = new URL('../audio-drafts/' + slot + '.mp3', import.meta.url);
  if (await stat(path).catch(error => { if (error.code !== 'ENOENT') throw error; return null; })) {
    console.log('Conservado · ' + slot);
    continue;
  }
  if (!key) throw new Error('Configura ELEVENLABS_API_KEY en .env.audio.local.');
  const response = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, duration_seconds, model_id: 'eleven_text_to_sound_v3' }),
    signal: AbortSignal.timeout(120_000)
  });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/'))
    throw new Error('ElevenLabs no devolvió el efecto ' + slot + ' (HTTP ' + response.status + ').');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length) throw new Error('El archivo de audio está vacío.');
  await mkdir(new URL('../audio-drafts/', import.meta.url), { recursive: true });
  await writeFile(path, bytes, { flag: 'wx' });
}
