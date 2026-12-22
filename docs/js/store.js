// Где лежат уроки на этом устройстве. Компьютер — файл lessons.json через serve.py (он ставит data-pc странице);
// телефон — память браузера (IndexedDB). Обе стороны: load, save({номер: {поле: значение}}) — меняются только присланные поля.
const Store = (() => {
  const PC = document.documentElement.dataset.pc;
  const json = async r => { const j = await r.json(); if (!r.ok) throw Error(j.error || "ошибка " + r.status); return j; };
  const post = (url, body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const pc = {
    load: async () => json(await fetch("/api/data")),
    save: async changes => json(await post("/api/data", { changes })),
    last: changes => navigator.sendBeacon("/api/data", new Blob([JSON.stringify({ changes })], { type: "application/json" })),
    why: (e, unsaved) => !(e instanceof TypeError) ? e.message : "программа остановлена — открой Репетитор заново" + (unsaved ? ", эту страницу не закрывай" : ""),
    report: text => post("/api/log", { text }).catch(() => { /* журнал недоступен */ }),
    log: async () => { try { return (await json(await fetch("/api/log"))).log; } catch (e) { return "Программа остановлена"; } },
  };

  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open("repetitor", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("lessons");
    r.onsuccess = () => { r.result.onclose = r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); };
    r.onerror = () => { dbp = null; no(r.error); };
  }));
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((ok, no) => {
      const t = d.transaction("lessons", mode, { durability: "strict" }), out = {};
      t.oncomplete = () => ok(out); t.onabort = t.onerror = () => no(t.error || Error("память телефона не отвечает"));
      fn(t.objectStore("lessons"), out);
    });
  }
  const phone = {
    load: () => tx("readonly", (s, out) => {
      out.lessons = {}; out.problems = [];
      s.openCursor().onsuccess = e => { const c = e.target.result; if (c) { out.lessons[c.key] = c.value; c.continue(); } };
    }),
    save: changes => tx("readwrite", (s, out) => {
      out.problems = [];
      for (const [id, f] of Object.entries(changes)) { const g = s.get(id); g.onsuccess = () => s.put({ ...g.result, ...f }, id); }
    }),
    last: changes => { phone.save(changes).catch(() => { /* страница уже закрывается */ }); },
    why: e => (e && e.name === "QuotaExceededError" ? "в памяти телефона нет места" : (e && e.message) || "память телефона не отвечает"),
    report: () => { /* журнал телефона ведёт errlog.js */ },
    log: async () => "",
  };
  return { pc: !!PC, sandbox: PC === "sandbox", ...(PC ? pc : phone) };
})();
