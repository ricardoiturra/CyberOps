import { createWorkshopVault } from './scripts/workshop-vault.js';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import { installWorkshop } from './scripts/workshop-server.js';
import { audioPresets } from './src/audio-presets.js';

const localRickResume = {
  name: 'cyberops-local-rick-resume',
  configureServer(server) {
    server.middlewares.use('/__cyberops_rick_resume', async (req, res) => {
      const localHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '');
      const localPeer = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
      if (!localHost || !localPeer || !['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(403).end();
        return;
      }
      const resume = await readFile(resolve(server.config.root, '.env.rick-resume.json')).catch(() => null);
      if (!resume) {
        res.writeHead(404).end();
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': resume.length,
        'Cache-Control': 'no-store',
        'Cross-Origin-Resource-Policy': 'same-origin'
      }).end(req.method === 'HEAD' ? undefined : resume);
    });
  }
};

export default defineConfig(({ command, mode }) => {
  if (command !== 'serve') return {};
  if (mode !== 'audio') return { plugins: [localRickResume] };
  const local = loadEnv(mode, process.cwd(), ['ELEVENLABS_', 'OPENROUTER_', 'DEEPSEEK_']);
  const env = { ...local, ...process.env };
  let generating = false;
  return {
    server: { host: '127.0.0.1', watch: { ignored: ['**/public/audio/generated', '**/public/audio/generated/**'] } },
    plugins: [localRickResume, {
      name: 'cyberops-audio-dev',
      configureServer(server) {
        const vault = createWorkshopVault(server.config.root, env);
        vault.install(server);
        installWorkshop(server, vault.credentials);
        const directory = resolve(server.config.root, 'public/audio/generated');
        server.middlewares.use('/audio/generated', async (request, response, next) => {
          const file = request.url?.split('?')[0].slice(1) ?? '';
          if (!['GET', 'HEAD'].includes(request.method) ||
              file !== 'manifest.json' && (!file.endsWith('.mp3') || !Object.hasOwn(audioPresets, file.slice(0, -4)))) return next();
          try {
            const contents = await readFile(resolve(directory, file));
            const headers = {
              'Content-Type': file === 'manifest.json' ? 'application/json' : 'audio/mpeg',
              'Cache-Control': 'no-store'
            };
            const range = file.endsWith('.mp3') && request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
            if (range && (range[1] || range[2])) {
              const start = range[1] ? Number(range[1]) : Math.max(0, contents.length - Number(range[2]));
              const end = range[1] && range[2] ? Math.min(Number(range[2]), contents.length - 1) : contents.length - 1;
              if (start >= contents.length || end < start) {
                response.writeHead(416, { 'Content-Range': 'bytes */' + contents.length });
                response.end();
                return;
              }
              response.writeHead(206, { ...headers, 'Accept-Ranges': 'bytes',
                'Content-Range': 'bytes ' + start + '-' + end + '/' + contents.length, 'Content-Length': end - start + 1 });
              response.end(request.method === 'HEAD' ? undefined : contents.subarray(start, end + 1));
              return;
            }
            if (file.endsWith('.mp3')) headers['Accept-Ranges'] = 'bytes';
            response.writeHead(200, { ...headers, 'Content-Length': contents.length });
            response.end(request.method === 'HEAD' ? undefined : contents);
          } catch { next(); }
        });
        server.middlewares.use('/__cyberops_audio', async (request, response) => {
          const reply = (status, data) => {
            response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            response.end(JSON.stringify(data));
          };
          const host = request.headers.host;
          if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? '') ||
              !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress)) return reply(403, {});
          const key = (await vault.credentials()).ELEVENLABS_API_KEY;
          if (request.method === 'GET') return reply(200, { configured: Boolean(key) });
          if (request.method !== 'POST' || request.headers.origin !== 'http://' + host ||
              !request.headers['content-type']?.startsWith('application/json')) return reply(403, {});
          if (!key) return reply(503, { error: 'Falta ELEVENLABS_API_KEY en el entorno local.' });
          if (generating) return reply(409, { error: 'Ya hay una generación en curso.' });
          generating = true;
          try {
            let body = '';
            for await (const chunk of request) {
              body += chunk;
              if (body.length > 8192) return reply(413, { error: 'La descripción es demasiado larga.' });
            }
            let input;
            try { input = JSON.parse(body); } catch { return reply(400, { error: 'Solicitud de audio inválida.' }); }
            const { slot, prompt } = input ?? {};
            if (!Object.hasOwn(audioPresets, slot) || typeof prompt !== 'string' ||
                !prompt.trim() || prompt.length > 800) return reply(400, { error: 'Elige un sonido y escribe una descripción de hasta 800 caracteres.' });
            const preset = audioPresets[slot];
            const payload = { prompt, music_length_ms: preset.seconds * 1000, force_instrumental: true };
            const result = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128', {
              method: 'POST', headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
              body: JSON.stringify(payload), signal: AbortSignal.timeout(180_000)
            });
            if (!result.ok) {
              const detail = await result.json().catch(() => null);
              const status = detail?.detail?.status ?? detail?.detail?.code;
              const code = typeof status === 'string' && /^[a-z0-9_-]{1,64}$/i.test(status) ? ' · ' + status : '';
              return reply(result.status === 429 ? 429 : 502, {
                error: 'ElevenLabs rechazó la solicitud (HTTP ' + result.status + code + ').'
              });
            }
            if (!result.headers.get('content-type')?.startsWith('audio/'))
              return reply(502, { error: 'ElevenLabs no devolvió un archivo de audio.' });
            await mkdir(directory, { recursive: true });
            let manifest = {};
            try { manifest = JSON.parse(await readFile(resolve(directory, 'manifest.json'), 'utf8')); }
            catch (error) { if (error.code !== 'ENOENT') throw error; }
            const audio = Buffer.from(await result.arrayBuffer());
            if (!audio.length) return reply(502, { error: 'ElevenLabs devolvió un archivo vacío.' });
            const file = slot + '.mp3';
            await writeFile(resolve(directory, file + '.tmp'), audio);
            await rename(resolve(directory, file + '.tmp'), resolve(directory, file));
            manifest[slot] = Date.now();
            await writeFile(resolve(directory, 'manifest.json.tmp'), JSON.stringify(manifest, null, 2));
            await rename(resolve(directory, 'manifest.json.tmp'), resolve(directory, 'manifest.json'));
            return reply(200, { version: manifest[slot] });
          } catch {
            return reply(502, { error: 'No se pudo generar o guardar el audio. Revisa la conexión e inténtalo de nuevo.' });
          } finally {
            generating = false;
          }
        });
      }
    }]
  };
});
