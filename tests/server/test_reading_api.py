"""阅读时长、改主旨、全文搜索、全部笔记、阅读统计、对比表、全库备份的接口，以及令牌不对时不留下没读的请求体。
python -m unittest tests.server.test_reading_api"""
import http.client
import io
import json
import os
import tempfile
import threading
import unittest
import zipfile
from http.server import ThreadingHTTPServer
from pathlib import Path

from easyread.app import config
from easyread.library.store import write_json_atomic
from easyread.server import server

TEXT = "这是一段足够长的正文译文，用来测试段落主旨的接口和全文搜索能不能找到关键词。"


class ReadingApiTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        for pid in ("paperaaa", "paperbbb"):
            d = root / pid
            d.mkdir()
            write_json_atomic(d / "paper.json", {"meta": {"title_zh": "论文 " + pid, "pages": []}, "blocks": [
                {"id": "s1", "type": "heading", "level": 1, "page": 1, "num": "1", "zh": "引言"},
                {"id": "p1", "type": "para", "page": 1, "zh": TEXT, "en": "A long enough paragraph about gradients."}]})
            write_json_atomic(d / "item.json", {"added": "2026-01-01T00:00:00", "tags": [], "status": "unread"})
        old_env, old_app = os.environ.get("EASYREAD_LIBRARY"), getattr(server.Handler, "app", None)
        os.environ["EASYREAD_LIBRARY"] = self.tmp.name

        def restore():
            server.Handler.app = old_app
            if old_env is None:
                os.environ.pop("EASYREAD_LIBRARY", None)
            else:
                os.environ["EASYREAD_LIBRARY"] = old_env
        self.addCleanup(restore)
        server.Handler.app = self.app = server.App(config.load())
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.addCleanup(self.httpd.server_close)
        self.addCleanup(self.httpd.shutdown)
        self.conn = http.client.HTTPConnection("127.0.0.1", self.httpd.server_address[1], timeout=5)
        self.addCleanup(self.conn.close)

    def call(self, method, path, body=None, token=None):
        data = json.dumps(body).encode() if body is not None else None
        headers = {"Content-Type": "application/json"}
        if method == "POST":
            headers["X-Token"] = self.app.token if token is None else token
        self.conn.request(method, path, body=data, headers=headers)
        r = self.conn.getresponse()
        raw = r.read()
        return r.status, raw, r

    def test_read_time_shows_in_library_and_stats(self):
        status, raw, _ = self.call("POST", "/api/p/paperaaa/readtime", {"sec": 45, "day": "2026-11-20"})
        self.assertEqual(status, 200, raw)
        self.assertEqual(json.loads(raw)["total"], 45)
        status, raw, _ = self.call("POST", "/api/p/paperaaa/readtime", {"sec": 10, "day": "昨天"})
        self.assertEqual(status, 400)
        items = {i["id"]: i for i in json.loads(self.call("GET", "/api/library")[1])["items"]}
        self.assertEqual((items["paperaaa"]["read_sec"], items["paperaaa"]["read_days"]), (45, 1))
        stats = json.loads(self.call("GET", "/api/stats")[1])
        self.assertEqual(stats["days"], {"2026-11-20": 45})
        self.assertEqual(stats["top"][0]["pid"], "paperaaa")

    def test_gist_edit_is_stored_and_versioned(self):
        status, raw, _ = self.call("POST", "/api/p/paperaaa/gist-edit", {"block": "p1", "gist": "我写的主旨", "role": "问题"})
        self.assertEqual(status, 200, raw)
        res = json.loads(raw)
        self.assertEqual((res["entry"]["gist"], res["entry"]["by"]), ("我写的主旨", "me"))
        self.assertIn("gist", res["versions"])
        state = json.loads(self.call("GET", "/api/p/paperaaa/state")[1])
        self.assertEqual(state["gist"]["blocks"]["p1"]["gist"], "我写的主旨")
        part = json.loads(self.call("GET", "/api/p/paperaaa/part/gist")[1])
        self.assertEqual(part["version"], state["versions"]["gist"])
        status, raw, _ = self.call("POST", "/api/p/paperaaa/gist", {"mode": "nope"})
        self.assertEqual(status, 400)

    def test_search_compare_notes_and_backup(self):
        status, raw, _ = self.call("GET", "/api/search?q=%E5%85%B3%E9%94%AE%E8%AF%8D")
        self.assertEqual(status, 200)
        hits = json.loads(raw)["results"]
        self.assertEqual({h["id"] for h in hits}, {"paperaaa", "paperbbb"})
        self.assertEqual(hits[0]["block"], "p1")
        rows = json.loads(self.call("GET", "/api/compare?ids=paperbbb,paperaaa,nope")[1])["rows"]
        self.assertEqual([r["id"] for r in rows], ["paperbbb", "paperaaa"])
        self.assertEqual(json.loads(self.call("GET", "/api/notes")[1])["notes"], [])
        status, raw, r = self.call("GET", "/api/backup")
        self.assertEqual((status, r.getheader("Content-Type")), (200, "application/zip"))
        self.assertIn('filename="export.zip"', r.getheader("Content-Disposition"))
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            self.assertIn("paperaaa/paper.json", z.namelist())

    def test_bad_token_closes_connection_instead_of_leaving_the_body(self):
        """令牌过期的写请求被拒时，没读的请求体不能留在连接里被当成下一个请求（以前会多回一个 400，弄坏下一个请求）。"""
        import socket
        body = json.dumps({"sec": 30, "day": "2026-11-20"})
        req = ("POST /api/p/paperaaa/readtime HTTP/1.1\r\nHost: x\r\nX-Token: stale\r\nContent-Type: application/json\r\n"
               f"Content-Length: {len(body)}\r\n\r\n{body}GET /api/version HTTP/1.1\r\nHost: x\r\n\r\n")
        with socket.create_connection(("127.0.0.1", self.httpd.server_address[1]), timeout=5) as s:
            s.sendall(req.encode())
            data = b""
            while chunk := s.recv(65536):
                data += chunk
        self.assertTrue(data.startswith(b"HTTP/1.1 403"), data[:80])
        self.assertEqual(data.count(b"HTTP/1.1 "), 1, data)  # 只回了 403，然后关掉连接


if __name__ == "__main__":
    unittest.main()
