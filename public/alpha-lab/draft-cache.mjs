// Retain v1 keys and JSON representations. Access may fail in private browsing.
function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}
const LOCAL = 'ponyma777:alpha-research-drafts:v1';
const PREFIX = 'ponyma777:alpha-cloud-drafts:v1:';
export function localDraftCache(storage=browserStorage()) {
  return {
    changed(key) { return key === null || key === LOCAL; },
    read() {
      try {
        const value = JSON.parse(storage.getItem(LOCAL) || '[]');
        return Array.isArray(value) ? value.filter(d => d && typeof d.id === 'string' && d.status === 'research_draft') : [];
      } catch { return []; }
    },
    save(drafts, draft) {
      const next = drafts.some(d=>d.id===draft.id)
        ? drafts.map(d=>d.id===draft.id ? draft : d) : [...drafts,draft];
      storage.setItem(LOCAL,JSON.stringify(next));
      return next;
    }
  };
}
export function draftCache(storage=browserStorage()) {
  const key = owner => PREFIX + encodeURIComponent(owner);
  const read = path => JSON.parse(storage.getItem(path) || 'null');
  const write = (path,value) => storage.setItem(path,JSON.stringify(value));
  function keys(prefix) {
    if (typeof storage?.key !== 'function' || typeof storage.length !== 'number') throw Error('storage_unavailable');
    const result = [];
    for(let i=0;i<storage.length;i++){
      const name=storage.key(i);
      if (name?.startsWith(prefix)) result.push(name);
    }
    return result;
  }
  return {
    snapshot(owner) {
      const raw = storage.getItem(key(owner));
      if (!raw) return null;
      const snapshot = JSON.parse(raw);
      if (snapshot === null) throw Error('corrupt');
      return snapshot;
    },
    saveSnapshot: (owner,value) => write(key(owner),value),
    editor: owner => read(key(owner)+':editor'),
    saveEditor: (owner,value) => write(key(owner)+':editor',value),
    receipt: (owner,id) => read(key(owner)+':receipt:'+encodeURIComponent(id)),
    saveReceipt: (owner,id,value) => write(key(owner)+':receipt:'+encodeURIComponent(id),value),
    marker: (owner,id) => read(key(owner)+':import:'+id),
    saveMarker: (owner,id,value) => write(key(owner)+':import:'+id,value),
    markerKeys: owner => keys(key(owner)+':import:'),
    journalKeys: owner => keys(key(owner)+':journal:'),
    saveJournal(owner,writer,sequence,row) {
      const path = key(owner)+':journal:'+writer+':'+sequence;
      write(path,{version:1,owner,writer,sequence,row});
      return path;
    },
    read, exists: path => !!storage.getItem(path), remove: path => storage.removeItem(path)
  };
}
