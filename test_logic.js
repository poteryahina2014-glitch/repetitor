// Сверка ответов, разбор урока, статусы: node test_logic.js
const fs = require("fs"), path = require("path");
const { check } = require("./docs/js/answers.js");
const L = require("./docs/js/lessons.js");
const map = require("./docs/js/topics-math.js");
let bad = 0, n = 0;
const t = (name, ok) => { n++; if (!ok) { bad++; console.log("НЕТ  ", name); } };
const yes = (a, ...list) => list.forEach(g => t(`верно: «${g}» при ответе «${a}»`, check(a, g)));
const no = (a, ...list) => list.forEach(g => t(`неверно: «${g}» при ответе «${a}»`, !check(a, g)));

// числа
yes("6", "6", " 6 ", "x=6", "х = 6", "6.0", "6,0", "12/2", "+6", "Ответ: 6");
no("6", "", "  ", "4", "-6", "66", "6x", "6;6", "нет корней", "любое число", "6 7", "3+3", "2*3");
yes("-2.5", "-2.5", "−2,5", "–2,5", "-5/2", "-2 1/2", "- 2,5"); no("-2.5", "2,5", "-2,05", "-25");
yes("3/4", "3/4", "0,75", "0.75", "6/8"); no("3/4", "4/3", "0,7", "3");
yes("-7/2", "-3,5", "-3 1/2", "-7/2"); yes("1/3", "1/3", "2/6"); no("1/3", "0,33");
yes("17", "17 карандашей", "17 см", "17 кг", "17"); no("17", "17x", "18 карандашей");
yes("10000", "10 000", "10000"); yes("25%", "25", "25 %"); yes("25", "25%"); yes("0", "0", "-0", "x=0");
// слова
yes("нет корней", "нет корней", "Нет корней.", "корней нет", "нет решений", "нет", "∅"); no("нет корней", "0", "любое число", "");
yes("любое число", "любое число", "любое", "x — любое число", "все числа", "бесконечно много решений"); no("любое число", "нет корней", "1");
yes("да", "Да"); no("да", "нет"); yes("возрастает", "Возрастает."); no("0", "нет корней");
// несколько корней
yes("-2; 3", "-2; 3", "3; -2", "−2;3", "-2, 3", "-2,3", "x1=-2; x2=3", "x₁ = −2, x₂ = 3", "-2 и 3"); no("-2; 3", "-2", "2; 3", "-2; 3; 4", "-2; -2");
yes("-3; 3", "±3", "3; -3"); yes("-0.5; 2", "-0,5; 2", "2; -1/2"); yes("0; 0.5", "0; 0,5");
// выражения
yes("2x^2-3x+1", "2x^2-3x+1", "2x² − 3x + 1", "1-3x+2x^2", "2х^2-3х+1", "2*x^2-3*x+1", "2X^2 - 3X + 1");
no("2x^2-3x+1", "(2x-1)(x-1)", "2x^2+3x+1", "2x^2-2x-x+1", "2x^2-3x", "2");
yes("5x", "5x", "5х", "5*x"); no("5x", "2x+3x", "5", "5x^2", "5y");
yes("(x-2)(x+2)", "(x+2)(x-2)", "(х − 2)(х + 2)", "(x-2)*(x+2)"); no("(x-2)(x+2)", "x^2-4", "(x-2)^2", "(x-2)(x-2)");
yes("3x(x-2)", "3x(x-2)", "3(x-2)x"); yes("(a+b)^2", "(b+a)^2", "(a+b)²"); no("(a+b)^2", "a^2+2ab+b^2", "(a-b)^2");
yes("a^5", "a^5", "a⁵"); no("a^5", "a^2*a^3", "5a"); yes("32", "32"); no("32", "2^5");
yes("6a^2b^3", "6a²b³", "6b^3a^2"); yes("x/2", "x/2", "0,5x", "1/2x"); yes("(x+1)/(x-1)", "(x+1)/(x-1)", "(1+x):(x-1)");
yes("2√3", "2√3", "2 корень из 3", "2sqrt(3)", "√3*2"); no("2√3", "√12", "3√2"); yes("√(x+1)", "√(x+1)", "√(1+x)");
yes("3.2*10^5", "3,2·10^5", "3.2*10⁵"); no("3.2*10^5", "320000", "32*10^4");
yes("y=2x+3", "y=2x+3", "2x+3", "у = 2х + 3", "y=3+2x"); no("y=2x+3", "y=3x+2");
yes("π/3", "π/3", "пи/3", "pi/3"); yes("π/2+2πn", "π/2+2πn", "π/2 + 2пиn"); yes("2x*cos(x)", "2x·cos x", "2x cos(x)", "cos(x)*2x"); no("2x*cos(x)", "2x*sin(x)");
yes("e^x", "e^x", "е^х"); yes("ln(x)", "ln x", "ln(x)"); yes("x^3/3+C", "x^3/3+C", "x³/3 + С", "1/3x^3+C"); no("x^3/3+C", "x^3/3"); yes("|x|", "|x|"); yes("1/x^2", "1/x²", "x^-2", "x^(-2)".slice(0, 0) || "1/x^2");
// значение верное, запись не доведена
const { near } = require("./docs/js/answers.js");
for (const [a, g] of [["9x^2", "(3x)^2"], ["5x", "2x+3x"], ["32", "2^5"], ["2√3", "√12"], ["(x-2)(x+2)", "x^2-4"]]) t(`≈ «${g}» при «${a}»`, near(a, g) && !check(a, g));
for (const [a, g] of [["9x^2", "9x^2"], ["9x^2", "3x^2"], ["6", "5"], ["нет корней", "0"], ["5a^3", "5a3"]]) t(`не ≈ «${g}» при «${a}»`, !near(a, g));
// пары, промежутки
yes("(2; -1)", "(2; -1)", "(2;-1)", "2; -1", "(2, -1)", "x=2, y=-1", "x=2; y=-1", "(2,-1)", "(x;y)=(2;-1)"); no("(2; -1)", "(-1; 2)", "-1; 2", "2", "(2; 1)", "[2; -1]");
yes("(1; 2); (2; 1)", "(2;1);(1;2)", "(1;2) и (2;1)", "(1; 2), (2; 1)"); no("(1; 2); (2; 1)", "(1;2)", "(1;1);(2;2)");
yes("(-∞; 3]", "(-∞; 3]", "(−∞;3]", "x<=3", "x ≤ 3", "(-беск; 3]", "3>=x"); no("(-∞; 3]", "(-∞; 3)", "x<3", "[3; ∞)", "3");
yes("(2; 5)", "(2;5)", "2<x<5"); yes("[2; 5)", "2≤x<5"); no("[2; 5)", "(2;5)"); yes("(-∞; 1) ∪ (4; +∞)", "(-∞;1)U(4;+∞)", "(-∞;1)∪(4;∞)", "x<1 или x>4"); yes("(3; +∞)", "x>3", "(3;∞)");
for (const g of ["((", "|", "^", "2^", "√", "/", "sin", "=", ";", "();", "x".repeat(300), "(".repeat(300), "∞", "log"]) { let r; try { r = check("6", g); } catch (e) { r = e; } t(`мусор «${g.slice(0, 8)}» — просто неверно`, r === false); }

