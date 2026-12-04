const KEY = '@animelist/cover_cache_v1';
function fileKey(url) {
  let a = 2166136261, b = 5381;
  for (let i=0;i<url.length;i++) { a = Math.imul(a ^ url.charCodeAt(i), 16777619); b = Math.imul(b,33) ^ url.charCodeAt(i); }
  return `${(a>>>0).toString(16)}-${(b>>>0).toString(16)}-${url.length}.img`;
}
function createCoverCache({ storage, fs, directory, maxBytes = 150*1024*1024 }) {
  let manifest, loading, queue = Promise.resolve();
  const pending = new Map(), lookups=new Map();
  async function load() {
    if (manifest) return manifest;
    if (!loading) loading = (async () => {
      try {
        const parsed = JSON.parse(await storage.getItem(KEY) || '{}');
        manifest = Object.fromEntries(Object.entries(parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}).filter(([url,x]) => /^https:\/\//.test(url) && x && x.file === fileKey(url) && Number.isFinite(x.bytes) && x.bytes > 0));
      } catch { manifest = {}; }
      return manifest;
    })();
    return loading;
  }
  function get(url){
    if(lookups.has(url))return lookups.get(url);
    const job=(async()=>{const data=await load(),entry=data[url];if(!entry||entry.file!==fileKey(url))return null;const uri=directory+entry.file;return (await fs.getInfoAsync(uri)).exists?uri:null;})();
    lookups.set(url,job);job.then(()=>lookups.delete(url),()=>lookups.delete(url));return job;
  }
  function cache(url) {
    if (!/^https:\/\//.test(url || '')) return Promise.resolve(null);
    if (pending.has(url)) return pending.get(url);
    const job = queue.then(async () => {
      const cached = await get(url); if (cached) return cached;
      const data = await load();
      const size = Object.values(data).reduce((n,x) => n+(Number(x.bytes)||0),0);
      if (size >= maxBytes) throw new Error('Las portadas ocupan el límite de 150 MB.');
      await fs.makeDirectoryAsync(directory, { intermediates: true });
      const uri = directory+fileKey(url);
      try {
        const result = await fs.downloadAsync(url, uri);
        const info = await fs.getInfoAsync(uri);
        if (result.status !== 200 || !info.exists || !info.size || info.size > 8*1024*1024 || size+info.size > maxBytes) throw new Error('No se pudo guardar esta portada.');
        const next = { ...data, [url]: { file: fileKey(url), bytes: info.size } };
        await storage.setItem(KEY, JSON.stringify(next)); manifest = next;
        return uri;
      } catch (e) { await fs.deleteAsync(uri, { idempotent: true }).catch(() => {}); throw e; }
    });
    queue = job.catch(() => {});
    pending.set(url, job);
    job.then(() => pending.delete(url), () => pending.delete(url));
    return job;
  }
  return { get, cache };
}
module.exports = { KEY, fileKey, createCoverCache };
