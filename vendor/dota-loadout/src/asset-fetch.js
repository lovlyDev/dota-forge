import { cachedAsset } from './asset-cache.js';

async function download(url, timeout, signal) {
  const deadline = AbortSignal.timeout(timeout);
  const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, deadline]) : deadline });
  if (!response.ok) throw Object.assign(new Error(`${url}: ${response.status}`), { status: response.status });
  return response.arrayBuffer();
}

export async function assetJson(url) {
  const data = await cachedAsset('json', url, async () => {
    const bytes = await download(url, 15_000);
    JSON.parse(new TextDecoder().decode(bytes));
    return bytes;
  });
  return JSON.parse(new TextDecoder().decode(data));
}

export async function assetModel(loader, url) {
  if (!new URL(url, document.baseURI).pathname.endsWith('.glb')) return loader.loadAsync(url);
  const signal = loader.manager.abortController.signal;
  const data = await cachedAsset('model', url, async () => {
    const bytes = await download(url, 24_000, signal);
    if (bytes.byteLength < 12 || new DataView(bytes).getUint32(0, true) !== 0x46546c67) throw new Error(`Invalid model: ${url}`);
    return bytes;
  });
  signal.throwIfAborted();
  return loader.parseAsync(data, new URL('.', url).href);
}
