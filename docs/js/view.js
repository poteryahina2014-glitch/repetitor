// Текст конспекта и условий → HTML. Всё чужое экранируется. Проверяется в test_logic.js.
(function (root) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // x^2 → x², x_1 → x₁
  const math = s => s.replace(/\^\{([^{}]+)\}|\^\(([^()]+)\)|\^(-?(?:\d+|[a-zа-яπ]))/gi, (m, a, b, c) => `<sup>${a || b || c}</sup>`)
    .replace(/([a-zа-я])_\{?(\d+|[a-z](?![a-z]))\}?/gi, "$1<sub>$2</sub>");
  const inline = s => math(esc(s)).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/(^|[\s(«])[*_]([^*_\s](?:[^*_]*[^*_\s])?)[*_](?=$|[\s).,!?:;»])/g, "$1<i>$2</i>");

  function notes(text) {
    const out = []; let list = null, para = [], table = [];
    const flush = () => {
      if (para.length) out.push(`<p>${para.map(inline).join("<br>")}</p>`);
      if (list) out.push(`<${list.k}${list.from > 1 ? ` start="${list.from}"` : ""}>${list.v.map(x => `<li>${x}</li>`).join("")}</${list.k}>`);
      if (table.length) out.push("<table>" + table.map((r, i) => "<tr>" + r.map(c => (i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`)).join("") + "</tr>").join("") + "</table>");
      para = []; list = null; table = [];
    };
    for (const raw of String(text).split("\n")) {
      const s = raw.trim(); let m;
      if (!s || /^(-{3,}|\*{3,})$/.test(s)) { if (!list) flush(); else list.gap = true; continue; }
      if ((m = /^#{1,6}\s+(.*?):?$/.exec(s)) || (m = /^\**((?:Мои вопросы|Мои ошибки|Памятка|Правило-памятка)):?\**:?$/i.exec(s))) { flush(); out.push(`<h4>${inline(m[1].replace(/^\*\*(.*)\*\*$/, "$1"))}</h4>`); continue; }
      if ((m = /^>\s?(.*)$/.exec(s)) || /^\**Пример[^:]{0,20}:/.test(s)) { flush(); out.push(`<div class="note">${inline(m ? m[1] : s)}</div>`); continue; }
      if (/^\|.+\|$/.test(s) && /\|.+\|.+\|/.test(s)) { if (!table.length) flush(); if (!/^[|\s:-]+$/.test(s)) table.push(s.slice(1, -1).split("|").map(c => c.trim())); continue; }
      if ((m = /^[-•*]\s+(.*)$/.exec(s))) { if (!list || list.k !== "ul") { flush(); list = { k: "ul", v: [] }; } list.v.push(inline(m[1])); list.gap = false; continue; }
      if ((m = /^(\d+)[.)]\s+(.*)$/.exec(s))) { if (!list || list.k !== "ol") { flush(); list = { k: "ol", v: [], from: +m[1] }; } list.v.push(inline(m[2])); list.gap = false; continue; }
      if (list && !list.gap) { list.v[list.v.length - 1] += "<br>" + inline(s); continue; }
      if (list || table.length) flush();
      para.push(s);
    }
    flush();
    return out.join("");
  }
  const api = { esc, math, inline, notes };
  if (typeof module !== "undefined") module.exports = api; else root.View = api;
})(this);
