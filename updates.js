// The browser only re-reads an unpacked extension when told to. If the files on disk are newer, load them.
const Updates = {
  async check() {
    const api = globalThis.browser ?? chrome;
    try {
      const disk = await (await fetch(api.runtime.getURL('manifest.json'), { cache: 'no-store' })).json();
      if (disk.version !== api.runtime.getManifest().version) { api.runtime.reload(); return true; }
    } catch {}
    return false;
  }
};
