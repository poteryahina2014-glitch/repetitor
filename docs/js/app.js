// Страничка: список тем, урок, окна, сохранение.
const $ = s => document.querySelector(s), L = Lessons, { esc, inline } = View;
const M = MODULES[0], TOPICS = Object.fromEntries(M.grades.flatMap(g => g[1])), CODES = Object.keys(TOPICS);
const pref = (() => { try { return JSON.parse(localStorage.repetitor || "{}"); } catch (e) { return {}; } })(); // испорчены настройки вида — с чистых
const keep = () => { try { localStorage.repetitor = JSON.stringify(pref); } catch (e) { /* хранилище закрыто — вид просто не запомнится */ } };
// плавность — motion.js; не загрузилась — всё работает без неё
const no = () => { }, MO = window.MO || { before: no, after: no, marks: no, list: no, opened: no, closed: no, toastIn: no, toastOut: el => { el.hidden = true; } };
let lessons = {}, cur = pref.cur && (TOPICS[pref.cur] || M.grades.some(g => g[0] === pref.cur)) ? pref.cur : CODES[0], curLesson = null, ready = false;
pref.shut = pref.shut || {};

// ---------- сохранение: по полям, одна отправка за раз, повтор при сбое ----------
let pending = {}, sending = false, timer = 0, failedAt = 0;
function change(id, fields, soon) { put(id, { ...fields, ...Merge.stamp(lessons[id], fields) }, soon); }
function put(id, fields, soon) {
  lessons[id] = { ...lessons[id], ...fields };
  pending[id] = { ...pending[id], ...fields };
  clearTimeout(timer);
  timer = setTimeout(flush, soon ? 0 : 400);
}
async function flush() {
  if (sending || !Object.keys(pending).length) return;
  sending = true;
  const batch = pending; pending = {};
  try {
    const j = await Store.save(batch);
    failedAt = 0; problems(j.problems);
  } catch (e) {
    for (const id in batch) pending[id] = { ...batch[id], ...pending[id] };
    failedAt = Date.now();
    banner("Не сохранено: " + Store.why(e, true));
  }
  sending = false;
  if (Object.keys(pending).length) { clearTimeout(timer); timer = setTimeout(flush, failedAt ? 4000 : 0); }
  else Cloud.soon();
}
function banner(t) { $("#banner").textContent = t || ""; $("#banner").hidden = !t; }
const problems = list => banner((list || []).join(" · "));
async function load() {
  if (sending || Object.keys(pending).length) return;
  try {
    const j = await Store.load();
    if (sending || Object.keys(pending).length) return; // пока ждали ответ, набрали новое — оно важнее
    const first = !ready, same = JSON.stringify(j.lessons) === JSON.stringify(lessons);
    lessons = j.lessons; ready = true; problems(j.problems);
    if (first || !same) draw();
  } catch (e) {
    const w = Store.why(e); banner(w[0].toUpperCase() + w.slice(1));
    if (!ready) setTimeout(load, 3000);
  }
}
// Слитое с другим устройством: сохранить здесь; поле, в котором сейчас печатают, не трогать
function accept(got) {
  const l = lessons[curLesson], text = l && JSON.stringify([l.notes, l.tasks, l.deleted, l.checkedAt]);
  for (const id in got) put(id, got[id], true);
  const now = lessons[curLesson], el = document.activeElement;
  if (now && now.id in got && el && el.dataset.i !== undefined && text === JSON.stringify([now.notes, now.tasks, now.deleted, now.checkedAt])) {
    document.querySelectorAll("#page input").forEach((x, i) => { if (x !== el) x.value = now.answers[i] || ""; });
    drawMarks(); drawList();
  } else { const y = $("#page").scrollTop; draw(); $("#page").scrollTop = y; }
}
addEventListener("focus", () => load().then(() => Cloud.soon(0)));
const last = () => { if (Object.keys(pending).length) Store.last(pending); };
addEventListener("pagehide", last);
document.addEventListener("visibilitychange", () => { if (!document.hidden) load().then(() => Cloud.soon(0)); else if (!Store.pc) flush().then(() => Cloud.soon(0)); });
addEventListener("beforeunload", e => { if (failedAt && Object.keys(pending).length) e.preventDefault(); });
if (Store.pc) setInterval(() => fetch("/api/ping").catch(() => { /* сервер остановлен — скажет первое же сохранение */ }), 60000);
addEventListener("error", e => Store.report(`${e.message} ${e.filename || ""}:${e.lineno || ""}`));
addEventListener("unhandledrejection", e => Store.report("обещание: " + (e.reason && e.reason.stack || e.reason)));

