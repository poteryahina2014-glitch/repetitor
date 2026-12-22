// Два устройства, пропавшая связь, одновременные правки: node test_sync.js
const L = require("./docs/js/lessons.js"), M = require("./docs/js/merge.js"), { create } = require("./docs/js/sync.js"), testCloud = require("./docs/js/test_cloud.js");
let bad = 0, n = 0;
const t = (name, ok) => { n++; if (!ok) { bad++; console.log("НЕТ  ", name); } };
const eq = (name, a, b) => { const ok = M.canon(a) === M.canon(b); t(name, ok); if (!ok) console.log("       есть ", M.canon(a).slice(0, 300), "\n       надо ", M.canon(b).slice(0, 300)); };
const clone = x => JSON.parse(JSON.stringify(x));
const at = m => L.stamp(new Date(2026, 11, 22, 10, m)), ms = m => new Date(2026, 11, 22, 10, m).getTime();
const make = (o = {}) => ({ id: "l1", subject: "Математика", topic: "7.1", kind: "main", part: "1", notes: "к", tasks: Array.from({ length: o.n || 10 }, (_, i) => ({ q: "q" + i, a: String(i) })), answers: Array(o.n || 10).fill(""), added: at(0), ...o });
const put = (l, fields, m) => ({ ...l, ...fields, ...M.stamp(l, fields, ms(m)) });
const say = (l, o, m) => put(l, { answers: l.answers.map((x, i) => (i in o ? o[i] : x)) }, m);
const all = l => Object.fromEntries(l.tasks.map((_, i) => [i, String(i)]));
const check = (l, m) => put(l, { ...L.grade(l, at(m)), checked: [...l.answers] }, m);
const both = (name, a, b) => { const x = M.merge(a, b); eq(name + ": порядок не важен", x, M.merge(b, a)); eq(name + ": повтор ничего не меняет", M.merge(x, a), x); eq(name + ": и со второй стороны", M.merge(b, x), x); return x; };

// ---------- слияние одного урока ----------
const base = put(null, make(), 0);
{ const x = both("разные ответы", say(base, { 0: "0", 1: "1" }, 5), say(base, { 1: "99", 2: "2" }, 6));
  eq("ответы с двух устройств — все, спорный — более поздний", x.answers.slice(0, 4), ["0", "99", "2", ""]); }
{ const x = both("стёртый ответ", say(say(base, { 0: "0" }, 5), { 0: "" }, 8), say(base, { 0: "0" }, 5)); t("стёрла позже — стёрт", x.answers[0] === ""); }
{ const old = make({ answers: ["7", ...Array(9).fill("")] }); t("урок первой версии, без отметок — ответ на месте", both("первая версия", old, clone(old)).answers[0] === "7");
  t("пустая копия ответ не затрёт", both("пустая копия", old, make()).answers[0] === "7"); }
{ const x = both("проверено и дописано", check(say(base, all(base), 5), 6), say(base, { 3: "3" }, 7));
  t("проверка и зачёт не пропали", x.passedAt === at(6) && x.checkedAt === at(6) && x.ok.length === 10); }
{ const a = check(say(base, { 0: "0" }, 5), 6), b = check(say(a, all(a), 7), 8), c = check(say(a, { 1: "9" }, 9), 10), x = both("две проверки", b, c);
  t("видна последняя проверка, зачёт остаётся", x.checkedAt === at(10) && x.passedAt === at(8) && x.failedAt === at(6)); }
{ const r = put(null, make({ kind: "review", n: 4, part: "" }), 0), x = both("повторение на двух", check(say(r, { 0: "0", 1: "1", 2: "9", 3: "9" }, 5), 6), check(say(r, all(r), 7), 8));
  t("засчитана первая проверка", x.checkedAt === at(6) && !x.passedAt && x.answers[2] === "9" && L.locked(x)); }
{ const les = put(null, make({ tasks: base.tasks.map((x, i) => (i < 4 ? { q: x.q, a: "77" } : x)) }), 0), done = check(say(les, all(les), 5), 6);
  t("с неверным ключом — ошибки", !done.passedAt);
  const e = L.edited(done, { ...done, tasks: base.tasks }), x = both("исправлен ответ урока", put(done, { ...e, checked: e.answers }, 7), say(done, { 9: "9 " }, 8));
  t("исправленный ключ пересчитан, ответ второго цел", x.passedAt === at(6) && x.tasks[0].a === "0" && x.answers[9] === "9 "); }
{ const x = both("задачи сдвинулись", put(base, { tasks: base.tasks.slice(2), answers: base.answers.slice(2) }, 6), say(base, { 5: "5" }, 7));
  t("ответ остался у своей задачи", x.tasks.length === 8 && x.tasks[3].q === "q5" && x.answers[3] === "5"); }
{ const x = both("удаление", put(base, { deleted: at(5) }, 5), say(base, { 1: "1" }, 6)); t("удалён, ответы внутри целы", x.deleted && x.answers[1] === "1");
  t("возвращённый — возвращён", !both("возврат", put(x, { deleted: null }, 9), x).deleted); }
{ const fast = say(base, { 0: "1" }, 50), x = say(M.merge(base, fast), { 0: "2" }, 10); t("часы второго спешат — новая правка всё равно новее", M.merge(x, fast).answers[0] === "2"); }
{ t("один урок на двух устройствах — один номер", M.idOf(make()) === M.idOf(make({ added: at(9), id: "x" })) && M.idOf(make()) !== M.idOf(make({ part: "2" }))); }

