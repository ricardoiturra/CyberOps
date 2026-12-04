import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { coverPayload, imagePayload } from './workshop-skills.js';

const run = promisify(execFile);
const assembler = fileURLToPath(new URL('./assemble-cover-loop.py', import.meta.url));

export async function workshopCover({ key, kind, id, prompt, reference }, send) {
  const python = process.env.CYBEROPS_PYTHON || 'python3';
  const image = kind === 'image' || kind === 'image-status';
  const create = kind === 'cover' || kind === 'image';
  if (create && (typeof prompt !== 'string' || prompt.length > 1600 || (image && !prompt.trim())))
    return send(400, { error: 'La dirección artística admite hasta 1.600 caracteres.' });
  if (!create && (typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id)))
    return send(400, { error: 'ID de imagen inválido.' });
  if (create && image && reference !== undefined &&
    (typeof reference !== 'string' || reference.length > 2_000_000 || !/^\/9j\/[a-z0-9+/]*={0,2}$/i.test(reference)))
    return send(400, { error: 'Referencia JPEG inválida.' });
  if (create && !image) {
    try { await run(python, ['-c', 'import PIL'], { timeout: 5000 }); }
    catch { return send(503, { error: 'Instala Pillow en Python o configura CYBEROPS_PYTHON con la ruta de un Python que lo tenga.' }); }
  }

  const options = { headers: { 'xi-api-key': key, 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(40_000) };
  if (create) {
    options.method = 'POST';
    options.body = JSON.stringify((image ? await imagePayload(prompt.trim(), reference) : await coverPayload(prompt.trim())));
  }
  const upstream = await fetch('https://api.elevenlabs.io/v1/flows/image' + (create ? '' : '/' + id), options);
  const result = await upstream.json().catch(() => null);
  if (!upstream.ok) return send(upstream.status === 402 ? 402 : 502, {
    error: result?.detail?.status === 'missing_permissions' ? 'La clave necesita el permiso Image & Video.' :
      upstream.status === 402 ? 'El plan de ElevenLabs no incluye generación de imágenes por API (HTTP 402).' :
      'ElevenLabs rechazó la imagen (HTTP ' + upstream.status + ').'
  });
  if (!result) return send(502, { error: 'ElevenLabs no devolvió el estado de la imagen.' });
  if (create || result.status !== 'completed') return send(200, { id: result.id, status: create && result.status === 'completed' ? 'pending' : result.status });

  if (result.content_mime_type !== 'image/png' || !/^https:\/\//i.test(result.content_url ?? ''))
    return send(502, { error: 'ElevenLabs no devolvió un atlas PNG descargable.' });
  const atlas = await fetch(result.content_url, { signal: AbortSignal.timeout(30_000) });
  if (!atlas.ok) return send(502, { error: 'No se pudo descargar el atlas de ElevenLabs.' });
  const bytes = Buffer.from(await atlas.arrayBuffer());
  if (bytes.length > 20_000_000 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
    return send(502, { error: 'El proveedor no devolvió un PNG válido de hasta 20 MB.' });
  if (image) return send(200, { id, status: 'completed', image: bytes.toString('base64') });
  const directory = await mkdtemp(join(tmpdir(), 'cyberops-cover-'));
  try {
    const input = join(directory, 'atlas.png');
    const output = join(directory, 'portada.gif');
    await writeFile(input, bytes);
    try { await run(python, [assembler, input, output], { timeout: 20_000 }); }
    catch { return send(422, { error: 'El atlas necesita revisión antes de separarlo. ID de ElevenLabs: ' + id }); }
    return send(200, { id, status: 'completed', gif: (await readFile(output)).toString('base64') });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
