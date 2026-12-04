import { stat } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { audioPresets } from '../src/audio-presets.js';

const { values, positionals } = parseArgs({
  options: { all: { type: 'boolean' }, generate: { type: 'boolean' }, port: { type: 'string', default: '5182' } },
  allowPositionals: true
});
if (!/^\d{1,5}$/.test(values.port) || Number(values.port) > 65535 || Number(values.port) < 1)
  throw new Error('Puerto local inválido.');
const slots = values.all || !positionals.length ? Object.keys(audioPresets) : [...new Set(positionals)];
if (slots.some(slot => !Object.hasOwn(audioPresets, slot))) throw new Error('Identificador de pista desconocido.');
const origin = 'http://127.0.0.1:' + values.port;
for (const slot of slots) {
  const preset = audioPresets[slot];
  const path = new URL('../public/audio/generated/' + slot + '.mp3', import.meta.url);
  if ((await stat(path).catch(() => null))?.size) {
    console.log('Conservada · ' + slot + ' · ' + preset.label);
    continue;
  }
  if (!values.generate) {
    console.log('Pendiente · ' + slot + ' · ' + preset.seconds + ' s');
    continue;
  }
  console.log('Generando · ' + preset.label);
  const response = await fetch(origin + '/__cyberops_audio', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ slot, prompt: preset.prompt }), signal: AbortSignal.timeout(190_000)
  });
  const result = await response.json();
  if (!response.ok || !Number.isFinite(result.version)) throw new Error(result.error ?? 'La pista no se guardó.');
  if (!(await stat(path)).size) throw new Error('El archivo de audio está vacío.');
  console.log('Lista · ' + slot);
}
