let connection;
function database() {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('cyberops-custom-assets', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('assets', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

async function access(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('assets', mode);
    const request = operation(transaction.objectStore('assets'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const listCustomAssets = () => access('readonly', store => store.getAll());
export const deleteCustomAsset = id => access('readwrite', store => store.delete(id));
export function saveCustomAsset({ id = crypto.randomUUID(), name, blob, sequence }) {
  const allowed = /^(image\/(png|jpeg|webp|gif)|audio\/(mpeg|mp3|wav|wave|x-wav|ogg|mp4|webm))$/;
  if (!name.trim() || name.length > 100 || !blob?.size || blob.size > 20_000_000 || !allowed.test(blob.type) ||
    (sequence && (!/^image\/(gif|webp)$/.test(sequence.type) || !sequence.size || sequence.size > 20_000_000)))
    throw new Error('Indica un nombre y un archivo compatible de hasta 20 MB. Para la secuencia usa un GIF o WebP.');
  return access('readwrite', store => store.put({ id, name: name.trim(), blob, sequence }));
}
