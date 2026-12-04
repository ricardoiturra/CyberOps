import { workshopCover } from './workshop-cover.js';
import { readWorkshopPrompt } from './workshop-skills.js';
import { enemySpec, levelSpec } from '../src/workshop-specs.js';

const providers = {
  openrouter: { endpoint: 'https://openrouter.ai/api/v1/chat/completions', model: 'deepseek/deepseek-v4-flash', key: 'OPENROUTER_API_KEY' },
  deepseek: { endpoint: 'https://api.deepseek.com/chat/completions', model: 'deepseek-flash', key: 'DEEPSEEK_API_KEY' }
};
const audioTypes = { 'audio/webm': 'webm', 'audio/mp4': 'mp4', 'audio/ogg': 'ogg', 'audio/wav': 'wav' };
const eleven = 'https://api.elevenlabs.io/v1/';
const defaultVoice = 'JBFqnCBsd6RMkjVDRZzb';

export function installWorkshop(server, credentials) {
  let busy = false;
  server.middlewares.use('/__cyberops_workshop', async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
    };
    const host = req.headers.host;
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? '') ||
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) return send(403, {});
    const env = await credentials();
    if (req.method === 'GET') return send(200, {
      elevenlabs: Boolean(env.ELEVENLABS_API_KEY), openrouter: Boolean(env.OPENROUTER_API_KEY), deepseek: Boolean(env.DEEPSEEK_API_KEY)
    });
    if (req.method !== 'POST' || req.headers.origin !== 'http://' + host ||
        !req.headers['content-type']?.startsWith('application/json')) return send(403, {});
    if (busy) return send(409, { error: 'Ya hay una solicitud en curso.' });
    busy = true;
    try {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4_200_000) return send(413, { error: 'La solicitud excede el límite.' });
      }
      let input;
      try { input = JSON.parse(body); } catch { return send(400, { error: 'Solicitud inválida.' }); }
      const { kind, provider, prompt, audio, mime } = input ?? {};
      const key = env.ELEVENLABS_API_KEY;
      if (kind === 'level' || kind === 'enemy') {
        const config = Object.hasOwn(providers, provider) ? providers[provider] : null;
        if (!config || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1600)
          return send(400, { error: 'Escoge un proveedor y escribe una idea de hasta 1.600 caracteres.' });
        if (!env[config.key]) return send(503, { error: 'Falta ' + config.key + ' en el entorno local.' });
        const upstream = await fetch(config.endpoint, {
          method: 'POST', headers: { Authorization: 'Bearer ' + env[config.key], 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: config.model, temperature: .4, max_tokens: 1400, response_format: { type: 'json_object' },
            ...(provider === 'deepseek' ? { thinking: { type: 'disabled' } } : { reasoning: { enabled: false } }),
            messages: [
              { role: 'system', content: await readWorkshopPrompt(kind) },
              { role: 'user', content: prompt }
            ]
          }), signal: AbortSignal.timeout(90_000)
        });
        if (!upstream.ok) return send(502, { error: 'El proveedor rechazó la generación (HTTP ' + upstream.status + ').' });
        const message = (await upstream.json()).choices?.[0]?.message?.content;
        let blueprint;
        try { blueprint = JSON.parse(message); } catch { return send(422, { error: 'El modelo no devolvió una configuración JSON utilizable.' }); }
        const spec = kind === 'level' ? levelSpec(blueprint) : enemySpec(blueprint);
        if (!spec) return send(422, { error: 'La propuesta del modelo quedó fuera de los rangos del juego.' });
        return send(200, { spec });
      }
      if (['cover', 'cover-status', 'image', 'image-status'].includes(kind)) {
        if (!key) return send(503, { error: 'Falta ELEVENLABS_API_KEY en el entorno local.' });
        return await workshopCover({ key, kind, id: input.id, reference: input.reference, prompt }, send);
      }
      if (!['transcribe', 'speak', 'sound'].includes(kind)) return send(400, { error: 'Acción desconocida.' });
      if (!key) return send(503, { error: 'Falta ELEVENLABS_API_KEY en el entorno local.' });
      let endpoint, data, headers = { 'xi-api-key': key };
      if (kind === 'transcribe') {
        const type = typeof mime === 'string' ? mime.split(';')[0] : '';
        if (!Object.hasOwn(audioTypes, type) || typeof audio !== 'string' || !/^[a-z0-9+/]+={0,2}$/i.test(audio))
          return send(400, { error: 'Formato de grabación no admitido.' });
        endpoint = 'speech-to-text';
        data = new FormData();
        data.set('model_id', 'scribe_v2');
        data.set('file', new Blob([Buffer.from(audio, 'base64')], { type }), 'dictado.' + audioTypes[type]);
      } else {
        if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 800)
          return send(400, { error: 'Introduce una descripción de hasta 800 caracteres.' });
        headers['Content-Type'] = 'application/json';
        endpoint = kind === 'sound' ? 'sound-generation' : 'text-to-speech/' + encodeURIComponent(env.ELEVENLABS_VOICE_ID || defaultVoice);
        data = JSON.stringify(kind === 'sound'
          ? { model_id: 'eleven_text_to_sound_v3', text: (await readWorkshopPrompt('sound')).trim() + ' ' + prompt, duration_seconds: 2 }
          : { model_id: 'eleven_multilingual_v2', text: prompt });
        endpoint += '?output_format=mp3_44100_128';
      }
      const upstream = await fetch(eleven + endpoint, { method: 'POST', headers, body: data, signal: AbortSignal.timeout(90_000) });
      if (!upstream.ok) return send(502, { error: 'ElevenLabs rechazó la solicitud (HTTP ' + upstream.status + ').' });
      if (kind === 'transcribe') {
        const spoken = (await upstream.json()).text;
        if (!spoken?.trim()) return send(422, { error: 'No se detectó voz en la grabación.' });
        return send(200, { text: spoken.trim().slice(0, 1600) });
      }
      if (!upstream.headers.get('content-type')?.startsWith('audio/')) return send(502, { error: 'ElevenLabs no devolvió audio.' });
      const buffer = Buffer.from(await upstream.arrayBuffer());
      return send(200, { audio: buffer.toString('base64') });
    } catch {
      return send(502, { error: 'La solicitud no pudo completarse. Revisa la conexión y vuelve a intentarlo.' });
    } finally {
      busy = false;
    }
  });
}
