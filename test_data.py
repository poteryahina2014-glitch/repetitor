"""Уроки не теряются: python -X utf8 test_data.py (всё во временной папке)."""
import http.client
import json
import tempfile
import threading
from datetime import date
from pathlib import Path

import serve

serve.DATA = box = Path(tempfile.mkdtemp())
failed = 0


def check(name, ok):
    global failed
    failed += not ok
    print("  ok " if ok else "НЕТ  ", name)


srv = serve.Server(("127.0.0.1", 0), serve.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
PORT = srv.server_address[1]


def ask(method, path, body=None, **head):
    c = http.client.HTTPConnection("127.0.0.1", PORT)
    if body is not None and not isinstance(body, bytes):
        body = json.dumps(body).encode()
    c.request(method, path, body, {"Content-Type": "application/json", **head})
    r = c.getresponse()
    raw = r.read()
    try:
        return r.status, json.loads(raw)
    except ValueError:
        return r.status, raw.decode()


get = lambda: ask("GET", "/api/data")
post = lambda ch, **h: ask("POST", "/api/data", {"changes": ch}, **h)
saved = lambda: json.loads(serve.store().read_text(encoding="utf-8"))["lessons"]
aside = lambda: list(box.glob("lessons испорчен *.json"))
today = serve.backups() / f"lessons-{date.today().isoformat()}.json"

check("нет файла — пусто", get() == (200, {"lessons": {}, "problems": []}))
post({"a": {"topic": "7.1", "answers": ["1"]}})
post({"b": {"topic": "7.2"}})
post({"a": {"answers": ["2"]}})
check("меняются только присланные поля", saved() == {"a": {"topic": "7.1", "answers": ["2"]}, "b": {"topic": "7.2"}})
check("копия за день сделана до записи", json.loads(today.read_text(encoding="utf-8"))["lessons"].keys() == {"a"})
for bad in ({"a": None}, [], "x"):
    check(f"непонятное ({bad}) — отказ", post(bad)[0] == 400)
check("битый запрос — отказ, файл цел", ask("POST", "/api/data", b"{oops")[0] == 400 and "b" in saved())
check("чужой сайт — отказ", post({"z": {}}, Origin="https://evil.example")[0] == 403 and ask("GET", "/api/data", Host="evil.example")[0] == 403)
check("не JSON (форма с чужого сайта) — отказ", post({"z": {}}, **{"Content-Type": "text/plain"})[0] == 403 and "z" not in saved())
check("данные и памятка по адресу не отдаются", all(ask("GET", p)[0] == 404 for p in ("/data/lessons.json", "/CLAUDE.md", "/js/../serve.py", "/serve.py")))
ts = [threading.Thread(target=post, args=({f"g{i}": {"n": i}},)) for i in range(30)]
[t.start() for t in ts], [t.join() for t in ts]
check("30 записей разом — все на месте", all(f"g{i}" in saved() for i in range(30)) and not list(box.glob("*.tmp")))

serve.store().write_text('{"lessons": {"a"', encoding="utf-8")
code, j = get()
check("испорчен — из копии, отложен, сказано", list(j["lessons"]) == ["a"] and len(aside()) == 1 and "испорчен" in j["problems"][0])
check("журнал", "испорчен" in ask("GET", "/api/log")[1]["log"])
serve.PROBLEMS.clear()
serve.store().unlink()
check("пропал — из копии, сказано", list(get()[1]["lessons"]) == ["a"] and serve.PROBLEMS)
serve.store().write_text("[1]", encoding="utf-8")
today.unlink()
serve.backup()
check("испорченный в копии не кладётся", not today.exists())
check("нет целых копий — пусто, отложен, сказано", get()[1]["lessons"] == {} and len(aside()) == 2)
for d in range(1, 34):
    (serve.backups() / f"lessons-2026-10-{d:02d}.json").write_text('{"lessons": {}}', encoding="utf-8")
post({"a": {}}), serve.backup()
check("копий хранится 30", len(list(serve.backups().glob("lessons-*.json"))) == 30)

real_read, real_replace = Path.read_text, serve.os.replace


def busy(self, *a, **k):
    if self == serve.store():
        raise PermissionError("занят")
    return real_read(self, *a, **k)


Path.read_text = busy
check("занят — ошибка, а не пустота", get()[0] == 503 and post({"q": {}})[0] == 503)
Path.read_text = real_read
check("…файл цел", list(saved()) == ["a"])


def deny(a, b):
    raise PermissionError("занят")


serve.os.replace = deny
check("не записалось — ошибка", post({"q": {}})[0] == 503)
serve.os.replace = real_replace
check("…файл цел, мусора нет", list(saved()) == ["a"] and not list(box.glob("*.tmp")))
try:
    serve.Server(("127.0.0.1", PORT), serve.Handler)
    check("второй сервер на том же порту не встаёт", False)
except OSError:
    check("второй сервер на том же порту не встаёт", True)
srv.shutdown()
print("\nВсё в порядке." if not failed else f"\nНЕ ПРОШЛО: {failed}")
raise SystemExit(1 if failed else 0)