// случайные правки на двух копиях: слияние в любом порядке — одно и то же
{ let seed = 7, wrong = 0; const rnd = k => Math.floor((seed = (seed * 48271) % 2147483647) / 2147483647 * k);
  const act = (l, m) => { const k = rnd(12);
    if (k < 7) return L.locked(l) ? l : say(l, { [rnd(l.tasks.length)]: ["", "1", "2", "3"][rnd(4)] }, m);
    if (k < 9) return L.locked(l) ? l : check(l, m);
    if (k === 9) return put(l, { deleted: rnd(2) ? at(m) : null }, m);
    const e = L.edited(l, { ...l, tasks: l.tasks.map(x => (rnd(4) ? x : { q: x.q, a: String(rnd(4)) })) }); return put(l, { ...e, checked: l.checkedAt ? e.answers : [] }, m); };
  for (let round = 0; round < 2000; round++) {
    const start = put(null, make({ n: 4, kind: round % 4 ? "main" : "review" }), 0), dev = [start, start];
    for (let m = 1; m < 12; m++) { const d = rnd(2); dev[d] = act(dev[d], m); }
    const [a, b] = dev, x = M.canon(M.merge(a, b));
    if (x !== M.canon(M.merge(b, a)) || x !== M.canon(M.merge(M.merge(a, b), b)) || x !== M.canon(M.merge(a, M.merge(a, b)))) wrong++;
  }
  t(`случайные правки: не сошлись ${wrong} из 2000`, !wrong); }

