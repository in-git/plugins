function call(message) {
  return new Promise((resolve) => {
    if (!chrome?.runtime?.sendMessage) return resolve({ error: '扩展后台不可用' });
    try {
      chrome.runtime.sendMessage(message, (result) => {
        const err = chrome.runtime?.lastError;
        resolve(err ? { error: err.message } : result || { error: '本地服务无响应' });
      });
    } catch (err) {
      resolve({ error: err?.message || String(err) });
    }
  });
}

export async function fetchLocalTree() {
  const res = await call({ type: 'local:tree' });
  if (res.error) throw new Error(res.error);
  return res.data;
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const size = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += size) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + size));
  }
  return btoa(binary);
}

export async function createLocalFolder(name, parentId) {
  const res = await call({ type: 'local:createFolder', name, parentId });
  if (res.error) throw new Error(res.error);
  return res.data;
}

export async function fetchRemoteVideo(url) {
  const res = await call({ type: 'video:fetch', url });
  if (res.error) throw new Error(res.error);
  return res.data;
}

export async function probeImageUrl(url) {
  const res = await call({ type: 'image:probe', url });
  if (res.error) throw new Error(res.error);
  return res.data;
}

export async function fetchRemoteImage(url) {
  const res = await call({ type: 'image:fetch', url });
  if (res.error) throw new Error(res.error);
  return res.data;
}

export async function uploadLocalFiles(parentId, files, sourceUrl, category) {
  const payload = await Promise.all(files.map(async (file) => ({
    name: file.name || 'image.png',
    type: file.type || 'application/octet-stream',
    base64: typeof file.base64 === 'string'
      ? file.base64
      : toBase64(await file.arrayBuffer())
  })));
  const res = await call({ type: 'local:upload', parentId, sourceUrl, category, files: payload });
  if (res.error) throw new Error(res.error);
  return res.data;
}
