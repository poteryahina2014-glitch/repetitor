"""Открыть без чёрного окна: сервер уже работает — только страница; нет — сервер скрыто, журнал в сервер.log.
Сервер сам выключается через 15 минут после закрытия страницы (--idle-exit). Посмотреть ход в окне: python serve.py."""
import os
import runpy
import socket
import sys
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = 8781
try:
    socket.create_connection(("127.0.0.1", PORT), timeout=1).close()
    webbrowser.open(f"http://127.0.0.1:{PORT}")  # второй щелчок — не второй сервер
except OSError:
    log = ROOT / "data" / "сервер.log"
    log.parent.mkdir(exist_ok=True)
    mode = "w" if not log.exists() or log.stat().st_size > 1_000_000 else "a"
    sys.stdout = sys.stderr = open(log, mode, encoding="utf-8", buffering=1)
    os.chdir(ROOT)
    sys.path.insert(0, str(ROOT))
    sys.argv = [str(ROOT / "serve.py"), "--idle-exit"]
    runpy.run_path(str(ROOT / "serve.py"), run_name="__main__")
