import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const fields = ['OPENROUTER_API_KEY', 'DEEPSEEK_API_KEY', 'ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID'];
const aad = Buffer.from('CyberOps workshop vault v1');
const encoded = value => Buffer.from(value, 'base64');

async function encrypt(password, values) {
  const salt = randomBytes(16), iv = randomBytes(12);
  const key = await derive(password, salt, 32, { N: 32768, maxmem: 64 * 1024 * 1024 });
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad);
  const data = Buffer.concat([cipher.update(JSON.stringify(values), 'utf8'), cipher.final()]);
  return { version: 1, salt: salt.toString('base64'), iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'), data: data.toString('base64') };
}

async function decrypt(password, vault) {
  if (vault.version !== 1) throw Error('Versión de bóveda inválida.');
  const key = await derive(password, encoded(vault.salt), 32, { N: 32768, maxmem: 64 * 1024 * 1024 });
  const decipher = createDecipheriv('aes-256-gcm', key, encoded(vault.iv));
  decipher.setAAD(aad);
  decipher.setAuthTag(encoded(vault.tag));
  return JSON.parse(Buffer.concat([decipher.update(encoded(vault.data)), decipher.final()]).toString('utf8'));
}

export function createWorkshopVault(root, fallback) {
  const path = resolve(root, '.cyberops-vault.json');
  const file = readFile(path, 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  let stored;
  let unlocked;
  const ready = file.then(data => { stored = data; }, () => { stored = undefined; });
  let busy = false;
  return {
    async credentials() {
      await ready;
      return stored === null ? fallback : unlocked ?? {};
    },
    install(server) {
      server.middlewares.use('/__cyberops_vault', async (req, res) => {
        const send = (status, data) => {
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify(data));
        };
        const host = req.headers.host;
        if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host ?? '') ||
            !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) return send(403, {});
        await ready;
        if (stored === undefined) return send(500, { error: 'No se pudo leer la bóveda cifrada.' });
        if (req.method === 'GET') return send(200, { exists: !!stored, unlocked: !!unlocked });
        if (req.method !== 'POST' || req.headers.origin !== 'http://' + host ||
            !req.headers['content-type']?.startsWith('application/json')) return send(403, {});
        if (busy) return send(409, { error: 'La bóveda está ocupada.' });
        busy = true;
        try {
          let body = '';
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 8192) return send(413, { error: 'Solicitud demasiado grande.' });
          }
          let input;
          try { input = JSON.parse(body); } catch { return send(400, { error: 'Solicitud inválida.' }); }
          if (input?.action === 'lock') {
            unlocked = undefined;
            return send(200, { exists: !!stored, unlocked: false });
          }
          const { action, password, keys } = input ?? {};
          if (!['save', 'unlock'].includes(action) || typeof password !== 'string' || password.length < 8 || password.length > 256)
            return send(400, { error: 'Usa una clave maestra de 8 caracteres o más.' });
          if (action === 'unlock' && !stored) return send(404, { error: 'Crea primero una bóveda.' });
          let values = {};
          if (stored) {
            try { values = await decrypt(password, stored); } catch { return send(401, { error: 'Clave maestra incorrecta o bóveda dañada.' }); }
          }
          if (action === 'save') {
            for (const field of fields) {
              const value = keys?.[field];
              if (typeof value === 'string' && value.trim().length <= 512 && value.trim()) values[field] = value.trim();
            }
            if (!fields.some(field => field.endsWith('_API_KEY') && values[field]))
              return send(400, { error: 'Introduce al menos una clave de proveedor.' });
            const next = await encrypt(password, values);
            await writeFile(path + '.tmp', JSON.stringify(next), { mode: 0o600, flag: 'wx' });
            await rename(path + '.tmp', path);
            stored = next;
          }
          unlocked = values;
          return send(200, { exists: true, unlocked: true });
        } catch {
          return send(500, { error: 'No se pudo guardar o abrir la bóveda.' });
        } finally { busy = false; }
      });
    }
  };
}