// ---------- вид ----------
const today = () => L.day(L.stamp());
const isGrade = c => !c.includes(".");
function selfState(g) {
  const l = L.ofTopic(lessons, g);
  if (!l.length) return 0;
  return L.selfDone(lessons, g) ? 4 : l.some(x => x.checkedAt) ? 3 : 1;
}
const dot = s => `<i class="d s${s}" title="${L.STATUS[s]}"></i>`;
function drawList() {
  const top = $("#list").scrollTop;
  $("#list").innerHTML = `<div class="legend">${L.STATUS.map((n, i) => `<span><i class="d s${i}"></i>${n}</span>`).join("")}</div>` + M.grades.map(([g, list]) => {
    const used = L.alive(lessons).some(l => l.topic === g || l.topic.startsWith(g + "."));
    const shut = pref.shut[g] ?? !(used || +g < 9 || cur.split(".")[0] === g);
    const self = used ? ` · самопроверка ${L.selfDone(lessons, g) ? "" : "не "}пройдена` : "";
    return `<button class="g7${shut ? " shut" : ""}" data-g="${g}" aria-expanded="${!shut}">${g} класс${self}</button>` + (shut ? "" :
      list.map(([c, n]) => `<button class="t${c === cur ? " cur" : ""}" data-t="${c}">${dot(L.topicState(lessons, c).s)}<span>${c} ${esc(n)}</span></button>`).join("")
      + `<button class="t${g === cur ? " cur" : ""}" data-t="${g}">${dot(selfState(g))}<span>Самопроверка</span></button>`);
  }).join("");
  $("#list").scrollTop = top;
  const n = L.reviews(lessons, CODES, today()).now.length;
  $("#due").textContent = "Повторение" + (n ? ` (${n})` : "");
}
const label = l => l.kind === "main" ? `Часть ${l.part}` : `${L.KINDS[l.kind]} ${L.ru(l.added).slice(0, 5)}`;
const lessonDot = l => dot(!l.checkedAt ? 1 : l.passedAt ? (l.kind === "main" ? 2 : 4) : 3).replace(/ title="[^"]*"/, "");
// Две «Часть 1» в одной теме: вторая — «Часть 1 (2)»
const again = (list, x) => { const n = list.filter(y => label(y) === label(x)).indexOf(x); return n ? ` (${n + 1})` : ""; };
function drawPage() {
  const list = L.ofTopic(lessons, cur), l = list.find(x => x.id === curLesson) || list.find(x => !x.checkedAt) || list[list.length - 1];
  curLesson = l ? l.id : null;
  const title = isGrade(cur) ? `${cur} класс · самопроверка` : `${cur} ${TOPICS[cur]}`;
  let h = `<div class="top"><h2>${esc(title)}</h2>${l ? `<button class="ico" id="edit" title="Править урок">✎</button><button class="ico" id="del" title="Удалить урок">🗑</button>` : ""}</div>`;
  if (!l) {
    const say = isGrade(cur) ? `Самопроверка: ${cur} класс` : `Урок: ${cur}, часть 1`;
    $("#page").innerHTML = h + `<div class="empty"><span class="sub">Не начата</span><button class="btn g" data-copy="${esc(say)}">Скопировать для ChatGPT: «${esc(say)}»</button></div>`;
    return;
  }
  const st = isGrade(cur) ? null : L.topicState(lessons, cur);
  h += `<div class="sub">${[label(l), L.ru(l.added), st && st.due ? "повторение " + L.ru(st.due) : st && st.s === 4 ? "усвоена" : ""].filter(Boolean).join(" · ")}</div>`;
  if (list.length > 1) h += `<div class="parts">${list.map(x => `<button data-l="${x.id}" class="${x === l ? "cur" : ""}">${lessonDot(x)}${label(x)}${again(list, x)}</button>`).join("")}</div>`;
  const n = l.tasks.length, ro = L.locked(l) ? " readonly" : "";
  const word = n % 10 === 1 && n % 100 !== 11 ? "задача" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? "задачи" : "задач";
  h += `<div class="cols${l.notes ? "" : " one"}">${l.notes ? `<div class="card notes"><h3>Конспект</h3>${View.notes(l.notes)}</div>` : ""}
<div class="card"><h3>Задание · ${n} ${word}</h3>${l.tasks.map((t, i) => `<div class="task"><span>${i + 1}</span><span>${inline(t.q)}</span><input data-i="${i}" aria-label="Ответ ${i + 1}" autocomplete="off" spellcheck="false" value="${esc((l.answers || [])[i] || "")}"${ro}><span class="m" role="img"></span></div>`).join("")}
<div class="res"><button class="btn" id="check">Проверить</button><b id="score"></b><span class="sub" id="verdict"></span><span class="brk"></span><button class="btn g" id="errs">Скопировать ошибки для разбора</button></div></div></div>`;
  $("#page").innerHTML = h;
  drawMarks();
}
// Оценка обновляется, не перерисовывая поля: набранное и курсор остаются
function drawMarks() {
  const l = lessons[curLesson]; if (!l) return;
  document.querySelectorAll("#page .task").forEach((row, i) => {
    const m = row.querySelector(".m"), typed = ((l.answers || [])[i] || "").trim(), ok = l.ok && l.ok[i], stale = l.ok && (l.checked || [])[i] !== ((l.answers || [])[i] || "");
    const near = l.ok && !ok && typed && Answers.near(l.tasks[i].a, typed);
    m.textContent = !l.ok || stale || (!typed && !ok) ? "" : ok ? "✓" : near ? "≈" : "✗";
    m.className = "m " + (ok ? "ok" : near ? "near" : "bad");
    m.title = !m.textContent ? "" : ok ? "Верно" : near ? "Значение верное, но запись не доведена до конца" : "Неверно"; m.setAttribute("aria-label", m.title);
  });
  const need = L.needed(l), s = L.score(l), n = l.tasks.length;
  $("#score").textContent = l.ok ? `${s} из ${n}` : `0 из ${n}`;
  $("#score").classList.toggle("hid", !l.ok);
  const good = { main: "задание сделано", review: "повторение пройдено", self: "самопроверка пройдена", fix: "ошибки разобраны" }[l.kind];
  const early = l.kind === "review" && L.topicState(lessons, l.topic).s === 2;
  $("#verdict").textContent = !l.ok ? "" : s >= need ? `нужно ${need} — ${good}${early ? ", но раньше срока" : ""}` : l.passedAt ? `зачтено ${L.ru(l.passedAt)}` : `нужно ${need} — есть ошибки на разбор`;
  $("#verdict").className = !l.ok ? "sub" : s >= need || l.passedAt ? "ok" : "bad";
  $("#errs").classList.toggle("hid", !l.ok || s === n);
  $("#check").disabled = L.locked(l) || !(l.kind === "review" ? L.filled(l) : (l.answers || []).some(a => (a || "").trim()));
  $("#check").title = l.kind === "review" && !l.ok ? "Повторение проверяется один раз, когда заполнены все ответы" : "";
}
// Рисовать через smooth: старые места запомнили, нарисовали, новое приехало (вложенные рисования — одним движением)
let drawing = 0;
function smooth(f) {
  const w = drawing ? null : MO.before(); drawing++;
  try { f(); } finally { drawing--; }
  if (!drawing) MO.after(w, { topic: cur, n: ORDER.indexOf(cur), lesson: curLesson });
}
const ORDER = M.grades.flatMap(([g, list]) => [...list.map(x => x[0]), g]);
function draw() { smooth(() => { drawList(); drawPage(); }); }