// ---------- обмен ----------
const quiet = console.error; console.error = () => { };
function device(cloud, user) {
  const d = { lessons: {}, memory: {}, link: cloud.device(user), shown: null };
  d.sync = create({ client: async () => d.link.client, lessons: () => d.lessons, apply: got => { d.lessons = { ...d.lessons, ...clone(got) }; }, memory: { get: () => clone(d.memory), set: m => { d.memory = clone(m); } }, show: s => { d.shown = s; } });
  d.set = (id, f, m) => { d.lessons[id] = put(d.lessons[id], f, m); };
  d.answer = (id, o, m) => { d.lessons[id] = say(d.lessons[id], o, m); };
  return d;
}
(async () => {
  { const c = testCloud(), pc = device(c), ph = device(c);
    pc.set("l1", make(), 0); await pc.sync.run(); await ph.sync.run(); eq("урок с компьютера на телефоне", ph.lessons.l1, pc.lessons.l1); t("всё передано", ph.shown.s === "ok" && pc.shown.left === 0);
    const calls = c.calls; await ph.sync.run(); t("нечего передавать — один лёгкий запрос", c.calls === calls + 1);
    ph.link.down = pc.link.down = true; ph.answer("l1", { 0: "0", 1: "1" }, 5); pc.answer("l1", { 1: "9", 2: "2" }, 6); await ph.sync.run(); await pc.sync.run();
    t("нет связи — видно, правки на месте", ph.shown.s === "off" && ph.shown.left === 1 && ph.lessons.l1.answers[1] === "1");
    ph.link.down = pc.link.down = false; await ph.sync.run(); await pc.sync.run(); await ph.sync.run();
    eq("оба без связи — сошлись", ph.lessons.l1, pc.lessons.l1); eq("ответы обоих", pc.lessons.l1.answers.slice(0, 3), ["0", "9", "2"]); }

  { const c = testCloud(), a = device(c), b = device(c); a.set("l1", make(), 0); await a.sync.run(); await b.sync.run();
    a.answer("l1", { 0: "0" }, 5); b.answer("l1", { 1: "1" }, 6);
    let once = true; c.before = async q => { if (q.op === "update" && once) { once = false; await b.sync.run(); } }; await a.sync.run(); c.before = null; await b.sync.run();
    eq("второе устройство записало посередине — оба ответа", a.lessons.l1.answers.slice(0, 2), ["0", "1"]); eq("…и у второго", b.lessons.l1, a.lessons.l1); }

  { const c = testCloud(), a = device(c), b = device(c); a.set("h1", make({ id: "h1" }), 0); b.set("h1", make({ id: "h1", added: at(3) }), 3); b.answer("h1", { 4: "4" }, 4);
    let once = true; c.before = async q => { if (q.op === "insert" && once) { once = false; await b.sync.run(); } }; await a.sync.run(); c.before = null;
    t("один урок добавлен на обоих сразу — одна строка, ответ цел", Object.keys(c.rows).length === 1 && a.lessons.h1.answers[4] === "4"); }

  { const c = testCloud(), a = device(c); a.set("l1", make(), 0);
    let once = true; c.before = async q => { if (q.op === "insert" && once) { once = false; a.answer("l1", { 0: "0" }, 5); } }; await a.sync.run(); c.before = null;
    t("набрано во время отправки — ещё не передано", a.sync.left() === 1); await a.sync.run(); t("…и уходит следующим разом", a.sync.left() === 0 && c.rows["u1/l1"].data.answers[0] === "0"); }

  { const c = testCloud(), a = device(c), b = device(c); a.set("l1", make(), 0); await a.sync.run(); await b.sync.run(); const old = clone(a.lessons);
    a.answer("l1", { 0: "0" }, 5); await a.sync.run(); a.lessons = old; await a.sync.run(); t("файл восстановлен из старой копии — новое не затёрто", a.lessons.l1.answers[0] === "0" && c.rows["u1/l1"].data.answers[0] === "0");
    a.lessons = {}; await a.sync.run(); t("файл пропал — уроки вернулись из базы", a.lessons.l1.answers[0] === "0");
    a.memory = {}; const w = JSON.stringify(c.rows); await a.sync.run(); t("память обмена стёрта — ничего не задвоилось", JSON.stringify(c.rows) === w);
    b.set("l1", { deleted: at(9) }, 9); await b.sync.run(); await a.sync.run(); t("удаление дошло, строка в базе цела", a.lessons.l1.deleted && Object.keys(c.rows).length === 1); }

  { const c = testCloud(), a = device(c); for (let i = 0; i < 2300; i++) c.rows["u1/z" + i] = { id: "z" + i, rev: 1, data: M.norm(make({ id: "z" + i, n: 1 })) };
    await a.sync.run(); t("2300 уроков — все", Object.keys(a.lessons).length === 2300); }

  { const c = testCloud(), a = device(c, null); a.set("l1", make(), 0); await a.sync.run(); t("не вошла — просит вход, ничего не ушло", a.shown.s === "login" && a.shown.left === 1 && !Object.keys(c.rows).length);
    await a.link.client.auth.signInWithPassword({ email: "yulya@example.com", password: "test" }); await a.sync.run(); t("вошла — передано", a.shown.s === "ok" && c.rows["u1/l1"]);   // выдуманный вход в ненастоящую базу; проверка: можно
    a.link.user = { id: "u2", email: "friend@example.com" }; a.answer("l1", { 0: "0" }, 5); await a.sync.run(); t("чужой вход — уроки ему не уходят", a.shown.s === "other" && Object.keys(c.rows).length === 1 && c.rows["u1/l1"].data.answers[0] === "");
    const b = device(c, { id: "u2", email: "friend@example.com" }); await b.sync.run(); t("чужому ничего не видно", !Object.keys(b.lessons).length); }

  { const c = testCloud(), a = device(c); a.set("l1", make(), 0); a.link.client.from = () => { const r = { select: () => r, order: () => r, range: async () => ({ data: null, error: { code: "42P01", message: "нет таблицы" }, status: 404 }) }; return r; };
    await a.sync.run(); t("база отказала — ошибка видна", a.shown.s === "err" && a.shown.text === "нет таблицы" && a.shown.left === 1); }
  console.error = quiet;
  console.log(bad ? `НЕ ПРОШЛО: ${bad} из ${n}` : `Всё в порядке: ${n} проверок`); process.exit(bad ? 1 : 0);
})();