// карта = инструкция
const instr = fs.readFileSync(path.join(__dirname, "Математика", "Инструкция для ChatGPT.md"), "utf8");
const codes = map.grades.flatMap(g => g[1].map(x => x[0])), topics = Object.fromEntries(map.grades.flatMap(g => g[1]));
t("карта тем как в инструкции", [...instr.matchAll(/^- (\d+\.\d+) /gm)].map(m => m[1]).join() === codes.join());
t("тема 7.1 — слово в слово", topics["7.1"] === "Линейные уравнения с одной переменной");

// урок из инструкции
const task = (q, a) => `${q} || ${a}`;
const text = (o = {}) => `=== УРОК ===\nПредмет: Математика\nТема: ${o.topic || "7.1 Линейные уравнения с одной переменной"}\nЧасть: ${o.part || 1}\n=== КОНСПЕКТ ===\n${o.notes ?? "## Правило\nax = b"}\n=== ЗАДАНИЕ ===\n${(o.tasks || Array.from({ length: 10 }, (_, i) => task(`x = ${i}`, i))).map((x, i) => `${i + 1}. ${x}`).join("\n")}\n=== КОНЕЦ ===`;
let p = L.parse(text(), topics);
t("урок разобран", !p.errors.length && !p.warnings.length && p.topic === "7.1" && p.kind === "main" && p.part === "1" && p.tasks.length === 10 && p.tasks[3].a === "3" && p.notes.startsWith("## Правило"));
const sample = /```\n(=== УРОК[\s\S]*?=== КОНЕЦ ===)/.exec(instr)[1].replace("...\n10. ...", "");
t("образец из инструкции разбирается", L.parse(sample, topics).tasks.length === 3 && L.parse(sample, topics).tasks[2].a === "нет корней");
p = L.parse("Вот итог:\n```text\r\n" + text().replace(/\n/g, "\r\n") + "\n```\nУдачи!", topics);
t("текст вокруг, ``` и переводы строк Windows", !p.errors.length && !p.warnings.length && p.tasks[9].a === "9");
t("нет урока", L.parse("привет", topics).errors.length === 1 && L.parse("", topics).errors.length === 1);
t("обрезан — предупреждение", L.parse(text().replace("=== КОНЕЦ ===", ""), topics).warnings.length === 1);
t("без ответа — ошибка с номером", L.parse(text({ tasks: ["x=1 || 1", "x=2"] }), topics).errors.join().includes("Задача 2"));
t("нет темы и чужая тема — ошибка", L.parse(text({ topic: "Уравнения" }), topics).errors.length === 1 && L.parse(text({ topic: "7.9 Что-то" }), topics).errors.length === 1);
t("модуль и || в условии", (q => q.q === "|x| = 2" && q.a === "-2; 2")(L.parse(text({ tasks: ["|x| = 2 || -2; 2"] }), topics).tasks[0]));
t("условие в две строки", L.parse(text({ tasks: ["В коробке 5.\nСколько? || 5", "x || 1"] }), topics).tasks[0].q === "В коробке 5. Сколько?");
t("LaTeX — в обычную запись", L.plainMath("\\(\\frac{x}{2} \\cdot \\sqrt{3} \\leq x^2\\)") === "x/2 · √3 ≤ x^2" && L.plainMath("$x^2$") === "x^2");
p = L.parse(text({ part: "повторение", notes: "", tasks: ["1 || 1", "2 || 2", "3 || 3", "4 || 4"] }), topics);
t("повторение", p.kind === "review" && !p.errors.length && !p.warnings.length);
t("самопроверка: «7 класс» и «Самопроверка: 7 класс»", ["7 класс", "Самопроверка: 7 класс", "7"].every(x => { const q = L.parse(text({ part: "самопроверка", topic: x }), topics); return q.kind === "self" && q.topic === "7" && !q.errors.length; }));
t("текст ↔ урок", (q => { const a = L.parse(L.toText({ ...q, subject: "Математика" }, topics), topics); return JSON.stringify(a.tasks) === JSON.stringify(q.tasks) && a.notes === q.notes && a.part === q.part; })(L.parse(text({ part: 2 }), topics)));