// ---------- окна ----------
// show(), а не showModal: тот изредка оставлял страницу видимой, но без нажатий. Затемнение, Esc («назад» на телефоне) и фокус — свои
const behind = ["header", "main"].map(s => $(s));
let watch = null, focused = null;
function win(d) {
  if (d.open) return;
  focused = document.activeElement; d.show(); $("#dim").hidden = false; behind.forEach(x => { x.inert = true; });
  if (window.CloseWatcher) {
    const w = watch = new CloseWatcher();
    w.oncancel = e => { if (e.cancelable && !mayClose(d)) e.preventDefault(); };
    w.onclose = () => { if (watch === w) watch = null; d.close(); };
  }
  MO.opened(d, $("#dim"));
}
const mayClose = d => d.dispatchEvent(new Event("cancel", { cancelable: true }));
document.querySelectorAll("dialog").forEach(d => {
  d.close = () => {
    if (!d.open) return;
    MO.closed(d, $("#dim")); HTMLDialogElement.prototype.close.call(d);
    $("#dim").hidden = true; behind.forEach(x => { x.inert = false; });
    const w = watch; watch = null; if (w) w.destroy();
    if (focused && focused.isConnected) focused.focus({ preventScroll: true });
  };
});
if (!window.CloseWatcher) document.addEventListener("keydown", e => { const d = e.key === "Escape" && !e.repeat && document.querySelector("dialog[open]"); if (d && mayClose(d)) d.close(); });

