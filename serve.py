"""Локальный сервер Репетитора: отдаёт страничку и хранит уроки в data/lessons.json.

Запуск: python serve.py (или двойной клик по «Открыть Репетитор.bat»).
--sandbox — проба: данные в data/sandbox, уроки Юли не трогает. --port N, --no-browser, --idle-exit.
"""
import json
import os
import shutil
import sys
import threading
import time
import webbrowser
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
THEME = ROOT.parent / "Органайзер" / "data" / "theme.json"
KEEP_BACKUPS = 30
PORT = 8781
LOCK = threading.Lock()  # чтение-слияние-запись — по одному запросу
PROBLEMS = []  # что случилось с файлом; страница показывает красной полосой
DOCS = ROOT / "docs"  # страничка — та же, что в открытом репозитории для телефона
KINDS = {".js": "text/javascript", ".json": "application/json", ".png": "image/png"}
MAX_BODY = 5_000_000


def store():
    return DATA / "lessons.json"


def backups():
    return DATA / "backups"


def log(text):
    try:
        DATA.mkdir(parents=True, exist_ok=True)
        with open(DATA / "log.txt", "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + text + "\n")
    except OSError:
        pass  # журнал недоступен — сообщение всё равно на странице


def note(text):
    if text not in PROBLEMS:
        PROBLEMS.append(text)
        log(text)


IDLE_EXIT = 15 * 60  # открытая страница стучится сама (раз в минуту даже в фоновой вкладке)
SEEN = [time.time()]


def idle_watch(server):
    while True:
        time.sleep(30)
        if time.time() - SEEN[0] > IDLE_EXIT:
            server.shutdown()
            return


class Busy(Exception):
    """Файл держит другая программа — не делать вид, что он пустой."""


def valid(d):
    return isinstance(d, dict) and isinstance(d.get("lessons"), dict) and all(isinstance(x, dict) for x in d["lessons"].values())


def put_aside(path):
    base = f"{path.stem} испорчен {time.strftime('%Y-%m-%d %H-%M-%S')}"
    target, n = path.with_name(base + path.suffix), 1
    while target.exists():
        n += 1
        target = path.with_name(f"{base} {n}{path.suffix}")
    os.replace(path, target)
    return target


def last_good_backup():
    for b in sorted(backups().glob("lessons-*.json"), reverse=True):
        try:
            d = json.loads(b.read_text(encoding="utf-8"))
            if valid(d):
                return b, d
        except (OSError, ValueError):
            continue  # битая копия — берём предыдущую
    return None, None


def read_data():
    """Уроки. Испорчен файл — отложить рядом и взять последнюю целую копию; занят — Busy."""
    for i in range(4):
        try:
            text = store().read_text(encoding="utf-8")
            break
        except FileNotFoundError:
            b, d = last_good_backup()
            if d is None:
                return {"lessons": {}}
            write_data(d)
            note(f"Файл уроков пропал — восстановлен из копии {b.stem[8:]}, более позднее могло потеряться")
            return d
        except UnicodeDecodeError:
            text = ""
            break
        except OSError:
            if i == 3:
                log("Не читается lessons.json — занят другой программой")
                raise Busy
            time.sleep(0.15)
    try:
        d = json.loads(text)
        if valid(d):
            return d
    except ValueError:
        pass  # разбираемся ниже: откладываем и восстанавливаем
    aside = put_aside(store())
    b, d = last_good_backup()
    if d is not None:
        write_data(d)
        note(f"Файл уроков был испорчен — восстановлен из копии {b.stem[8:]}, более позднее могло потеряться. Испорченный отложен: {aside.name}")
        return d
    note(f"Файл уроков был испорчен, целых копий нет — отложен рядом ({aside.name}), уроки начаты заново")
    return {"lessons": {}}


def write_data(d):
    DATA.mkdir(parents=True, exist_ok=True)
    tmp = store().with_name(f"lessons.{threading.get_ident()}.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(json.dumps(d, ensure_ascii=False, indent=1))
        f.flush()
        os.fsync(f.fileno())  # иначе при отключении света файл может остаться пустым
    for i in range(4):
        try:
            os.replace(tmp, store())
            return
        except PermissionError:
            if i == 3:
                tmp.unlink(missing_ok=True)
                log("Не записывается lessons.json — занят другой программой")
                raise Busy
            time.sleep(0.15)


def backup():
    """Раз в день — копия до первой записи дня; испорченное в копии не кладём."""
    target = backups() / f"lessons-{date.today().isoformat()}.json"
    if target.exists() or not store().exists():
        return
    try:
        if not valid(json.loads(store().read_text(encoding="utf-8"))):
            return
        backups().mkdir(parents=True, exist_ok=True)
        tmp = target.with_suffix(".tmp")
        shutil.copy2(store(), tmp)
        os.replace(tmp, target)
        for old in sorted(backups().glob("lessons-*.json"))[:-KEEP_BACKUPS]:
            old.unlink()
    except (OSError, ValueError) as e:
        log(f"Копия не сделана: {e}")


def merge(changes):
    """{номер урока: {поле: значение}} — меняются только присланные поля: другая вкладка чужое не затрёт."""
    with LOCK:
        d = read_data()
        backup()
        for k, fields in changes.items():
            d["lessons"].setdefault(k, {}).update(fields)
        write_data(d)
        return d


class Handler(BaseHTTPRequestHandler):
    def parse_request(self):
        SEEN[0] = time.time()
        return super().parse_request()

    def foreign(self):
        """Чужой сайт, открытый в браузере, не должен ни читать, ни писать уроки."""
        host, port = self.headers.get("Host"), self.server.server_address[1]
        origin = self.headers.get("Origin")
        return host not in (f"127.0.0.1:{port}", f"localhost:{port}") or (origin is not None and origin != f"http://{host}")

    def reply(self, body, kind="application/json", code=200):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", f"{kind}; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = unquote(self.path.split("?")[0])
        if self.foreign():
            return self.reply({"error": "чужой адрес"}, code=403)
        if path == "/api/ping":
            return self.reply({})
        if path == "/api/data":
            try:
                with LOCK:
                    return self.reply({**read_data(), "problems": PROBLEMS})
            except Busy:
                return self.reply({"error": "Файл уроков занят другой программой"}, code=503)
        if path == "/api/log":
            f = DATA / "log.txt"
            return self.reply({"log": f.read_text(encoding="utf-8")[-20000:] if f.exists() else ""})
        if path in ("/", "/index.html"):
            try:
                font = float(json.loads(THEME.read_text(encoding="utf-8")).get("font", 1.15))
            except (OSError, ValueError, TypeError):
                font = 1.15  # Органайзера нет — обычный размер
            page = (DOCS / "index.html").read_text(encoding="utf-8")
            mode = "sandbox" if DATA.name == "sandbox" else "1"  # по этой отметке страничка хранит уроки здесь, а не в браузере
            page = page.replace('<html lang="ru">', f'<html lang="ru" data-pc="{mode}">', 1)
            return self.reply(page.replace("--k:1", f"--k:{font / 1.15:.3f}", 1).encode(), "text/html")
        # только файлы странички (они и так открыты): ни данных, ни памяток по адресу не получить
        own = {"/" + f.relative_to(DOCS).as_posix(): f for f in DOCS.rglob("*") if f.suffix in KINDS}
        if path in own:
            return self.reply(own[path].read_bytes(), KINDS[own[path].suffix])
        self.reply({"error": "нет такого"}, code=404)

    def do_POST(self):
        if self.foreign() or not (self.headers.get("Content-Type") or "").startswith("application/json"):
            return self.reply({"error": "чужой адрес"}, code=403)
        size = int(self.headers.get("Content-Length") or 0)
        if size > MAX_BODY:
            return self.reply({"error": "слишком много"}, code=413)
        try:
            data = json.loads(self.rfile.read(size))
            if self.path == "/api/log":
                log("страница: " + str(data["text"])[:2000])
                return self.reply({})
            changes = data["changes"]
            if self.path != "/api/data" or not isinstance(changes, dict) or not all(isinstance(x, dict) for x in changes.values()):
                raise ValueError
        except (ValueError, KeyError, TypeError):
            return self.reply({"error": "непонятный запрос"}, code=400)
        try:
            self.reply({**merge(changes), "problems": PROBLEMS})
        except Busy:
            self.reply({"error": "Файл уроков занят другой программой"}, code=503)
        except OSError as e:
            log(f"Не записалось: {e}")
            self.reply({"error": f"Не записалось: {e.strerror}"}, code=500)

    def log_message(self, *args):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 128  # запас 5 мал: Windows отказывала части файлов странички, и она не запускалась (как в Каталоге игр и Манге)
    allow_reuse_address = False  # на Windows иначе второй сервер молча садится на тот же порт


def main(argv):
    global DATA
    port = int(argv[argv.index("--port") + 1]) if "--port" in argv else PORT
    if "--sandbox" in argv:
        DATA = ROOT / "data" / "sandbox"
    server = Server(("127.0.0.1", port), Handler)
    url = f"http://127.0.0.1:{port}/"
    print(f"Репетитор открыт: {url}")
    if "--no-browser" not in argv:
        threading.Timer(0.5, webbrowser.open, [url]).start()
    if "--idle-exit" in argv:
        threading.Thread(target=idle_watch, args=(server,), daemon=True).start()
    server.serve_forever()


if __name__ == "__main__":
    main(sys.argv[1:])
