// Ненастоящая база в памяти для проверок (test_sync.js, /?test, /?mock): умеет ровно то, что просит sync.js.
(function (root) {
  const copy = x => JSON.parse(JSON.stringify(x));
  // Ключи jsonb база переставляет — заглушка тоже
  const jsonb = v => (Array.isArray(v) ? v.map(jsonb) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(k => [k, jsonb(v[k])])) : v);
  function cloud(rows = {}) {
    const c = { rows, down: false, calls: 0, before: null, limit: 1000, saved: () => { } };
    // Одно устройство: свой вход, общая база
    c.device = (user = { id: "u1", email: "yulya@example.com" }) => {
      const dev = { user, down: false };
      const run = async q => {
        c.calls++; await null;
        if (c.before) await c.before(q);
        if (c.down || dev.down) return { data: null, error: { message: "TypeError: Failed to fetch" }, status: 0 };
        const own = Object.entries(c.rows).filter(([k]) => k.startsWith(dev.user.id + "/"));
        const cols = r => copy(Object.fromEntries((q.cols || "id").split(",").map(k => [k, r[k]])));
        if (q.op === "insert") {
          const k = dev.user.id + "/" + q.row.id;
          if (c.rows[k]) return { data: null, error: { code: "23505", message: "duplicate key" }, status: 409 };
          c.rows[k] = { rev: 1, ...copy(q.row), data: jsonb(copy(q.row.data)) }; c.saved();
          return { data: [cols(c.rows[k])], error: null, status: 201 };
        }
        const hit = own.filter(([, r]) => q.where.every(f => f(r)));
        if (q.op === "update") {
          hit.forEach(([k]) => { c.rows[k] = { ...c.rows[k], ...copy(q.row), data: jsonb(copy(q.row.data)) }; }); c.saved();
          return { data: hit.map(([k]) => cols(c.rows[k])), error: null, status: 200 };
        }
        const list = hit.map(x => x[1]).sort((a, b) => (a.id < b.id ? -1 : 1));
        return { data: (q.range ? list.slice(q.range[0], q.range[1] + 1) : list).slice(0, c.limit).map(cols), error: null, status: 200 };
      };
      dev.client = {
        from: () => {
          const q = { op: "select", where: [] };
          const b = {
            select: s => { q.cols = s; return b; }, insert: r => { q.op = "insert"; q.row = r; return b; }, update: r => { q.op = "update"; q.row = r; return b; },
            eq: (k, v) => { q.where.push(r => r[k] === v); return b; }, in: (k, v) => { q.where.push(r => v.includes(r[k])); return b; },
            order: () => b, range: (x, y) => { q.range = [x, y]; return b; }, then: (ok, no) => run(q).then(ok, no),
          };
          return b;
        },
        auth: {
          getSession: async () => ({ data: { session: dev.user ? { user: dev.user } : null }, error: null }),
          signInWithPassword: async ({ email, password }) => (password === "test" ? (dev.user = { id: "u1", email }, { data: {}, error: null }) : { data: {}, error: { message: "Invalid login credentials" } }),
        },
      };
      return dev;
    };
    return c;
  }
  if (typeof module !== "undefined") module.exports = cloud; else root.testCloud = cloud;
})(this);
