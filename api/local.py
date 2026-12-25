"""Runs the Lambda on your computer: python api/local.py, then open http://localhost:8000

It serves /api/* and, after `npm run build` in web/, the game itself. Not part of the deployed zip.
The questions come from data/questions.json, so it needs no AWS. Set TABLE_NAME to use a real table instead.
"""

import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).parent.parent
if "TABLE_NAME" not in os.environ:
    items = json.loads((ROOT / "data" / "questions.json").read_text(encoding="utf-8"))
    sys.modules["lib.db"] = SimpleNamespace(table=SimpleNamespace(scan=lambda: {"Items": items}))

from handler import handler  # noqa: E402  (after the stand-in above)

SITE = ROOT / "web" / "dist"
PORT = 8000


class Local(SimpleHTTPRequestHandler):
    def api(self):
        length = int(self.headers.get("content-length") or 0)
        event = {
            "requestContext": {"http": {"method": self.command}},
            "rawPath": self.path.split("?")[0],
            "body": self.rfile.read(length).decode("utf-8"),
        }
        response = handler(event, None)
        body = response["body"].encode("utf-8")
        self.send_response(response["statusCode"])
        for name, value in response["headers"].items():
            self.send_header(name, value)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith("/api/"):
            self.api()
        else:
            super().do_GET()

    def do_POST(self):
        self.api()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print(
        f"http://localhost:{PORT}"
        + ("" if SITE.exists() else "  (API only: run `npm run build` in web/ for the game)")
    )
    ThreadingHTTPServer(("127.0.0.1", PORT), partial(Local, directory=str(SITE))).serve_forever()
