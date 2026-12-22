// Обмен с общей базой (таблица r_lessons). Одинаков на компьютере и телефоне; проверяется в test_sync.js.
// Уроки всегда сначала сохранены на устройстве (store.js), база — место встречи двух устройств.
// Очереди нет: у каждого урока помним номер в базе (rev) и отпечаток того, что было передано. Отличается — берём строку
// из базы, сливаем и пишем, только если rev тот же. Память потеряна или файл восстановлен из копии — просто сольётся заново.
(function (root) {
  const Merge = typeof module !== "undefined" ? require("./merge.js") : root.Merge;
  const PAGE = 1000, PART = 40;

  // o: client() → клиент базы (или ошибка), lessons() → уроки сейчас, apply({id: урок}) — принять слитое, memory {get, set}, show(состояние)
  function create(o) {
    let busy = null, again = false, state = { s: "wait", left: 0, at: 0, text: "", mail: "" };
    const set = x => { state = { ...state, ...x }; o.show(state); };
    const mem = () => ({ uid: "", rev: {}, sum: {}, at: 0, mail: "", ...o.memory.get() });
    const dirty = m => Object.entries(o.lessons()).filter(([id, l]) => m.sum[id] !== Merge.print(l)).map(x => x[0]);
    const must = r => { if (r.error) throw Object.assign(Error(r.error.message || "ошибка базы"), { code: r.error.code, status: r.status }); return r.data; };
    const noNet = e => !!e && (e.name === "AuthRetryableFetchError" || [0, 408, 429, 502, 503, 504].includes(e.status) || /fetch|network|abort|timeout|нет связи/i.test(`${e.name} ${e.message}`));

    async function turn() {
      const sb = await o.client();
      const { data, error } = await sb.auth.getSession();
      if (error && noNet(error)) throw error;
      const user = data && data.session && data.session.user;
      if (!user) return set({ s: "login", left: dirty(mem()).length });
      const m = mem();
      if (m.uid && m.uid !== user.id) return set({ s: "other", mail: user.email || "", left: dirty(m).length });
      m.uid = user.id; m.mail = user.email || "";
      const revs = {};
      for (let i = 0; ; i += PAGE) {
        const rows = must(await sb.from("r_lessons").select("id,rev").order("id").range(i, i + PAGE - 1));
        rows.forEach(r => { revs[r.id] = r.rev; });
        if (rows.length < PAGE) break;
      }
      const ids = [...new Set([...Object.keys(o.lessons()), ...Object.keys(revs)])]
        .filter(id => m.rev[id] !== revs[id] || !o.lessons()[id] || m.sum[id] !== Merge.print(o.lessons()[id]));
      for (let i = 0; i < ids.length; i += PART) {
        const part = ids.slice(i, i + PART), known = part.filter(id => id in revs), cloud = {};
        if (known.length) must(await sb.from("r_lessons").select("id,rev,data").in("id", known)).forEach(r => { cloud[r.id] = r; });
        const got = {}, send = [];
        for (const id of part) { // без ожиданий: набранное в это время не потеряется
          const mine = o.lessons()[id], row = cloud[id];
          if (!mine && !row) continue;
          const l = Merge.merge(mine, row && row.data);
          if (!mine || !Merge.same(mine, l)) got[id] = l;
          if (!row || Merge.canon(row.data) !== Merge.canon(l)) send.push([id, l, row]);
          else { m.rev[id] = row.rev; m.sum[id] = Merge.print(l); }
        }
        if (Object.keys(got).length) o.apply(got);
        for (const [id, l, row] of send) {
          const t = sb.from("r_lessons");
          const r = row ? await t.update({ data: l, rev: row.rev + 1, updated_at: new Date().toISOString() }).eq("id", id).eq("rev", row.rev).select("rev")
            : await t.insert({ id, data: l }).select("rev");
          if (r.error && r.error.code === "23505") { again = true; continue; } // второе устройство успело раньше
          const back = must(r);
          if (!back.length) { again = true; continue; }
          m.rev[id] = back[0].rev; m.sum[id] = Merge.print(l);
        }
        o.memory.set(m);
      }
      m.at = Date.now(); o.memory.set(m);
      set({ s: "ok", at: m.at, mail: m.mail, left: dirty(m).length, text: "" });
    }
    function run() {
      if (busy) { again = true; return busy; }
      busy = (async () => {
        for (let i = 0; i < 5; i++) {
          again = false;
          try { await turn(); } catch (e) {
            const m = mem(), off = noNet(e);
            if (!off) console.error(e);
            set({ s: off ? "off" : "err", text: off ? "" : e.message, left: dirty(m).length, at: m.at, mail: m.mail });
            break;
          }
          if (!again) break;
        }
        busy = null;
      })();
      return busy;
    }
    return { run, state: () => state, left: () => dirty(mem()).length, forget: () => o.memory.set({}) };
  }
  if (typeof module !== "undefined") module.exports = { create }; else root.Sync = { create };
})(this);
