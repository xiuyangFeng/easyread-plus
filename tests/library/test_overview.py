"""全部笔记、阅读统计、对比表、阅读时长、库内全文搜索、全库备份。  python -m unittest tests.library.test_overview"""
import shutil
import tempfile
import unittest
from pathlib import Path

import zipfile

from easyread.library import backup, overview
from easyread.library.library import Library
from easyread.library.store import Workspace, write_json_atomic


def paper(title, refs=(), arxiv=""):
    return {"meta": {"title_en": title, "title_zh": title + "（中）", "arxiv": arxiv},
            "blocks": [{"id": "h1", "type": "heading", "page": 1, "num": "2", "zh": "2 方法"},
                       {"id": "p1", "type": "para", "page": 3, "zh": "正文", "en": "text"}],
            "references": [{"id": str(i + 1), "text": t} for i, t in enumerate(refs)], "glossary": []}


def make_lib() -> Path:
    root = Path(tempfile.mkdtemp(prefix="easyread-ov-test-"))
    papers = {
        "aaaa1111": paper("Physics-informed graph neural networks for flow field estimation in carotid arteries"),
        "bbbb2222": paper("Geometry-Guided Graph Encoding Network ($G^3e$-Net) for Haemodynamics", refs=[
            "Suk, J., Brune, C., 2024. Physics-informed graph neural networks for flow field estimation in carotid arteries. arXiv.",
            "Lu, L., 2021. Learning nonlinear operators via DeepONet. Nat. Mach. Intell.",
        ]),
        "cccc3333": paper("DeepONet", arxiv="arXiv:1910.03193v3"),  # 标题太短，只能靠 arXiv 编号认
        "dddd4444": paper("A survey", refs=["Somebody. Geometry guided graph encoding network (G3e-Net) for haemodynamics. MedIA 2026.",
                                            "Lu, L. et al. DeepONet. arXiv:1910.03193 (2019)."]),
    }
    for pid, p in papers.items():
        d = root / pid
        d.mkdir()
        write_json_atomic(d / "paper.json", p)
        write_json_atomic(d / "item.json", {"added": "2026-01-01T00:00:00", "tags": ["血流"] if pid == "aaaa1111" else [], "status": "unread"})
    write_json_atomic(root / "bbbb2222" / "reader.json", {"notes": {
        "n1": {"id": "n1", "kind": "highlight", "color": "pink", "quote": "一句话", "anchor": "p1", "created": "2026-10-20T10:00:00+08:00", "updated": "2026-10-20T10:00:00+08:00"},
        "n2": {"id": "n2", "kind": "note", "body": "删掉的", "anchor": "p1", "deleted": True, "created": "2026-10-21T10:00:00+08:00"},
        "n3": {"id": "n3", "kind": "question", "body": "为什么？", "anchor": "p1", "created": "2026-10-22T10:00:00+08:00", "updated": "2026-10-22T10:00:00+08:00"},
    }, "paper_note": {"body": "整篇感想", "at": "2026-10-23T10:00:00+08:00"}})
    write_json_atomic(root / "bbbb2222" / "gist.json", {"story": "先问题后方法", "claims": [{"id": "c1", "kind": "主结论", "claim": "更准", "support": []}], "blocks": {}})
    return root


class OverviewTest(unittest.TestCase):
    def setUp(self):
        self.root = make_lib()
        self.addCleanup(shutil.rmtree, self.root, ignore_errors=True)
        self.lib = Library(self.root)

    def test_notes_skip_deleted_and_include_paper_note(self):
        d = overview.notes(self.lib)
        kinds = [n["kind"] for n in d["notes"]]
        self.assertEqual(kinds, ["paper", "question", "highlight"])  # 最近改的在前
        hl = d["notes"][-1]
        self.assertEqual((hl["section"], hl["page"], hl["color"]), ("2 方法", 3, "pink"))  # 标题自带编号时不重复
        self.assertEqual(d["papers"]["bbbb2222"]["title_en"][:8], "Geometry")

    def test_read_time_and_stats(self):
        ws = Workspace(self.root / "aaaa1111")
        ws.add_read_time(40, "2026-10-25")
        ws.add_read_time(5000, "2026-10-26")  # 单次最多记 600 秒
        r = ws.load("item")["read"]
        self.assertEqual((r["total"], r["days"]), (640, {"2026-10-25": 40, "2026-10-26": 600}))
        with self.assertRaises(ValueError):
            ws.add_read_time(10, "昨天")
        ws.patch_item({"status": "done"})
        s = overview.stats(self.lib)
        self.assertEqual(s["total_sec"], 640)
        self.assertEqual(s["top"][0]["pid"], "aaaa1111")
        self.assertTrue(s["done"][0]["at"])
        self.assertEqual(s["notes_days"], {"2026-10-20": 1, "2026-10-22": 1})
        self.assertEqual(self.lib.summary(ws)["read_sec"], 640)

    def test_compare_rows(self):
        rows = overview.compare(self.lib, ["bbbb2222", "nope", "aaaa1111"])
        self.assertEqual([r["id"] for r in rows], ["bbbb2222", "aaaa1111"])
        self.assertEqual((rows[0]["story"], rows[0]["claims"][0]["claim"], rows[0]["paper_note"]), ("先问题后方法", "更准", "整篇感想"))
        self.assertFalse(rows[1]["has_gist"])


