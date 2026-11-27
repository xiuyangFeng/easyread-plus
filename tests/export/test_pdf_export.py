"""导出重排的译文 PDF（export/pdf.py）：文件名、页面数据里的 pdf 字段、不带已译页的原页图、找不到浏览器时的报错，
以及本机有 Chrome / Edge 时真的打印一份。  python -m unittest tests.export.test_pdf_export"""
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from urllib.parse import urlparse
from urllib.request import url2pathname

from PIL import Image

from easyread.export import pdf
from easyread.library.store import Workspace, write_json_atomic


def make_ws() -> Workspace:
    root = Path(tempfile.mkdtemp(prefix="easyread-pdf-test-"))
    (root / "pages").mkdir()
    Image.new("RGB", (60, 80), (255, 255, 255)).save(root / "pages" / "page-001.webp", "WEBP")
    Image.new("RGB", (60, 80), (200, 200, 200)).save(root / "pages" / "page-002.webp", "WEBP")
    write_json_atomic(root / "paper.json", {
        "meta": {"title_en": "A Test", "title_zh": "一篇测试论文：标题/示例", "page_count": 2,
                 "pages": [{"n": 1, "w": 600, "h": 800, "img": "pages/page-001.webp"}, {"n": 2, "w": 600, "h": 800, "img": "pages/page-002.webp"}]},
        "translation": {"done_pages": [1]},
        "blocks": [{"id": "p1", "type": "para", "page": 1, "en": "This is the opening paragraph.", "zh": "这是开篇段落。"}],
    })
    write_json_atomic(root / "reader.json", {"schema": 2, "rev": 1, "edits": {}, "notes": {},
                                              "paper_note": {"body": "整篇感想", "at": ""}, "progress": {}})
    return Workspace(root)


class PdfExportTest(unittest.TestCase):
    def setUp(self):
        self.ws = make_ws()
        self.addCleanup(shutil.rmtree, self.ws.root, ignore_errors=True)

    def test_filenames(self):
        self.assertEqual(pdf.pdf_filename(self.ws, "zh", False), "一篇测试论文：标题示例-译文.pdf")
        self.assertEqual(pdf.pdf_filename(self.ws, "bi", True), "一篇测试论文：标题示例-中英对照-含批注.pdf")

    def test_page_carries_pdf_flag_and_skips_translated_page_images(self):
        seen = {}

        def fake_run(cmd, **kw):
            page = Path(url2pathname(urlparse(cmd[-1]).path))  # Windows 上是 file:///C:/…
            html = page.read_text(encoding="utf-8")
            seen["data"] = json.loads(html.split('<script id="pr-data" type="application/json">', 1)[1].split("</script>", 1)[0].replace("\\u003c", "<"))
            target = Path(next(a for a in cmd if a.startswith("--print-to-pdf=")).split("=", 1)[1])
            target.write_bytes(b"%PDF-1.4 fake")
            return mock.Mock(stdout="", stderr="")
        with mock.patch.object(pdf.subprocess, "run", fake_run):
            out = pdf.build_pdf(self.ws, self.ws.root / "x.pdf", mode="bi", notes=True, browser="/bin/true")
        self.assertEqual(out.read_bytes(), b"%PDF-1.4 fake")
        self.assertEqual(seen["data"]["pdf"], {"mode": "bi", "notes": True})
        self.assertEqual(list(seen["data"]["images"]), ["pages/page-002.webp"])  # 已译的第 1 页不带原页图，没译的第 2 页要用

    def test_no_browser_is_a_clear_error(self):
        with mock.patch.object(pdf, "find_browser", return_value=None):
            with self.assertRaisesRegex(RuntimeError, "Chrome"):
                pdf.build_pdf(self.ws)

    @unittest.skipUnless(pdf.find_browser(), "本机没有 Chrome / Edge")
    def test_real_browser_prints_a_pdf(self):
        out = pdf.build_pdf(self.ws, self.ws.root / "real.pdf", mode="zh", notes=True)
        data = out.read_bytes()
        self.assertTrue(data.startswith(b"%PDF"))
        self.assertGreater(len(data), 2000)


if __name__ == "__main__":
    unittest.main()
