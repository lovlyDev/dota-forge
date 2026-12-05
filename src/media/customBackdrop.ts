let open: Promise<IDBDatabase> | undefined;

function database() {
  return open ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('forge-backdrop', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('images');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readBackdrop() {
  const db = await database();
  return new Promise<Blob | undefined>((resolve, reject) => {
    const request = db.transaction('images').objectStore('images').get('custom');
    request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function saveBackdrop(blob: Blob) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const transaction = db.transaction('images', 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    transaction.objectStore('images').put(blob, 'custom');
  });
}