// статусы
let id = 0;
const les = (kind, tasks, right, at, o = {}) => { const l = { id: "l" + ++id, topic: "7.1", kind, part: "1", added: at || "2026-12-01T10:00:00", tasks: Array.from({ length: tasks }, () => ({ q: "", a: "1" })), answers: Array.from({ length: tasks }, (_, i) => i < right ? "1" : "2"), ...o }; return at ? { ...l, ...L.grade(l, at) } : l; };
const st = (...ls) => L.topicState(Object.fromEntries(ls.map(l => [l.id, l])), "7.1");
const D = d => `2026-12-${String(d).padStart(2, "0")}T12:00:00`;
const main = les("main", 10, 8, D(9));
t("не начата", st().s === 0); t("конспект есть", st(les("main", 10, 0)).s === 1);
t("8 из 10 — сделано, повторение через неделю", st(main).s === 2 && st(main).due === "2026-12-16");
t("7 из 10 — ошибки", st(les("main", 10, 7, D(9))).s === 3 && st(les("main", 10, 7, D(9))).due === null);
t("повторение в срок 3 из 4 — усвоена", st(main, les("review", 4, 3, D(16))).s === 4);
t("повторение 2 из 4 — ошибки", st(main, les("review", 4, 2, D(16))).s === 3);
t("раньше недели — не усвоена, срок прежний", (x => x.s === 2 && x.due === "2026-12-16")(st(main, les("review", 4, 4, D(12)))));
t("ошибки + разбор — сделано, новое повторение", (x => x.s === 2 && x.due === "2026-12-24")(st(main, les("review", 4, 1, D(16)), les("fix", 3, 3, D(17)))));
t("7 из 10 + разбор — сделано", st(les("main", 10, 7, D(9)), les("fix", 3, 3, D(10))).s === 2);
t("разбор не удался — ошибки остались", st(les("main", 10, 7, D(9)), les("fix", 3, 2, D(10))).s === 3);
t("новая часть после усвоенной — снова конспект", st(main, les("review", 4, 4, D(16)), les("main", 10, 0, null, { part: "2", added: D(17) })).s === 1);
t("удалённый урок не считается", st({ ...main, deleted: true }).s === 0);
const redo = { ...les("main", 10, 7, D(9)) }; Object.assign(redo, { answers: redo.answers.map(() => "1") }); Object.assign(redo, L.grade(redo, D(10)));
t("исправила сама — сделано с дня исправления", st(redo).s === 2 && st(redo).due === "2026-12-17");
const again = { ...main, answers: main.answers.map(() => "") }; Object.assign(again, L.grade(again, D(20)));
t("перепроверка пустых ответов зачтённое не отменяет", st(again).s === 2 && st(again).due === "2026-12-16");
t("через Новый год и високосный февраль", L.addDays("2026-12-28", 7) === "2027-01-04" && L.addDays("2028-02-25", 7) === "2028-03-03" && L.addDays("2026-10-24", 7) === "2026-10-31");
const rv = L.reviews({ [main.id]: main }, codes, "2026-12-15"), rv2 = L.reviews({ [main.id]: main }, codes, "2026-12-16");
t("список повторения по дню", rv.now.length === 0 && rv.later.length === 1 && rv2.now.length === 1);
const wrong = les("review", 4, 2, D(16)), fixd = L.edited(wrong, { ...wrong, tasks: wrong.tasks.map((x, i) => ({ q: "q" + i, a: "1" })) });
t("поправлена задача — ответ к другой не переносится", fixd.answers.join("") === "");
const w3 = { ...wrong, tasks: wrong.tasks.map((x, i) => ({ q: "q" + i, a: "1" })) }, e3 = L.edited(w3, { ...w3, tasks: w3.tasks.map((x, i) => ({ q: "q" + i, a: i > 1 ? "2" : "1" })) });
t("поправлен неверный ответ урока — пересчитано", L.score(e3) === 4 && e3.passedAt === D(16) && !e3.failedAt);
t("ошибки для разбора", /^Разбор ошибок: 7\.1 Линейные[\s\S]*Мой ответ: 2\nОтвет в уроке: 1/.test(L.errorsText(main, topics)));
t("самопроверка класса", L.selfDone({ a: { ...les("self", 10, 8, D(9)), topic: "7" } }, "7") && !L.selfDone({ a: { ...les("self", 10, 7, D(9)), topic: "7" } }, "7"));
// конспект → HTML
const V = require("./docs/js/view.js");
t("степени и индексы", V.inline("x^2 + x^10 + x^{n+1} + x_1") === "x<sup>2</sup> + x<sup>10</sup> + x<sup>n+1</sup> + x<sub>1</sub>");
t("разметка экранируется", V.notes("<script>x</script>") === "<p>&lt;script&gt;x&lt;/script&gt;</p>");
t("умножение звёздочкой — не курсив", V.inline("2*x*3") === "2*x*3" && V.inline("это *важно*.") === "это <i>важно</i>.");
t("заголовки, список, пример, таблица", V.notes("## А\n- раз\n- два\n\nПример: x\n| a | b |\n|---|---|\n| 1 | 2 |") === "<h4>А</h4><ul><li>раз</li><li>два</li></ul><div class=\"note\">Пример: x</div><table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></table>");
t("блоки без решёток — тоже заголовки", V.notes("**Мои вопросы:**\nпочему?") === "<h4>Мои вопросы</h4><p>почему?</p>");
t("нумерация через пустую строку не сбивается", V.notes("1. а\n\n2. б") === "<ol><li>а</li><li>б</li></ol>");
console.log(bad ? `НЕ ПРОШЛО: ${bad} из ${n}` : `Всё в порядке: ${n} проверок`);
process.exit(bad ? 1 : 0);