function open(topic, lesson) { cur = topic; curLesson = lesson || null; pref.cur = cur; pref.shut[cur.split(".")[0]] = false; keep(); document.body.classList.remove("list"); draw(); $("#page").scrollTop = 0; }

function doCheck() {
  if (!lessons[curLesson] || $("#check").disabled) return;
  smooth(checkNow); MO.marks();
}
function checkNow() {
  const l = lessons[curLesson];
  change(l.id, { ...L.grade(l), checked: l.tasks.map((t, i) => (l.answers || [])[i] || ""), answers: l.answers }, true);
  const y = $("#page").scrollTop;
  if (l.kind === "review") drawPage(); else { drawMarks(); }
  const sub = document.querySelector("#page > .sub"), st = isGrade(cur) ? null : L.topicState(lessons, cur);
  if (st) sub.textContent = [label(l), L.ru(l.added), st.due ? "повторение " + L.ru(st.due) : st.s === 4 ? "усвоена" : ""].filter(Boolean).join(" · ");
  $("#page").scrollTop = y; drawList();
  document.querySelectorAll(".parts button").forEach(b => { b.querySelector("i").outerHTML = lessonDot(lessons[b.dataset.l]); });
}

// ---------- мелочи ----------
let toastTimer = 0;
function toast(t, act, fn) {
  const [s, b] = $("#toast").children;
  s.textContent = t; b.hidden = !act; b.textContent = act || ""; b.onclick = () => { MO.toastOut($("#toast")); fn(); };
  const isNew = $("#toast").hidden; $("#toast").hidden = false; MO.toastIn($("#toast"), isNew); clearTimeout(toastTimer); toastTimer = setTimeout(() => { MO.toastOut($("#toast")); }, act ? 8000 : 2500);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { // браузер не дал буфер — старым способом
    const a = document.createElement("textarea"); a.value = t; (document.querySelector("dialog[open]") || document.body).append(a); a.select();
    const ok = document.execCommand("copy"); a.remove();
    if (!ok) return toast("Не скопировалось");
  }
  toast("Скопировано");
}

// ---------- добавить и править ----------
let editing = null, parsed = null;
function openAdd(id) {
  editing = id || null;
  $("#addTitle").textContent = id ? "Править урок" : "Добавить урок";
  $("#text").value = id ? L.toText(lessons[id], TOPICS) : pref.draft || "";
  preview(); win($("#addDlg")); $("#text").focus(); if (id) $("#text").setSelectionRange(0, 0);
}
function preview() {
  const t = $("#text").value;
  parsed = t.trim() ? L.parse(t, TOPICS) : null;
  if (parsed && !parsed.errors.length && parsed.subject.toLowerCase() !== M.subject.toLowerCase()) parsed.errors.push(`Предмета «${parsed.subject}» в программе пока нет`);
  let h = "";
  if (parsed) {
    const p = parsed, twin = !editing && p.topic && L.ofTopic(lessons, p.topic).find(l => l.kind === p.kind && l.part === p.part && (p.kind === "main" || same(l, p)));
    if (twin && same(twin, p)) p.errors.push("Этот урок уже добавлен");
    else if (twin) p.warnings.push(`Часть ${p.part} этой темы уже есть — добавится ещё одна`);
    const name = p.kind === "self" ? `${p.topic} класс` : `${p.topic} ${TOPICS[p.topic] || ""}`;
    if (p.topic && (TOPICS[p.topic] || p.kind === "self")) h += `<b>${esc(name)}</b> · ${p.kind === "main" ? "часть " + p.part : L.KINDS[p.kind].toLowerCase()}<br><span class="sub">задач: ${p.tasks.length}${p.notes ? " · конспект есть" : ""}</span>`;
    h += p.errors.slice(0, 6).map(e => `<div class="bad">✗ ${esc(e)}</div>`).join("") + p.warnings.map(e => `<div style="color:#e0b341">⚠ ${esc(e)}</div>`).join("");
  }
  $("#seen").innerHTML = h;
  $("#addYes").disabled = !parsed || parsed.errors.length > 0 || !ready;
}
const same = (l, p) => l.notes === p.notes && JSON.stringify(l.tasks) === JSON.stringify(p.tasks);
function saveAdd() {
  if ($("#addYes").disabled) return;
  const p = parsed;
  $("#addYes").disabled = true; // второй щелчок не добавит второй урок
  let id = editing;
  if (id) {
    const n = L.edited(lessons[id], p);
    change(id, { ...n, checked: lessons[id].checkedAt ? n.answers : [] }, true);
  } else {
    id = Merge.idOf(p); // тот же урок, добавленный и на телефоне, сольётся в один
    if (lessons[id]) id += "-" + Date.now().toString(36);
    change(id, { id, subject: M.subject, topic: p.topic, kind: p.kind, part: p.part, notes: p.notes, tasks: p.tasks, answers: p.tasks.map(() => ""), added: L.stamp() }, true);
    pref.draft = "";
  }
  $("#addDlg").close(); open(p.topic, id);
}
let removedAt = 0;
function remove() {
  if (Date.now() - removedAt < 1000) return; // второй щелчок попал бы на соседний урок
  removedAt = Date.now();
  const id = curLesson;
  change(id, { deleted: L.stamp() }, true); curLesson = null; draw();
  toast("Урок удалён", "Отменить", () => { change(id, { deleted: null }, true); open(lessons[id].topic, id); });
}

