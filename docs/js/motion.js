// Плавность Репетитора (образец — motion.js «Питомцев»): выделение темы и части переезжает, урок въезжает со своей стороны,
// темы разъезжаются, когда класс раскрыли, окно открывается от кнопки, отметки и сообщения появляются мягко. Стили — в index.html.
// app.js каждый раз рисует заново: before() запоминает, где что стояло, after() двигает новое со старого места.
// Нажатий движение не держит; ошибка здесь не мешает записи данных (safe внизу); анимация в системе выключена — движения нет.
window.MO = (() => {
  const EASE = "cubic-bezier(.22,.8,.3,1)", calm = matchMedia("(prefers-reduced-motion: reduce)");
  const moves = () => !calm.matches && !document.hidden;
  const near = r => r.width > 0 && r.bottom > -100 && r.top < innerHeight + 100;
  const go = (el, k, duration, o) => el.animate(k, { duration, easing: EASE, ...o });
  const all = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- выделение: плашка едет, пока едет — своего фона у кнопки нет ----------
  const BARS = ["#list", "#page .parts"], live = [];
  const boxOf = b => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight });
  const pressed = s => { const e = document.querySelector(s + ">.cur"); return e && e.offsetWidth ? e : null; };
  const name = b => b.dataset.t || b.dataset.l;
  function barsNow() {
    return BARS.map((s, n) => {
      const e = pressed(s); if (!e) return null;
      const i = live[n] && live[n].i, q = i && i.parentElement, o = { name: name(e), ...boxOf(e) };
      if (q && q.offsetWidth) { // посреди движения — откуда она сейчас
        const a = i.getBoundingClientRect(), p = q.getBoundingClientRect();
        Object.assign(o, { x: a.left - p.left - q.clientLeft + q.scrollLeft, y: a.top - p.top - q.clientTop + q.scrollTop });
      }
      return o;
    });
  }
  function slide(n, b, o) {
    if (live[n]) live[n].end();
    const t = boxOf(b); if (!o || o.name === name(b) || Math.abs(o.x - t.x) + Math.abs(o.y - t.y) < 2) return;
    const i = document.createElement("i"), css = getComputedStyle(b); i.className = "slider"; i.setAttribute("aria-hidden", "true");
    Object.assign(i.style, { width: t.w + "px", height: t.h + "px", transform: `translate(${t.x}px,${t.y}px)`, borderRadius: css.borderRadius, background: css.backgroundColor });
    b.style.background = "none"; b.parentElement.prepend(i);
    const me = live[n] = { i, end() { i.remove(); b.style.background = ""; if (live[n] === me) live[n] = null; } };
    setTimeout(me.end, 200);
    go(i, [{ transform: `translate(${o.x}px,${o.y}px)`, width: o.w + "px", height: o.h + "px" }, {}], 200);
  }

  // ---------- до и после рисования ----------
  const rows = () => new Map(all("#list .t, #list .g7").map(el => [el.dataset.t ? "t" + el.dataset.t : "g" + el.dataset.g, el]));
  const color = el => { const i = el.querySelector(".d"); return i && i.className; };
  let last = null;
  function before() {
    if (!moves()) return null;
    const w = { bars: barsNow(), at: new Map() };
    rows().forEach((el, k) => w.at.set(k, { r: el.getBoundingClientRect(), color: color(el) }));
    return w;
  }
  // ctx: topic — тема, n — её место в списке, lesson — урок
  function after(w, ctx) {
    const was = last; last = ctx;
    if (!w || !was || !moves()) return;
    BARS.forEach((s, n) => { const e = pressed(s); if (e) slide(n, e, w.bars[n]); else if (live[n]) live[n].end(); });
    rows().forEach((el, k) => {
      const r = el.getBoundingClientRect(), o = w.at.get(k); if (!near(r) || !w.at.size) return;
      if (!o) return void go(el, [{ opacity: 0 }, {}], 200);
      const y = o.r.width ? o.r.top - r.top : 0;
      if (Math.abs(y) > 3 && Math.abs(y) < 900) go(el, [{ transform: `translateY(${y}px)` }, { transform: "none" }], 240);
      if (o.color !== color(el) && el.querySelector(".d")) go(el.querySelector(".d"), [{ transform: "scale(1.6)" }, {}], 240);
    });
    if (was.topic !== ctx.topic) return enter(all("#page>*"), ctx.n - was.n);
    if (was.lesson !== ctx.lesson) { const ids = all("#page .parts button").map(b => b.dataset.l); enter(all("#page>:is(.sub,.cols,.empty)"), ids.includes(was.lesson) ? ids.indexOf(ctx.lesson) - ids.indexOf(was.lesson) : 1); }
  }
  let still = 0;
  const enter = (els, d) => {
    const p = document.querySelector("#page"); p.classList.add("moving"); clearTimeout(still); still = setTimeout(() => p.classList.remove("moving"), 220); // въезжающее не даёт полосу прокрутки
    els.forEach(el => go(el, [{ transform: `translateX(${d < 0 ? -32 : 32}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], 200));
  };
  // проверили — отметки и оценка проявляются
  const marks = () => { if (moves()) all("#page .m, #score, #verdict").forEach(el => el.textContent && go(el, [{ opacity: 0, transform: el.matches(".m") ? "scale(1.5)" : "none" }, { opacity: 1, transform: "none" }], 200)); };
  // телефон: список тем выезжает слева
  const list = open => { if (moves()) { if (open) go(document.querySelector("#list"), [{ transform: "translateX(-100%)" }, { transform: "none" }], 200); else enter(all("#page>*"), 1); } };

  // ---------- окна ----------
  let from = null;
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("button"); from = b ? { r: b.getBoundingClientRect(), t: Date.now() } : null; }, true);
  const hurry = () => all(".leaving").forEach(x => x.remove()); // открывают новое — прежнее уже не тает
  function opened(d, dim) {
    const f = from && Date.now() - from.t < 600 ? from.r : null; from = null; hurry(); if (!moves()) return;
    go(dim, [{ opacity: 0 }, {}], 200);
    if (f) { const r = d.getBoundingClientRect(); d.style.transformOrigin = `${f.left + f.width / 2 - r.left}px ${f.top + f.height / 2 - r.top}px`; }
    go(d, [{ opacity: 0, transform: f ? "scale(.8)" : "translateY(48px)" }, { opacity: 1, transform: "none" }], 260);
  }
  // тает копия окна, само окно убрано сразу: под копией всё нажимается
  function closed(d, dim) {
    hurry(); if (!moves()) return;
    const F = "input,textarea", c = document.createElement("div"), r = d.getBoundingClientRect(), a = all(F, d), roll = all("*", d).map(x => x.scrollTop);
    c.append(...[...d.childNodes].map(x => x.cloneNode(true))); c.id = d.id; c.className = "win leaving";
    all(F, c).forEach((x, n) => { x.value = a[n].value; });
    [c, ...all("*", c)].forEach(x => { if (x.id) x.classList.add("x-" + x.id); [...x.attributes].forEach(y => { if (/^(id|name|for|data-)/.test(y.name)) x.removeAttribute(y.name); }); }); // номера — в классы: стили те же, а найти копию вместо окна нельзя
    Object.assign(c.style, { width: r.width + "px", height: r.height + "px" }); c.inert = true; c.setAttribute("aria-hidden", "true");
    const s = dim.cloneNode(); s.removeAttribute("id"); s.hidden = false; s.className = "dim leaving"; document.body.append(s, c);
    all("*", c).forEach((x, n) => { if (roll[n]) x.scrollTop = roll[n]; });
    bye(s, [{}, { opacity: 0 }], 190); bye(c, [{}, { opacity: 0, transform: "translateY(48px)" }], 190);
  }
  function bye(el, k, duration) {
    setTimeout(() => el.remove(), duration); // не по концу анимации: в свёрнутом окне она стоит
    el.animate(k, { duration, easing: "ease-in", fill: "forwards" });
  }

  // ---------- сообщение ----------
  const low = "translate(-50%,10px)", up = "translate(-50%,0)";
  let going = null;
  function toastIn(el, isNew) {
    if (going) { going.cancel(); going = null; isNew = true; }
    if (isNew && moves()) go(el, [{ opacity: 0, transform: low }, { opacity: 1, transform: up }], 180);
  }
  function toastOut(el) {
    if (going || el.hidden) return; if (!moves()) { el.hidden = true; return; }
    const a = going = el.animate([{}, { opacity: 0, transform: low }], { duration: 160, easing: "ease-out", fill: "forwards" });
    setTimeout(() => { if (going === a) { going = null; el.hidden = true; a.cancel(); } }, 160);
  }

  const safe = f => (...a) => { try { return f(...a); } catch (e) { console.error(e); return null; } };
  return Object.fromEntries(Object.entries({ before, after, marks, list, opened, closed, toastIn, toastOut }).map(([k, f]) => [k, safe(f)]));
})();
