// Проверка странички: /?test на любом сервере. Сервер ненастоящий, в памяти — уроки Юли не трогаются.
(async () => {
  let db = { lessons: {} }, down = false; const out = []; let bad = 0, copied = "";
  const clone = x => JSON.parse(JSON.stringify(x));
  Object.assign(Store, {
    load: async () => { if (down) throw new TypeError("нет связи"); return clone({ ...db, problems: [] }); },
    save: async ch => { if (down) throw new TypeError("нет связи"); for (const [k, f] of Object.entries(clone(ch))) db.lessons[k] = { ...db.lessons[k], ...f }; return { problems: [] }; },
    last: () => { }, log: async () => "", sandbox: false,
  });
  Object.defineProperty(navigator, "clipboard", { value: { writeText: async t => { copied = t; } } });
  const before = localStorage.repetitor, sync0 = localStorage["repetitor:sync"]; pref.draft = ""; pref.shut = {}; cur = "7.1"; curLesson = null;
  const wait = (ms = 30) => new Promise(r => setTimeout(r, ms));
  const t = (n, ok) => { out.push((ok ? "  ok  " : "НЕТ   ") + n); bad += !ok; };
  const click = async s => { (typeof s === "string" ? $(s) : s).click(); await wait(); };
  const type = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
  const lesson = (o = {}) => `Вот итог:\n=== УРОК ===\nПредмет: ${o.subject || "Математика"}\nТема: ${o.topic || "7.1 Линейные уравнения с одной переменной"}\nЧасть: ${o.part || 1}\n=== КОНСПЕКТ ===\n${o.notes ?? "## Правило\n**ax = b**, x^2 <img src=x onerror=window.HACK=1>\nПример: x = 6"}\n=== ЗАДАНИЕ ===\n${Array.from({ length: o.n || 10 }, (_, i) => `${i + 1}. x − ${i} = 0 || ${i}`).join("\n")}\n=== КОНЕЦ ===`;
  const paste = async (x, save = true) => { await click("#add"); type($("#text"), x); if (save) await click("#addYes"); await wait(); };
  const inputs = () => [...document.querySelectorAll("#page input")];
  const dotOf = c => +/s(\d)/.exec($(`[data-t="${c}"] i`).className)[1];
  const shift = days => { for (const l of Object.values(db.lessons)) for (const k of ["added", "checkedAt", "passedAt", "failedAt"]) if (l[k]) l[k] = L.addDays(l[k], -days) + l[k].slice(10); };
  try {
    drawList(); await load();
    t("пусто: тема не начата, фраза для ChatGPT", dotOf("7.1") === 0 && $("[data-copy]").dataset.copy === "Урок: 7.1, часть 1");
    await click("#add"); const h0 = $("#addDlg").offsetHeight;
    t("пустое поле — сохранить нельзя", $("#addYes").disabled);
    type($("#text"), "привет"); t("не урок — ошибка, сохранить нельзя", $("#addYes").disabled && $("#seen").textContent.includes("УРОК"));
    t("окно не меняет размер", $("#addDlg").offsetHeight === h0);
    await click("#addNo"); await click("#add"); t("закрыла окно — текст на месте", $("#text").value === "привет"); await click("#addNo");
    await paste(lesson({ subject: "История" }), false); t("другой предмет — нельзя", $("#addYes").disabled); await click("#addNo");
    await paste(lesson(), false); $("#addYes").click(); $("#addYes").click(); await wait(60);
    t("урок добавлен один раз", Object.keys(db.lessons).length === 1 && dotOf("7.1") === 1 && !$("#addDlg").open);
    t("чужая разметка — просто текст", !window.HACK && !$("#page img") && $(".notes sup") && $(".notes .note"));
    await paste(lesson(), false); t("тот же урок второй раз — нельзя", $("#addYes").disabled && $("#seen").textContent.includes("уже добавлен")); await click("#addNo"); pref.draft = "";
    t("проверять нечего — кнопка выключена", $("#check").disabled);
    inputs().forEach((x, i) => type(x, i < 7 ? String(i) : i === 7 ? "" : "99"));
    const box = $(".res").offsetHeight; await click("#check"); await wait(60);
    t("7 из 10: отметки, пустой без крестика, красная тема", $("#score").textContent === "7 из 10" && document.querySelectorAll(".task .ok").length >= 7 && document.querySelectorAll(".m.bad").length === 3 && inputs()[7].nextElementSibling.textContent === "" && dotOf("7.1") === 3);
    await click("#errs"); t("ошибки скопированы", copied.startsWith("Разбор ошибок: 7.1") && copied.includes("Мой ответ: 99") && copied.includes("Мой ответ: —"));
    type(inputs()[8], "8"); t("исправляемый ответ — отметка снята", inputs()[8].nextElementSibling.textContent === "" && $("#score").textContent === "7 из 10");
    await click("#check"); await wait(60);
    t("8 из 10 — сделано, повторение назначено", $("#score").textContent === "8 из 10" && dotOf("7.1") === 2 && $("#page .sub").textContent.includes("повторение"));
    await wait(450); t("ответы сохранены", Object.values(db.lessons)[0].answers[8] === "8");
    shift(7); await load(); t("через неделю — Повторение (1)", $("#due").textContent === "Повторение (1)");
    await click("#due"); await click("#dueList [data-copy]"); t("фраза повторения", copied === "Повторение: 7.1"); $("#dueDlg").close();
    await paste(lesson({ part: "повторение", notes: "", n: 4 }));
    inputs().slice(0, 3).forEach((x, i) => type(x, String(i))); t("повторение: не всё заполнено — проверить нельзя", $("#check").disabled);
    type(inputs()[3], "99"); await click("#check"); await wait(60);
    t("3 из 4 — усвоена, ответы закрыты", dotOf("7.1") === 4 && inputs()[0].readOnly && $("#check").disabled && $("#due").textContent === "Повторение");
    { const two = lesson({ topic: "7.3 Многочлены" }); await paste(two); await paste(two.replace("|| 9", "|| 8"));
      t("две «Часть 1» различаются", $(".parts").textContent.endsWith("Часть 1 (2)"));
      $("#del").click(); $("#del").click(); await wait(60);
      t("двойной щелчок по 🗑 убирает один урок", Object.values(db.lessons).filter(l => l.topic === "7.3" && !l.deleted).length === 1);
      await wait(1000); await click('[data-t="7.1"]'); }
    await click("#edit"); type($("#text"), $("#text").value.replace("|| 3", "|| 99")); await click("#addYes"); await wait(60);
    t("поправлен ответ урока — пересчитано", $("#score").textContent === "4 из 4" && inputs()[3].value === "99" && inputs()[3].nextElementSibling.textContent === "✓");
    await click("#del"); t("урок убран", dotOf("7.1") === 2 && !$(".parts")); await click("#toast button"); await wait(60); t("и вернулся", dotOf("7.1") === 4 && document.querySelectorAll(".parts button").length === 2);
    down = true; await click(document.querySelectorAll(".parts button")[0]); type(inputs()[9], "9"); await wait(500);
    t("программа остановлена — красная полоса", !$("#banner").hidden && $("#banner").textContent.includes("Не сохранено"));
    await load(); t("набранное не затёрто", inputs()[9].value === "9");
    down = false; await wait(4300); t("заработала — дослано, полосы нет", $("#banner").hidden && Object.values(db.lessons).some(l => l.answers[9] === "9"));
    await paste(lesson({ part: "самопроверка", topic: "7 класс" })); inputs().forEach((x, i) => type(x, String(i))); await click("#check"); await wait(60);
    t("самопроверка класса пройдена", $('[data-g="7"]').textContent.includes("самопроверка пройдена") && dotOf("7") === 4);
    await click('[data-g="9"]'); t("класс раскрывается", !!$('[data-t="9.1"]'));
    // ---------- плавность: анимация в системе выключена или вкладка скрыта — движения быть не должно ----------
    { const on = !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden, runs = s => document.getAnimations().filter(a => !(a instanceof CSSTransition) && a.effect.target.matches(s)).length;
      const from = s => document.getAnimations().find(a => !(a instanceof CSSTransition) && a.effect.target.matches(s))?.effect.getKeyframes()[0].transform || "";
      const seen = $("#list").offsetWidth > 0; // на телефоне список тем закрыт
      await click('[data-t="7.1"]'); await wait(300); $('[data-t="7.3"]').click();
      t("выделение темы едет, урок въезжает справа", on ? runs(".slider") === +seen && from("#page>.top") === "translateX(32px)" : !runs("*") && !$(".slider"));
      await wait(90); $('[data-t="7.1"]').click(); t("назад — слева, плашка одна", on ? document.querySelectorAll(".slider").length === +seen && from("#page>.top") === "translateX(-32px)" : !runs("*"));
      await wait(320); t("доехало — следов нет", !$(".slider") && !$("#page.moving") && !runs("*") && !$(".t.cur").style.background);
      $('[data-g="7"]').click(); await wait(300); $('[data-g="7"]').click(); t("класс раскрыт — темы проявляются", on && seen ? runs("#list .t") > 0 : !runs("*"));
      const l = lessons[curLesson]; await wait(300); $("#help").click(); t("окно открылось, под ним не нажимается", $("#helpDlg").open && !$("#dim").hidden && $("main").inert && (!on || runs("#helpDlg") === 1));
      $("#helpDlg [data-close]").click(); t("окно закрыто сразу, тает копия без номеров", !$("#helpDlg").open && $("#dim").hidden && !$("main").inert && document.querySelectorAll(".leaving").length === (on ? 2 : 0) && !$(".leaving [id], .leaving[id]"));
      await wait(260); t("копия убрана", !$(".leaving") && lessons[curLesson] === l); }
    // ---------- обмен: телефон — эта страничка, компьютер — второе устройство в памяти ----------
    { const c = testCloud(), me = c.device(null), pc = { lessons: {}, memory: {} }, link = c.device();
      pc.sync = Sync.create({ client: async () => link.client, lessons: () => pc.lessons, apply: g => { Object.assign(pc.lessons, clone(g)); }, memory: { get: () => pc.memory, set: m => { pc.memory = clone(m); } }, show: () => { } });
      const settle = async () => { await flush(); await wait(); for (let i = 0; i < 2; i++) { await Cloud.go(); await flush(); } };
      db.lessons = {}; lessons = {}; Cloud.use(me.client); await load(); draw();
      await paste(lesson({ topic: "7.2 Степени" })); await wait(450); await settle();
      t("не вошла — красная точка", $("#cloud").classList.contains("stop") && !Object.keys(c.rows).length);
      document.querySelectorAll("dialog[open]").forEach(d => d.close());
      await click("#cloud"); $("#cloudMail").value = "yulya@example.com"; $("#cloudPass").value = "нет"; await click("#cloudIn"); await wait(60);
      t("неверный пароль — сказано, почта на месте", $("#cloudSay").textContent === "Неверная почта или пароль" && $("#cloudMail").value === "yulya@example.com");
      $("#cloudPass").value = "test"; await click("#cloudIn"); await wait(150); await settle();
      t("вошла — урок в базе, точки нет", Object.keys(c.rows).length === 1 && $("#cloud").className.trim() === "ico" && $("#cloudBody").textContent.includes("Всё передано")); $("#cloudDlg").close();
      await pc.sync.run(); const id = Object.keys(pc.lessons)[0], pcSay = (i, v) => { const l = pc.lessons[id], a = [...l.answers]; a[i] = v; Object.assign(l, Merge.stamp(l, { answers: a })); };
      inputs()[0].focus(); type(inputs()[0], "0"); pcSay(1, "1"); await pc.sync.run(); await wait(450); await settle();
      t("ответ с компьютера появился, набранное и курсор на месте", inputs()[1].value === "1" && inputs()[0].value === "0" && (document.activeElement === inputs()[0] || !document.hasFocus()));
      me.down = true; type(inputs()[2], "2"); await wait(450); await settle();
      t("нет связи — жёлтая точка, сохранено здесь", $("#cloud").classList.contains("wait") && db.lessons[id].answers[2] === "2");
      pcSay(3, "3"); await pc.sync.run(); me.down = false; await settle(); await pc.sync.run();
      t("связь вернулась — ответы собрались на обоих", pc.lessons[id].answers.slice(0, 4).join() === "0,1,2,3" && lessons[id].answers.slice(0, 4).join() === "0,1,2,3" && $("#cloud").className.trim() === "ico");
      await wait(450); t("…и сохранены на устройстве", db.lessons[id].answers.slice(0, 4).join() === "0,1,2,3");
      Object.assign(pc.lessons[id], Merge.stamp(pc.lessons[id], { deleted: L.stamp() })); await pc.sync.run(); await settle();
      t("удалён на компьютере — убран и здесь", dotOf("7.2") === 0); Cloud.use(null); }
    await click("#help"); t("версия в справке", $("#ver").textContent === window.APP_VERSION); t("справка", document.querySelectorAll("#helpBody details").length === HELP.length); $("#helpDlg").close();
  } catch (e) { t("упало: " + e.stack, false); }
  document.querySelectorAll("dialog[open]").forEach(d => d.close());
  clearTimeout(toastTimer);
  await wait(100); // окна при закрытии ещё запоминают вид
  if (before === undefined) delete localStorage.repetitor; else localStorage.repetitor = before;
  if (sync0 === undefined) delete localStorage["repetitor:sync"]; else localStorage["repetitor:sync"] = sync0;
  window.TEST = { bad, out };
  document.body.innerHTML = `<pre id="result" style="padding:16px;overflow:auto">${esc(out.join("\n"))}\n\n${bad ? "НЕ ПРОШЛО: " + bad : "Всё в порядке: " + out.length}</pre>`;
})();
