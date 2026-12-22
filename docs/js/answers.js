// Сверка ответа ученицы с ответом урока. Без страницы: проверяется в test_logic.js.
(function (root) {
  const SUP = { "⁰": 0, "¹": 1, "²": 2, "³": 3, "⁴": 4, "⁵": 5, "⁶": 6, "⁷": 7, "⁸": 8, "⁹": 9, "⁻": "-", "ⁿ": "n" };
  const LOOK = { "х": "x", "у": "y", "а": "a", "с": "c", "е": "e", "р": "p", "к": "k", "м": "m", "т": "t", "о": "o", "в": "b" };
  const NONE = /^(нет|нет (действительных |вещественных )?(корней|решений|решения|корня)|(корней|решений) нет|не имеет (корней|решений)|пустое множество|∅|немає (коренів|розв.язків))$/;
  const ANY = /^([a-z]\s*[-—=∈]?\s*)?(любое|любое (действительное )?число|любые числа|любой|все (действительные )?числа|бесконечно много( корней| решений)?|r|ℝ|\(-∞;\s*(\+)?∞\))$/;

  const words = s => String(s).toLowerCase().replace(/ё/g, "е").replace(/[«»"'.!]/g, " ").replace(/\s+/g, " ").trim();

  // Общий вид записи: минусы, степени, знаки, русские буквы вместо латинских
  function norm(s, commaIsList) {
    s = String(s).toLowerCase().replace(/[`$]/g, "").replace(/\u00a0/g, " ").trim().replace(/\.$/, "");
    s = s.replace(/[−–—‑]/g, "-").replace(/[·×∙⋅]/g, "*").replace(/[÷:]/g, "/").replace(/≤|⩽|=</g, "<=").replace(/≥|⩾/g, ">=");
    s = s.replace(/[⁰¹²³⁴-⁹⁻ⁿ]+/g, m => "^" + (m.length > 1 ? "(" + [...m].map(c => SUP[c]).join("") + ")" : SUP[m]));
    s = s.replace(/[₀-₉]/g, c => c.charCodeAt(0) - 0x2080).replace(/\*\*/g, "^");
    s = s.replace(/бесконечность|беск|infinity|inf|oo/g, "∞").replace(/\+∞/g, "∞");
    s = s.replace(/пи(?![а-я])|pi/g, "π").replace(/корень( из)?|sqrt/g, "√");
    s = s.replace(/\s+(и|или|та|або)\s+/g, ";").replace(/∪|\bu\b/g, ";");
    s = commaIsList ? s.replace(/,/g, ";") : s.replace(/(\d),(\d)/g, "$1.$2").replace(/,/g, ";");
    s = s.replace(/^\s*(ответ|відповідь)\s*\/?\s*/, "");
    const mixed = s.replace(/(^|[;(\s])(-?)(\d+) (\d+)\/(\d+)(?![\d.])/g, (m, a, g, w, n, d) => a + g + (w * d + +n) + "/" + d);
    s = mixed.replace(/(\d) (?=\d{3}(\D|$))/g, "$1");
    // единицы после числа: «17 карандашей», «25%»
    s = s.replace(/^(-?[\d.]+(?:\/\d+)?)\s*(%|°|[а-я][а-я\s./]*)$/, (m, n, u) => /^[хуавс]+$/.test(u) ? m : n);
    s = s.replace(/[а-я]/g, c => LOOK[c] || c).replace(/\s+/g, "");
    return s;
  }

  const FUN = { sin: Math.sin, cos: Math.cos, tg: Math.tan, tan: Math.tan, ctg: x => 1 / Math.tan(x), cot: x => 1 / Math.tan(x),
    ln: Math.log, lg: Math.log10, arcsin: Math.asin, arccos: Math.acos, arctg: Math.atan, arcctg: x => Math.PI / 2 - Math.atan(x) };
  const FNAMES = Object.keys(FUN).concat("log").sort((a, b) => b.length - a.length);

  // Разбор выражения → { f(вариант), size, letters, roots, plain } или исключение
  function parse(src) {
    const t = []; let i = 0;
    while (i < src.length) {
      const num = /^(\d+(?:\.\d+)?|\.\d+)/.exec(src.slice(i));
      if (num) { t.push({ k: "n", v: +num[0] }); i += num[0].length; continue; }
      const fn = FNAMES.find(n => src.startsWith(n, i));
      if (fn) { t.push({ k: "f", v: fn }); i += fn.length; continue; }
      const c = src[i++];
      if (/[a-z]/.test(c)) t.push({ k: "v", v: c });
      else if (c === "π") t.push({ k: "c", v: Math.PI });
      else if ("+-*/^()|√_".includes(c)) t.push({ k: c });
      else throw Error("знак " + c);
    }
    let p = 0, depthAbs = 0; const roots = [], letters = new Set(); let size = 0, args = 0; // args — скобки вокруг sin( ) и √( ): писать их не обязательно
    const at = k => p < t.length && t[p].k === k;
    const need = k => { if (!at(k)) throw Error("нет " + k); p++; };
    const starts = () => p < t.length && ("nfvc(√".includes(t[p].k) || (t[p].k === "|" && !depthAbs));
    function sum() {
      let a = mul();
      while (at("+") || at("-")) { const neg = t[p++].k === "-", b = mul(), x = a; a = neg ? e => x(e) - b(e) : e => x(e) + b(e); }
      return a;
    }
    function mul() {
      let a = unary();
      for (;;) {
        const x = a;
        if (at("*")) { p++; const b = unary(); a = e => x(e) * b(e); }
        else if (at("/")) { p++; const b = unary(); a = e => x(e) / b(e); }
        else if (starts()) { const b = pow(); a = e => x(e) * b(e); }
        else return a;
      }
    }
    function unary() {
      if (at("-")) { p++; const a = unary(); return e => -a(e); }
      if (at("+")) { p++; return unary(); }
      return pow();
    }
    function pow() {
      const a = atom();
      if (at("^")) { p++; const b = at("-") ? unary() : pow(); return e => a(e) ** b(e); }
      return a;
    }
    function atom() {
      const c = t[p++];
      if (!c) throw Error("обрыв");
      if (c.k === "n" || c.k === "c") { if (c.v !== 1) size++; return () => c.v; }
      if (c.k === "v") { size++; if (c.v === "e") return () => Math.E; letters.add(c.v); return e => val(c.v, e); }
      if (c.k === "(") { const d = depthAbs; depthAbs = 0; const a = sum(); need(")"); depthAbs = d; return a; }
      if (c.k === "|") { depthAbs++; const a = sum(); need("|"); depthAbs--; return e => Math.abs(a(e)); }
      if (c.k === "√") { if (at("(")) args++; const a = atom(); roots.push(a(0).toFixed(6)); return e => Math.sqrt(a(e)); }
      if (c.k === "f") {
        size++;
        let f = FUN[c.v], pw = null;
        if (c.v === "log") { if (at("_")) p++; const b = atom(); f = null; const x = arg(); return e => Math.log(x(e)) / Math.log(b(e)); }
        if (at("^")) { p++; pw = atom(); }
        const x = arg();
        return pw ? e => f(x(e)) ** pw(e) : e => f(x(e));
      }
      throw Error("лишнее " + c.k);
    }
    function arg() { // sin(2x) или sin 2x
      if (at("(")) { args++; return atom(); }
      let a = pow();
      while (p < t.length && "nvc".includes(t[p].k)) { const x = a, b = pow(); a = e => x(e) * b(e); }
      return a;
    }
    const f = sum();
    if (p < t.length) throw Error("лишнее в конце");
    return { f, size, letters, roots: roots.sort().join(), brackets: t.filter(x => x.k === "(").length - args, abs: t.filter(x => x.k === "|").length };
  }
  const POINTS = [1.37, 2.61, 0.73, -1.21, 3.19];
  const val = (letter, k) => POINTS[k] * (1 + (letter.charCodeAt(0) - 97) * 0.031);
  const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

  const PLAIN = /^-?(\d+(\.\d+)?|\.\d+)(\/-?\d+(\.\d+)?)?$/;
  const slim = s => s.replace(/(^|[^a-z√^/_])\((-?\d+(?:\.\d+)?(?:\/\d+)?|[a-z])\)(?!\^)/g, (m, a, x) => x[0] === "-" && a ? m : a + x).replace(/\*(?=[a-z(√π])/g, "").replace(/\{/g, "(").replace(/\}/g, ")");
  const tenth = s => (s.match(/10\^\(?-?\d+/g) || []).join().replace(/\(/g, ""); // 3.2*10^5: порядок — часть ответа

  // Одно значение: число, дробь или выражение. Недоделанное («2x+3x» вместо «5x») — не засчитывается
  let loose = false; // near(): только значение, без требований к записи
  function same(want, got) {
    want = slim(want); got = slim(got);
    if (!got) return false;
    if (want === got) return true;
    let a, b;
    try { a = parse(want); b = parse(got); } catch (e) { return false; }
    if (!loose && !(PLAIN.test(want) && PLAIN.test(got))) {
      if (b.brackets !== a.brackets || b.abs !== a.abs || b.size > a.size || a.roots !== b.roots) return false;
      if (tenth(want) !== tenth(got)) return false;
    }
    let seen = 0;
    for (let k = 0; k < POINTS.length; k++) {
      const x = a.f(k), y = b.f(k);
      if (!isFinite(x) && !isFinite(y)) continue;
      if (!close(x, y)) return false;
      seen++;
    }
    return seen > 0;
  }

  // Неравенство → промежуток: x<=3 → (-∞;3]
  function interval(s) {
    const v = "[a-z]", n = "([^<>=;]+)";
    let m = new RegExp(`^${v}(<=|>=|<|>)${n}$`).exec(s);
    if (m) return side(m[1], m[2]);
    m = new RegExp(`^${n}(<=|>=|<|>)${v}$`).exec(s);
    if (m) return side(m[2].replace(/[<>]/, c => (c === "<" ? ">" : "<")), m[1]);
    m = new RegExp(`^${n}(<=|<)${v}(<=|<)${n}$`).exec(s);
    if (m) return (m[2] === "<" ? "(" : "[") + m[1] + ";" + m[4] + (m[3] === "<" ? ")" : "]");
    return s;
  }
  const side = (op, x) => op[0] === "<" ? `(-∞;${x}${op[1] ? "]" : ")"}` : `${op[1] ? "[" : "("}${x};∞)`;

  // Делит по «;» верхнего уровня
  function split(s) {
    const out = [""]; let d = 0;
    for (const c of s) {
      if ("([".includes(c)) d++;
      if (")]".includes(c)) d--;
      if (c === ";" && d <= 0) out.push(""); else out[out.length - 1] += c;
    }
    return out.filter(Boolean);
  }
  const noName = s => s.replace(/^\(?[a-z]_?\d?(;[a-z]_?\d?)*\)?[=∈](?!=)/, "");
  function group(s) { // «(2;-1)», «(-∞;3]»
    if (!/^[([].*[)\]]$/.test(s)) return null;
    const inner = split(s.slice(1, -1)).map(noName);
    return inner.length > 1 ? { l: s[0], r: s[s.length - 1], v: inner } : null;
  }
  function item(want, got) {
    const a = group(want), b = group(got);
    if (!a || !b) return !a && !b && same(want, got);
    return a.l === b.l && a.r === b.r && a.v.length === b.v.length && a.v.every((x, i) => same(x, b.v[i]) || x === b.v[i]);
  }
  function bag(want, got) { // порядок корней не важен
    if (want.length !== got.length) return false;
    const rest = got.slice();
    return want.every(w => { const i = rest.findIndex(g => item(w, g)); if (i < 0) return false; rest.splice(i, 1); return true; });
  }
  const plusMinus = s => split(s).flatMap(x => /^±/.test(x) ? ["-" + x.slice(1), x.slice(1)] : [x]);

  function check(want, got) {
    const w = words(want), g = words(got);
    if (!g) return false;
    if (w === g) return true;
    if (NONE.test(w)) return NONE.test(g.replace(/^[a-zх]\s*[-=∈]\s*/, ""));
    const free = x => ANY.test(x.replace(/х/g, "x").replace(/−|–|—/g, "-"));
    if (free(w)) return free(g);
    if (NONE.test(g) || free(g)) return false;
    // ответ урока — всегда с точкой; запятая в нём без «;» — старая десятичная
    const wn = plusMinus(norm(want)).map(noName).map(interval);
    const tries = [norm(got)];
    if (/;/.test(norm(want))) tries.push(norm(got, true));
    return tries.some(s => {
      const parts = plusMinus(s).map(x => interval(noName(x)));
      if (bag(wn, parts)) return true;
      // пара без скобок: «2; -1», «x=2, y=-1»
      return wn.length === 1 && group(wn[0]) && wn[0][0] === "(" && wn[0].endsWith(")") && !/∞/.test(wn[0]) && parts.length > 1
        && item(wn[0], "(" + parts.join(";") + ")");
    });
  }
  // Значение то же, а запись не доведена до конца: (3x)^2 вместо 9x^2
  function near(want, got) {
    if (check(want, got)) return false;
    loose = true;
    try { return check(want, got); } finally { loose = false; }
  }
  const api = { check, near, norm };
  if (typeof module !== "undefined") module.exports = api; else root.Answers = api;
})(this);
