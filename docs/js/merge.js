// Слияние одного урока с двух устройств. Без страницы и базы: проверяется в test_sync.js.
// У урока поле mt — когда что правили (мс): t — текст (тема, конспект, задачи), d — удаление, a[i] — ответ i.
// Правила: текст и удаление — побеждает более поздняя правка; ответы — каждый сам по себе, более поздний;
// проверка — более поздняя, «зачтено» не пропадает; повторение — засчитывается первая проверка.
// Порядок сторон не важен: merge(a, b) = merge(b, a), повторное слияние ничего не меняет.
(function (root) {
  const L = typeof module !== "undefined" ? require("./lessons.js") : root.Lessons;
  const TEXT = ["subject", "topic", "kind", "part", "notes", "tasks"];
  const ms = s => (s && Date.parse(s)) || 0;
  const pick = (l, keys) => Object.fromEntries(keys.map(k => [k, l[k]]));

  // Одинаковая запись для сравнения: ключи по порядку, пустые поля не в счёт (база ключи переставляет)
  function canon(v) {
    if (Array.isArray(v)) return "[" + v.map(x => canon(x ?? null)).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).filter(k => v[k] != null).sort().map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
    return JSON.stringify(v ?? null);
  }
  function hash(s) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  // Урок без отметок времени (сделан первой версией) — отметки по датам урока
  function norm(l) {
    const m = l.mt || {}, answers = l.tasks.map((t, i) => (l.answers || [])[i] || "");
    return { ...l, answers, deleted: l.deleted || null, mt: {
      t: m.t || ms(l.added), d: m.d || ms(l.deleted),
      a: answers.map((x, i) => (m.a || [])[i] || (x ? ms(l.checkedAt) || ms(l.added) : 0)),
    } };
  }

  // Правка на этом устройстве: к полям — отметки. Всегда позже прежней, даже если часы второго устройства спешат
  function stamp(old, fields, now = Date.now()) {
    if (!old) return { ...fields, mt: { t: now, d: 0, a: (fields.answers || []).map(() => 0) } };
    const o = norm(old), mt = { ...o.mt, a: [...o.mt.a] }, later = x => Math.max(now, (x || 0) + 1);
    let before = o.answers;
    if (fields.tasks) {
      const from = L.taskMap(o.tasks, fields.tasks);
      mt.t = later(mt.t); mt.a = from.map(j => (j < 0 ? 0 : o.mt.a[j])); before = from.map(j => (j < 0 ? "" : o.answers[j]));
    }
    if (fields.answers) fields.answers.forEach((x, i) => { if ((x || "") !== (before[i] || "")) mt.a[i] = later(mt.a[i]); });
    if ("deleted" in fields) mt.d = later(mt.d);
    return { ...fields, mt };
  }

  // Урок со старым текстом — на новый текст: ответы у тех же задач, проверенное пересчитано
  function rebase(l, to) {
    const from = L.taskMap(l.tasks, to.tasks), take = (list, none) => from.map(j => (j < 0 ? none : (list || [])[j] || none));
    const r = { ...l, ...pick(to, TEXT), answers: take(l.answers, ""), mt: { ...l.mt, t: to.mt.t, a: take(l.mt.a, 0) } };
    if (!l.checkedAt) return r;
    const checked = take(l.checked, ""), g = L.grade({ ...r, answers: checked, passedAt: null, failedAt: null }, l.checkedAt);
    if (g.passedAt && l.passedAt) g.passedAt = l.passedAt;
    return { ...r, ...g, checked };
  }

  const first = (a, b) => (!a ? b || null : !b ? a : a < b ? a : b);
  function merge(x, y) {
    if (!x || !y) return norm(x || y);
    let a = norm(x), b = norm(y);
    const ta = canon(pick(a, TEXT)), tb = canon(pick(b, TEXT));
    if (a.mt.t < b.mt.t || (a.mt.t === b.mt.t && (ta < tb || (ta === tb && canon(a) < canon(b))))) [a, b] = [b, a]; // a — чей текст
    if (ta !== tb) b = rebase(b, a);
    const mt = { t: a.mt.t, d: Math.max(a.mt.d, b.mt.d), a: [] };
    const answers = a.tasks.map((t, i) => {
      const [p, q, s, r] = [a.answers[i], b.answers[i], a.mt.a[i], b.mt.a[i]];
      mt.a[i] = Math.max(s, r);
      return s !== r ? (s > r ? p : q) : !p || !q ? p || q : p > q ? p : q;
    });
    const out = { ...b, ...a, answers, mt, added: first(a.added, b.added), deleted: a.mt.d === b.mt.d ? a.deleted || b.deleted : a.mt.d > b.mt.d ? a.deleted : b.deleted };
    if (a.checkedAt || b.checkedAt) {
      const early = a.kind === "review"; // повторение — с первого раза, вторая проверка не в счёт
      const c = !b.checkedAt ? a : !a.checkedAt ? b : a.checkedAt === b.checkedAt ? a : (a.checkedAt < b.checkedAt) === early ? a : b;
      Object.assign(out, pick(c, ["ok", "checked", "checkedAt", "passedAt", "failedAt"]));
      if (early) out.answers = c.checked.map(v => v || "");
      else { out.passedAt = first(a.passedAt, b.passedAt); out.failedAt = first(a.failedAt, b.failedAt); }
    }
    return out;
  }
  // Один и тот же урок, вставленный на обоих устройствах, — один и тот же номер
  const idOf = p => "h" + hash(canon(pick(p, ["topic", "kind", "part", "notes", "tasks"])));

  const api = { canon, hash, norm, stamp, merge, idOf, same: (a, b) => canon(norm(a)) === canon(norm(b)), print: l => hash(canon(norm(l))) };
  if (typeof module !== "undefined") module.exports = api; else root.Merge = api;
})(this);
