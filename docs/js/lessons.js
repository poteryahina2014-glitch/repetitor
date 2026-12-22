// Урок из ChatGPT: разбор текста, оценка, статусы тем, повторение. Без страницы: проверяется в test_logic.js.
(function (root) {
  const Answers = typeof module !== "undefined" ? require("./answers.js") : root.Answers;
  const WEEK = 7;
  const KINDS = { main: "Урок", review: "Повторение", self: "Самопроверка", fix: "Разбор ошибок" };
  const STATUS = ["не начата", "конспект есть", "задание сделано", "есть ошибки на разбор", "усвоена"];
  // main и самопроверка — 8 из 10; повторение и разбор — 3 из 4
  const share = kind => kind === "review" || kind === "fix" ? 0.75 : 0.8;
  const needed = l => Math.ceil(l.tasks.length * share(l.kind) - 1e-9);
  const score = l => l.ok ? l.ok.filter(Boolean).length : 0;

  const pad = n => String(n).padStart(2, "0");
  const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const day = s => s.slice(0, 10);
  function addDays(d, n) { const [y, m, dd] = day(d).split("-").map(Number); return day(stamp(new Date(y, m - 1, dd + n, 12))); }
  const ru = d => day(d).split("-").reverse().join(".");

  // ChatGPT иногда пишет формулы в LaTeX — в обычную запись
  function plainMath(s) {
    if (!/\\|\$/.test(s)) return s;
    for (let i = 0; i < 4; i++) s = s.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (m, a, b) => (/^[\w.,]+$/.test(a) ? a : `(${a})`) + "/" + (/^[\w.,]+$/.test(b) ? b : `(${b})`))
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, (m, a) => "√" + (/^\w+$/.test(a) ? a : `(${a})`));
    const T = { cdot: "·", times: "·", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠", infty: "∞", pi: "π", pm: "±", to: "→", Rightarrow: "⇒", Leftrightarrow: "⇔", cup: "∪", in: "∈", quad: " ", left: "", right: "" };
    return s.replace(/\\([a-zA-Z]+)/g, (m, w) => w in T ? T[w] : ["sin", "cos", "ln", "lg", "log", "tan", "text"].includes(w) ? (w === "text" ? "" : w) : m)
      .replace(/\\[()[\]]/g, "").replace(/\\[,;! ]/g, " ").replace(/\$\$?([^$\n]+)\$\$?/g, "$1");
  }

  function parse(text, topics) {
    const out = { errors: [], warnings: [], notes: "", tasks: [] };
    text = String(text).replace(/\r/g, "").replace(/\u200b|\ufeff/g, "");
    const mark = w => new RegExp(`^[ \\t>*#]*={2,}\\s*${w}\\s*={2,}[ \\t*]*$`, "im");
    const cut = (s, w) => { const m = mark(w).exec(s); return m ? [s.slice(0, m.index), s.slice(m.index + m[0].length)] : null; };
    const start = cut(text, "УРОК");
    if (!start) { out.errors.push("Нет строки «=== УРОК ===» — скопируй итог урока целиком"); return out; }
    let body = start[1];
    const end = cut(body, "КОНЕЦ");
    if (end) { body = end[0]; if (mark("УРОК").test(end[1])) out.warnings.push("В тексте два урока — добавится первый"); }
    else out.warnings.push("Нет строки «=== КОНЕЦ ===» — возможно, урок скопирован не до конца");
    const t = cut(body, "ЗАДАНИЕ");
    if (!t) out.errors.push("Нет строки «=== ЗАДАНИЕ ===»");
    const n = cut(t ? t[0] : body, "КОНСПЕКТ");
    const head = n ? n[0] : t ? t[0] : body;
    const fence = s => s.replace(/^\s*```\w*\s*$/gm, "").trim();
    out.notes = plainMath(fence(n ? n[1] : ""));

    const field = name => (new RegExp(`^[ \\t*]*${name}[ \\t*]*:[ \\t*]*(.*?)[ \\t*]*$`, "im").exec(head) || [])[1] || "";
    const part = field("Часть"), topic = field("Тема"), low = part.toLowerCase();
    out.subject = field("Предмет") || "Математика";
    out.kind = /повтор/.test(low) ? "review" : /самопров/.test(low) ? "self" : /разбор/.test(low) ? "fix" : "main";
    out.part = out.kind === "main" ? (/\d+/.exec(part) || ["1"])[0] : "";
    const code = (/(\d{1,2})\s*[.,]\s*(\d{1,2})/.exec(topic) || []);
    out.topic = code[1] ? `${code[1]}.${code[2]}` : "";
    const grades = new Set(Object.keys(topics).map(c => c.split(".")[0]));
    if (out.kind === "self") {
      out.topic = (/\d+/.exec(topic) || /\d+/.exec(part) || [""])[0];
      if (!grades.has(out.topic)) out.errors.push("В строке «Тема» нет номера класса");
    } else if (!topics[out.topic]) out.errors.push(out.topic ? `Темы ${out.topic} нет на карте` : "В строке «Тема» нет номера темы, например 7.1");

    let last = null;
    for (const raw of plainMath(fence(t ? t[1] : "")).split("\n")) {
      const line = raw.trim();
      if (!line) continue;
      const num = /^(?:\*\*)?(\d{1,2})[.)](?:\*\*)?\s+(.*)$/.exec(line);
      if (num || !last || last.done) {
        if (!num && !line.includes("||")) continue; // пояснение между задачами
        last = { q: num ? num[2] : line, done: false };
        out.tasks.push(last);
      } else last.q += " " + line; // условие в две строки
      last.done = last.q.includes("||");
    }
    out.tasks = out.tasks.map((x, i) => {
      const at = x.q.lastIndexOf("||");
      const q = (at < 0 ? x.q : x.q.slice(0, at)).trim(), a = at < 0 ? "" : x.q.slice(at + 2).replace(/^[`*\s]+|[`*\s]+$/g, "");
      if (!a || !q) out.errors.push(`Задача ${i + 1}: нет ${q ? "ответа после «||»" : "условия"}`);
      return { q, a };
    });
    if (t && !out.tasks.length) out.errors.push("В задании нет задач");
    const want = { main: 10, self: 10, review: 4 }[out.kind];
    if (out.tasks.length && want && out.tasks.length !== want) out.warnings.push(`Задач ${out.tasks.length}, а должно быть ${want}`);
    if (out.kind === "main" && !out.notes) out.warnings.push("Конспект пустой");
    return out;
  }

  // Урок обратно в текст — для правки
  function toText(l, topics) {
    const part = l.kind === "main" ? l.part : { review: "повторение", self: "самопроверка", fix: "разбор" }[l.kind];
    const name = l.kind === "self" ? `${l.topic} класс` : `${l.topic} ${topics[l.topic] || ""}`.trim();
    return `=== УРОК ===\nПредмет: ${l.subject}\nТема: ${name}\nЧасть: ${part}\n=== КОНСПЕКТ ===\n${l.notes}\n=== ЗАДАНИЕ ===\n`
      + l.tasks.map((t, i) => `${i + 1}. ${t.q} || ${t.a}`).join("\n") + "\n=== КОНЕЦ ===";
  }

  // «Проверить»: какие ответы верны. Зачтённое один раз — зачтено
  function grade(l, now = stamp()) {
    const ok = l.tasks.map((t, i) => Answers.check(t.a, (l.answers || [])[i] || ""));
    const r = { ok, checkedAt: now, passedAt: l.passedAt || null, failedAt: l.failedAt || null };
    if (score({ ok }) >= needed(l)) r.passedAt = r.passedAt || now;
    else r.failedAt = r.failedAt || now;
    return r;
  }
  // Повторение — с первого раза: после проверки ответы не меняются
  const locked = l => l.kind === "review" && !!l.checkedAt;
  const filled = l => l.tasks.every((t, i) => ((l.answers || [])[i] || "").trim());

  // Какая задача нового текста — какая старая (-1 — новая или переписанная: прежний ответ к ней не относится)
  const taskMap = (old, now) => now.map((t, i) => (old[i] && old[i].q === t.q ? i : old.findIndex(o => o.q === t.q)));
  // Поправлен текст урока: ответы остаются у тех же задач, проверенное — пересчитывается
  function edited(old, p) {
    const answers = taskMap(old.tasks, p.tasks).map(j => (j < 0 ? "" : (old.answers || [])[j] || ""));
    const l = { topic: p.topic, kind: p.kind, part: p.part, notes: p.notes, tasks: p.tasks, answers };
    if (!old.checkedAt) return l;
    const g = grade({ ...l, passedAt: null, failedAt: null }, old.checkedAt);
    if (g.passedAt && old.passedAt) g.passedAt = old.passedAt;
    return { ...l, ...g };
  }

  const alive = lessons => Object.values(lessons).filter(l => !l.deleted);
  const ORDER = { main: 0, fix: 1, review: 2, self: 3 };
  const ofTopic = (lessons, topic) => alive(lessons).filter(l => l.topic === topic)
    .sort((a, b) => (a.kind === "main" && b.kind === "main" ? a.part - b.part : (a.kind === "main" ? 0 : 1) - (b.kind === "main" ? 0 : 1)) || (a.added < b.added ? -1 : a.added > b.added ? 1 : ORDER[a.kind] - ORDER[b.kind]));

  // Статус темы: { s: 0…4, due: день повторения | null }
  function topicState(lessons, topic) {
    const list = ofTopic(lessons, topic);
    if (!list.length) return { s: 0, due: null };
    const mains = list.filter(l => l.kind === "main");
    const ev = [];
    for (const l of list) {
      if (!l.checkedAt) continue;
      if (l.passedAt) ev.push([l.passedAt, l.kind, true]);
      if (l.failedAt && (l.kind !== "main" || !l.passedAt)) ev.push([l.failedAt, l.kind, false]);
    }
    ev.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    let base = null, err = false, mastered = false;
    for (const [at, kind, pass] of ev) {
      if (kind === "main") { mastered = false; if (pass) base = at; else err = true; }
      else if (kind === "fix") { if (pass && err) { err = false; base = at; } }
      else if (kind === "review") {
        if (!pass) { err = true; mastered = false; base = at; }
        else { if (base && day(at) >= addDays(base, WEEK)) mastered = true; err = false; }
      }
    }
    // часть с ошибками, исправленная потом в самом задании, долга не оставляет; незачтённая без разбора — оставляет
    const fixes = list.filter(l => l.kind === "fix" && l.passedAt).map(l => l.passedAt);
    const debt = mains.some(l => l.checkedAt && !l.passedAt && !fixes.some(f => f >= l.failedAt));
    if (debt) err = true;
    const open = !mains.length || mains.some(l => !l.checkedAt);
    const s = err ? 3 : open ? 1 : mastered ? 4 : 2;
    return { s, due: s === 2 && base ? addDays(base, WEEK) : null };
  }

  function reviews(lessons, codes, today) {
    const all = codes.map(c => ({ topic: c, due: topicState(lessons, c).due })).filter(x => x.due).sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0);
    return { now: all.filter(x => x.due <= today), later: all.filter(x => x.due > today) };
  }
  const selfDone = (lessons, g) => alive(lessons).some(l => l.kind === "self" && l.topic === g && l.passedAt);

  function errorsText(l, topics) {
    const bad = l.tasks.map((t, i) => ({ ...t, i, my: (l.answers || [])[i] || "" })).filter(x => l.ok && !l.ok[x.i]);
    const name = l.kind === "self" ? `${l.topic} класс` : `${l.topic} ${topics[l.topic] || ""}`;
    return `Разбор ошибок: ${name}\n\n` + bad.map(x => `${x.i + 1}. ${x.q}\nМой ответ: ${x.my.trim() || "—"}\nОтвет в уроке: ${x.a}`).join("\n\n");
  }

  const api = { parse, toText, grade, edited, taskMap, topicState, reviews, selfDone, errorsText, ofTopic, alive, needed, score, locked, filled, stamp, day, addDays, ru, plainMath, KINDS, STATUS };
  if (typeof module !== "undefined") module.exports = api; else root.Lessons = api;
})(this);
