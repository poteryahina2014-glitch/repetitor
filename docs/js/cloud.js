// Обмен на страничке: вход, кнопка ⇅ и её окно, когда передавать. Сам обмен — sync.js.
const Cloud = (() => {
  const LIB = ["https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.76.1/dist/umd/supabase.js", "sha384-I0S+WEYpKLUT/t1llPKT4+JS+TvKhTBZW6gswQLnxORTICHRt89vwx5dtLl+EfeE"];
  const fake = new URLSearchParams(location.search).has("mock") && ["localhost", "127.0.0.1"].includes(location.hostname);
  const KEY = "repetitor:sync" + (fake ? ":mock" : "");
  let sb = null, loading = null, timer = 0, on = false, say = "", mem = {};
  try { mem = JSON.parse(localStorage[KEY] || "{}"); } catch (e) { /* память обмена испорчена — сольётся заново */ }
  const memory = {
    get: () => { try { return JSON.parse(localStorage[KEY] || "{}"); } catch (e) { return mem; } },
    set: m => { mem = m; try { localStorage[KEY] = JSON.stringify(m); } catch (e) { /* хранилище закрыто — в следующий раз сольётся заново */ } },
  };

  // Библиотека базы — не вместе со страничкой: без интернета Репетитор открывается сразу
  function client() {
    if (sb) return Promise.resolve(sb);
    if (fake) return Promise.resolve(sb = mock());
    if (!loading) loading = new Promise((ok, no) => {
      const el = document.createElement("script"), stop = m => { clearTimeout(late); el.remove(); loading = null; no(Object.assign(Error(m), { status: 0 })); };
      const late = setTimeout(() => stop("нет связи"), 20000);
      el.integrity = LIB[1]; el.crossOrigin = "anonymous"; el.src = LIB[0]; el.onerror = () => stop("нет связи");
      el.onload = () => { clearTimeout(late); sb = supabase.createClient(CONFIG.url, CONFIG.key, { global: { fetch: patient } }); ok(sb); };
      document.head.append(el);
    });
    return loading;
  }
  // Связь «есть, но не отвечает» — не ждать вечно
  function patient(url, o = {}) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
    if (o.signal) o.signal.addEventListener("abort", () => c.abort());
    return fetch(url, { ...o, signal: c.signal }).finally(() => clearTimeout(t));
  }
  // /?mock на этом компьютере: ненастоящая база в памяти браузера, второе устройство — window.other
  function mock() {
    const k = "repetitor:mockdb", c = testCloud(JSON.parse(localStorage[k] || "{}"));
    c.saved = () => { localStorage[k] = JSON.stringify(c.rows); };
    window.mockCloud = c; window.mockDevice = c.device(localStorage[k + ":in"] ? undefined : null);
    return window.mockDevice.client;
  }

  const sync = Sync.create({ client, lessons: () => lessons, apply: got => accept(got), memory, show: () => { paint(); if ($("#cloudDlg").open) fill(); } });
  async function go() {
    clearTimeout(timer);
    if (!on || !ready || Object.keys(pending).length) return;
    const one = async () => { await load(); await sync.run(); }; // вторая вкладка ждёт: уроки перечитаны, чужое не затрётся
    await (navigator.locks ? navigator.locks.request("repetitor-sync", one) : one());
    const s = sync.state().s; if (s === "login" && !Store.pc && !memory.get().uid && !go.asked) { go.asked = true; if (!document.querySelector("dialog[open]")) openDlg(); }
  }
  const soon = (ms = 1500) => { if (!on) return; clearTimeout(timer); timer = setTimeout(go, ms); paint(); };

  // ---------- кнопка и окно ----------
  const count = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "урок" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? "урока" : "уроков"}`;
  const when = ms => { const d = L.stamp(new Date(ms)); return (L.day(d) === today() ? "сегодня" : L.ru(d)) + " " + d.slice(11, 16); };
  function about() {
    const st = sync.state(), n = ready ? sync.left() : 0;
    if (Store.sandbox) return ["", "Проба: обмен выключен"];
    if (st.s === "login") return ["stop", "Нужен вход"];
    if (st.s === "other") return ["stop", `Вход под другой почтой: ${st.mail}`];
    if (st.s === "err") return ["stop", `База отказала: ${st.text}`];
    if (n) return ["wait", st.s === "off" ? `Нет связи — ждёт отправки: ${count(n)}` : `Передаётся: ${count(n)}`];
    return st.s === "off" ? ["", "Нет связи, но всё уже передано"] : st.s === "ok" ? ["", "Всё передано"] : ["", "Проверяю…"];
  }
  function paint() { const [c, t] = about(); $("#cloud").className = "ico " + c; $("#cloud").title = "Телефон и компьютер: " + t; }
  function fill() {
    const st = sync.state(), form = st.s === "login" || st.s === "other", m = memory.get();
    const line = `<div>${esc(about()[1])}</div>`;
    if (form && $("#cloudMail")) return; // набранное не стирать
    $("#cloudBody").innerHTML = line + (form ? `<label>Почта<input id="cloudMail" type="email" autocomplete="email" required value="${esc(m.mail || "")}"></label><label>Пароль<input id="cloudPass" type="password" autocomplete="current-password" required></label><div id="cloudSay" class="bad" role="alert">${esc(say)}</div><button class="btn" id="cloudIn">Войти</button>`
      : `<span class="sub">${m.at ? "Последний обмен: " + when(m.at) : ""}</span><span class="sub">${m.mail ? "Вход: " + esc(m.mail) : ""}</span>${Store.sandbox ? "" : `<button type="button" class="btn g" id="cloudNow">Передать сейчас</button>`}`);
    if (!form && !Store.sandbox) $("#cloudNow").onclick = () => { soon(0); };
  }
  function openDlg() { say = ""; $("#cloudBody").innerHTML = ""; fill(); $("#cloudDlg").showModal(); soon(0); }
  const why = e => (/invalid login/i.test(e) ? "Неверная почта или пароль" : /not confirmed/i.test(e) ? "Почта ещё не подтверждена — открой письмо" : /rate limit/i.test(e) ? "Слишком много попыток, подожди немного" : /fetch|network|abort|нет связи/i.test(e) ? "Нет связи" : e);
  $("#cloud").onclick = openDlg;
  $("#cloudBody").onsubmit = async e => {
    e.preventDefault();
    const b = $("#cloudIn"); if (!b || b.disabled) return;
    b.disabled = true; $("#cloudSay").textContent = "";
    try {
      const { error } = await (await client()).auth.signInWithPassword({ email: $("#cloudMail").value.trim(), password: $("#cloudPass").value });
      if (error) throw error;
      if (fake) localStorage["repetitor:mockdb:in"] = 1;
      $("#cloudBody").innerHTML = ""; await go(); fill();
    } catch (x) { if ($("#cloudSay")) $("#cloudSay").textContent = why(x.message || String(x)); }
    if (b.isConnected) b.disabled = false;
  };

  function start() {
    if (Store.sandbox) return paint();
    on = true; soon(0);
    addEventListener("online", () => soon(0));
    setInterval(() => { if (!document.hidden) soon(0); }, 60000);
  }
  return { start, soon, go, sync, fake, use: (c, m) => { sb = c; on = !!c; memory.set(m || {}); } };
})();