def make_search_lib() -> Path:
    root = Path(tempfile.mkdtemp(prefix="easyread-lib-test-"))
    paper = {
        "meta": {"title_zh": "图网络血流动力学预测", "title_en": "Graph Networks for Haemodynamics", "year": "2025"},
        "blocks": [
            {"id": "h1", "type": "heading", "page": 1, "num": "2.1", "zh": "方法", "en": "Methods"},
            {"id": "p1", "type": "para", "page": 1, "zh": "我们用**图神经网络**预测动脉瘤的壁面剪切应力。", "en": "We use graph neural networks to predict wall shear stress."},
            {"id": "p2", "type": "para", "page": 2, "zh": "这一段讲的是插值和中心线。", "en": "This paragraph talks about interpolation and centerlines."},
            {"id": "fig1", "type": "figure", "page": 2, "caption_zh": "图 1：模型架构。", "caption_en": "Fig. 1: Architecture."},
        ],
        "glossary": [], "references": [],
    }
    for name, extra in (("paperone", {}), ("papertwo", {})):
        d = root / name
        d.mkdir()
        write_json_atomic(d / "paper.json", dict(paper))
        write_json_atomic(d / "reader.json", {"schema": 2, "rev": 0, "edits": {"p1": {"zh": "我们用**图注意力网络**预测动脉瘤的壁面剪切应力（我改过）。", "at": "2026-01-01T00:00:00"}}, "notes": {}, "paper_note": {"body": "整篇的感悟：中心线很重要。", "at": ""}, "progress": {}})
        write_json_atomic(d / "item.json", {"added": "2026-01-01T00:00:00", "tags": [], "status": "unread", "starred": False})
        (d / "pages").mkdir()
        (d / "pages" / "page-001.webp").write_bytes(b"fake")
        (d / "source.pdf").write_bytes(b"%PDF-fake")
    (root / ".trash").mkdir()
    return root


class LibrarySearchTest(unittest.TestCase):
    def setUp(self):
        self.root = make_search_lib()
        self.addCleanup(shutil.rmtree, self.root, ignore_errors=True)

    def test_finds_translated_text_with_edit_override(self):
        rs = overview.search(Library(self.root), "注意力网络")
        self.assertEqual(len(rs), 2)  # 两篇论文里 p1 都用了“我的修改”
        self.assertEqual(rs[0]["block"], "p1")
        self.assertEqual(rs[0]["where"], "译文")
        self.assertIn("图注意力网络", rs[0]["snippet"])

    def test_finds_english_and_caption(self):
        rs = overview.search(Library(self.root), "centerline")
        self.assertEqual(len(rs), 2)
        self.assertEqual(rs[0]["where"], "原文")
        rs = overview.search(Library(self.root), "architecture")
        self.assertEqual(rs[0]["block"], "fig1#caption")

    def test_finds_notes_and_short_query_returns_empty(self):
        rs = overview.search(Library(self.root), "中心线很重要")
        self.assertEqual(len(rs), 2)
        self.assertEqual(rs[0]["where"], "论文笔记")
        self.assertEqual(overview.search(Library(self.root), "中"), [])

    def test_per_paper_limit(self):
        rs = overview.search(Library(self.root), "的")  # 常见字，每篇最多 8 条
        self.assertLessEqual(len(rs), 16)


class LibraryBackupTest(unittest.TestCase):
    def setUp(self):
        self.root = make_search_lib()
        self.addCleanup(shutil.rmtree, self.root, ignore_errors=True)

    def test_backup_contains_data_but_not_regen_dirs(self):
        out = backup.backup(self.root, self.root / ".backup.zip")
        with zipfile.ZipFile(out) as z:
            names = set(z.namelist())
        self.assertIn(Path("paperone") / "paper.json", {Path(n) for n in names})
        self.assertTrue(any(n.endswith("source.pdf") for n in names))
        self.assertFalse(any("pages/" in n for n in names))  # 原页图可再生，不进备份
        self.assertFalse(any(".trash" in n for n in names))
        out.unlink()


    def test_backup_keeps_web_snapshot(self):
        (self.root / "paperone" / "source.html").write_text("<p>web</p>", encoding="utf-8")
        (self.root / "paperone" / "x-离线版.html").write_text("<p>export</p>", encoding="utf-8")
        out = backup.backup(self.root, self.root / ".backup.zip")
        with zipfile.ZipFile(out) as z:
            names = {Path(n) for n in z.namelist()}
        self.assertIn(Path("paperone") / "source.html", names)
        self.assertNotIn(Path("paperone") / "x-离线版.html", names)
        out.unlink()


if __name__ == "__main__":
    unittest.main()
