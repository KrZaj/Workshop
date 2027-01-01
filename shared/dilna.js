// Společné věci pro launcher i nástroje: jazyk, předání souborů, ukládání, offline režim.
// Shared by the launcher and the tools: language, file hand-over, saving, offline mode.
window.Dilna = (() => {
  const KEY = 'dilna-lang', root = new URL('../', document.currentScript.src);
  let lang = null;
  try { lang = localStorage.getItem(KEY); } catch (e) {}
  if (lang !== 'cs' && lang !== 'en') lang = /^(cs|sk)\b/i.test(navigator.language) ? 'cs' : 'en';

  // Soubory cestují mezi stránkami přes IndexedDB, nikam se neposílají.
  const store = (mode, run) => new Promise((ok, no) => {
    const o = indexedDB.open('dilna', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('files');
    o.onerror = () => no(o.error);
    o.onsuccess = () => {
      const db = o.result, tx = db.transaction('files', mode), q = run(tx.objectStore('files'));
      tx.oncomplete = () => { db.close(); ok(q && q.result); };
      tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
    };
  });

  if ('serviceWorker' in navigator && isSecureContext && location.protocol !== 'file:')
    addEventListener('load', () => navigator.serviceWorker.register(new URL('sw.js', root)).catch(() => {}));

  return {
    get lang() { return lang; },
    setLang(l) { lang = l; try { localStorage.setItem(KEY, l); } catch (e) {} },
    // launcher: uloží soubory a otevře nástroj
    async open(url, files) {
      try { await store('readwrite', s => s.put([...files], 'in')); location.href = url + '#files'; }
      catch (e) { location.href = url; }
    },
    // nástroj: vyzvedne soubory z launcheru, jinak vrátí []
    async take() {
      if (location.hash !== '#files') return [];
      history.replaceState(null, '', location.pathname + location.search);
      try { const f = await store('readonly', s => s.get('in')); await store('readwrite', s => s.clear()); return f || []; }
      catch (e) { return []; }
    },
    save(name, data) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
      a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
  };
})();
