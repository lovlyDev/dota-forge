// This cache works on HTTP as well as HTTPS. User data lives in separate stores.
const policy = {
  json: { entries: 96, bytes: 512 * 1024, lifetime: 60 * 60_000 },
  model: { entries: 24, bytes: 6 * 1024 * 1024, lifetime: 60 * 60_000 },
};
let database;

function openCache() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('forge-model-cache', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('assets', { keyPath: 'key' }).createIndex('age', ['kind', 'saved']);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Asset cache unavailable'));
  });
}

async function find(key) {
  const db = await openCache();
  return new Promise((resolve, reject) => {
    const request = db.transaction('assets').objectStore('assets').get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function save(key, kind, value) {
  const db = await openCache();
  const settings = policy[kind];
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('assets', 'readwrite');
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
    const store = transaction.objectStore('assets');
    store.put({ key, kind, value, saved: Date.now() });
    const index = store.index('age');
    const range = IDBKeyRange.bound([kind, 0], [kind, Number.MAX_SAFE_INTEGER]);
    const count = index.count(range);
    count.onsuccess = () => {
      let excess = count.result - settings.entries;
      if (excess <= 0) return;
      const request = index.openKeyCursor(range);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor || excess <= 0) return;
        store.delete(cursor.primaryKey);
        excess--;
        cursor.continue();
      };
    };
  });
}

export async function cachedAsset(kind, url, download) {
  const key = kind + ':' + url;
  const settings = policy[kind];
  const cached = await find(key).catch(() => undefined);
  const age = cached ? Date.now() - cached.saved : Infinity;
  if (age < settings.lifetime) return cached.value;
  try {
    const value = await download();
    if (value.byteLength <= settings.bytes) void save(key, kind, value).catch(() => {});
    return value;
  } catch (error) {
    if (cached && error.status !== 404 && age < 7 * 24 * 60 * 60_000) return cached.value;
    throw error;
  }
}