// ---------- повторение и справка ----------
function openDue() {
  const r = L.reviews(lessons, CODES, today());
  const row = (x, on) => {
    const has = L.ofTopic(lessons, x.topic).find(l => l.kind === "review" && !l.checkedAt);
    return `<div class="row"><span>${x.topic} ${esc(TOPICS[x.topic])}</span><span class="sub">${L.ru(x.due)}</span>${has ? `<button class="btn" data-open="${x.topic}" data-id="${has.id}">Открыть</button>` : `<button class="btn${on ? "" : " g"}" data-copy="Повторение: ${x.topic}">Скопировать для ChatGPT</button>`}</div>`;
  };
  $("#dueList").innerHTML = (r.now.length ? "<b>Пора</b>" + r.now.map(x => row(x, 1)).join("") : "") + (r.later.length ? `<div style="height:14px"></div><b>Позже</b>` + r.later.map(x => row(x, 0)).join("") : "") || `<span class="sub">Повторять пока нечего</span>`;
  win($("#dueDlg"));
}
const HELP = [
  ["Урок", "В проекте «Математика» в ChatGPT начни новый чат: «Урок: 7.1, часть 1». В конце он выдаёт итог одним блоком — скопируй его целиком и вставь через «Добавить урок». Под полем видно, что распознано; ошибка — сохранить нельзя, пока текст не поправлен. Закрыла окно, не сохранив, — текст останется там до следующего раза."],
  ["Как писать ответы", `<table><tr><td>дробь</td><td>3/4 или 0,75; смешанная — 1 1/2</td></tr><tr><td>несколько корней</td><td>−2; 3 — порядок любой; можно ±3</td></tr><tr><td>степень</td><td>x^2</td></tr><tr><td>корень</td><td>корень 3 или sqrt(3)</td></tr><tr><td>π</td><td>пи</td></tr><tr><td>пара</td><td>(2; −1) или x=2, y=−1</td></tr><tr><td>промежуток</td><td>x&lt;=3 или (−беск; 3]</td></tr><tr><td>особые</td><td>нет корней, любое число</td></tr></table>Буквы x, y, a можно набирать и русскими. Выражение должно быть доведено до конца: 2x+3x вместо 5x не засчитается.`],
  ["Проверка", "Ответы сохраняются сами. Зелёная галочка — верно, красный крестик — нет, ≈ — значение верное, но запись не доведена до конца ((3x)^2 вместо 9x^2), пока не засчитано; ответ можно исправить и проверить ещё раз. Зачтено — когда верно 8 из 10. Повторение проверяется один раз и засчитывается от 3 из 4. «Скопировать ошибки для разбора» — вставь в ChatGPT, он объяснит и даст похожие задачи; итог с «Часть: разбор» добавь как обычный урок."],
  ["Ошибся ChatGPT", "Если неверный ответ записан в самом уроке — ✎, исправь то, что после «||», и сохрани: проверенное пересчитается, твои ответы останутся."],
  ["Цвета тем", "Серый — не начата. Жёлтый — конспект есть, задание не проверено. Синий — задание сделано, ждёт повторения. Красный — есть ошибки на разбор: в задании меньше 8 из 10 или на повторении меньше 3 из 4; снимается разбором или исправленным заданием. Зелёный — усвоена."],
  ["Повторение", "Через неделю после сделанного задания тема появляется в «Повторение» — число в скобках, сколько тем пора повторить. Скопируй фразу, вставь в новый чат ChatGPT, а его 4 задачи — сюда. Повторение раньше срока не засчитывается как «усвоена»."],
  ["Самопроверка класса", "Последняя строка в каждом классе: 10 задач по всем темам, пройдена — от 8 верных."],
  ["Удаление", "🗑 убирает урок, 8 секунд его можно вернуть кнопкой «Отменить». Позже — попроси Claude: урок остаётся в хранилище. Удаление действует и на втором устройстве."],
  ["Телефон и компьютер", "Прогресс общий. Всё сначала сохраняется на устройстве, на котором занимаешься, и работает без интернета; когда связь есть, само передаётся на второе. Кнопка ⇅ вверху: без точки — всё передано, жёлтая точка — ждёт связи, красная — нужен вход или ошибка; что именно — видно по щелчку. Занималась без связи на обоих — ответы соберутся вместе; один и тот же ответ исправлен и там и там — останется более поздний. Перед тем как взять второе устройство, загляни в ⇅ на первом: без точки — можно."],
  ["Версия", `<span id="ver"></span>`],
];
function openHelp() { $("#helpBody").innerHTML = HELP.map(([a, b]) => `<details><summary>${a}</summary>${b}</details>`).join(""); $("#ver").textContent = window.APP_VERSION || "?"; win($("#helpDlg")); }

