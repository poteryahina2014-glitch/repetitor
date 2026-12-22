// Запуск: /?test — проверки, /?mock — ненастоящая база (только на компьютере), иначе — работа.
(() => {
  const script = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src, onload: ok, onerror: no })));
  if (location.search === "?test") return script("js/test_cloud.js").then(() => script("js/test_page.js"));
  const go = () => { drawList(); load().then(() => Cloud.start()); };
  if (Cloud.fake) script("js/test_cloud.js").then(go); else go();

  // Телефон: открывается без интернета, система не чистит уроки сама
  if (!Store.pc && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(e => console.error(e));
  if (!Store.pc && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { /* решает браузер */ });

  // Вышла новая версия странички — полоска «Обновить»
  async function fresh() {
    try {
      const m = /APP_VERSION\s*=\s*"([^"]+)"/.exec(await (await fetch("version.js", { cache: "no-cache" })).text());
      if (m && m[1] !== window.APP_VERSION) $("#upd").hidden = false;
    } catch (e) { /* нет связи — в другой раз */ }
  }
  $("#upd button").onclick = async () => { await flush(); location.reload(); };
  fresh(); document.addEventListener("visibilitychange", () => { if (!document.hidden) fresh(); });
})();