// ---------- щелчки ----------
$("#add").onclick = () => openAdd();
$("#due").onclick = openDue;
$("#help").onclick = openHelp;
$("#menu").onclick = () => MO.list(document.body.classList.toggle("list"));
$("#text").oninput = () => { if (!editing) { pref.draft = $("#text").value; keep(); } preview(); };
$("#addYes").onclick = saveAdd;
$("#addNo").onclick = () => $("#addDlg").close();
$("#addDlg").onclose = keep;
$("#addDlg").addEventListener("cancel", e => { if (editing && $("#text").value !== L.toText(lessons[editing], TOPICS)) e.preventDefault(); }); // правку Esc не теряет
document.querySelectorAll("[data-close]").forEach(b => { b.onclick = () => b.closest("dialog").close(); });
$("#logBtn").onclick = async () => {
  const t = [await Store.log(), ERRLOG.list().length ? ERRLOG.report() : ""].filter(Boolean).join("\n\n");
  $("#helpBody").innerHTML = `<div id="logText">${esc(t || "Пусто")}</div>${t ? `<div class="foot"><button class="btn g" id="logCopy">Скопировать</button></div>` : ""}`;
  if (t) $("#logCopy").onclick = () => copy(t);
};
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.g) { pref.shut[b.dataset.g] = !b.classList.contains("shut"); keep(); smooth(drawList); }
  else if (b.dataset.t) open(b.dataset.t);
  else if (b.dataset.l) { curLesson = b.dataset.l; smooth(drawPage); }
  else if (b.dataset.copy) copy(b.dataset.copy);
  else if (b.dataset.open) { $("#dueDlg").close(); open(b.dataset.open, b.dataset.id); }
  else if (b.id === "check") doCheck();
  else if (b.id === "errs") copy(L.errorsText(lessons[curLesson], TOPICS));
  else if (b.id === "edit") openAdd(curLesson);
  else if (b.id === "del") remove();
});
$("#page").addEventListener("input", e => {
  if (e.target.dataset.i === undefined) return;
  const l = lessons[curLesson], a = l.tasks.map((t, i) => (l.answers || [])[i] || "");
  a[e.target.dataset.i] = e.target.value;
  change(l.id, { answers: a }); drawMarks();
});
$("#page").addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.target.dataset.i === undefined) return;
  const next = document.querySelector(`#page input[data-i="${+e.target.dataset.i + 1}"]`);
  if (next) next.focus(); else doCheck();
});
