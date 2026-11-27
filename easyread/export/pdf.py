"""导出重排的译文 PDF（EasyRead Plus）：把阅读页打成单文件 HTML（export/build.py），用本机的 Chrome / Edge 无头打印成 A4 PDF。

和原页排版的 BabelDOC 导出不同，这里是阅读页的排版：宋体正文、KaTeX 公式、三线表、裁好的插图、参考文献，
不再调用模型、不花额度。mode="zh" 只有译文，"bi" 每段译文下附原文；notes=True 带上笔记、划线、AI 批注和论文笔记。
页面那边由 web/js/reader/print-pdf.js 按页面数据里的 pdf 字段切成打印排版。本机没有 Chromium 内核浏览器时报错，
阅读页会退回浏览器自己的“打印 → 另存为 PDF”。
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from ..app.i18n import tr
from ..library.store import Workspace
from .build import build

TIMEOUT = 120


def find_browser() -> str | None:
    """本机可以无头打印 PDF 的 Chromium 内核浏览器（Chrome / Edge / Chromium / Brave）；EASYREAD_BROWSER 或 CHROME_PATH 可以指定。"""
    for key in ("EASYREAD_BROWSER", "CHROME_PATH"):
        val = os.environ.get(key)
        if val and Path(val).is_file():
            return val
    for cmd in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "microsoft-edge-stable", "brave-browser"):
        found = shutil.which(cmd)
        if found:
            return found
    candidates: list[Path] = []
    if sys.platform == "darwin":
        for base in (Path("/Applications"), Path.home() / "Applications"):
            candidates += [base / "Google Chrome.app/Contents/MacOS/Google Chrome", base / "Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                           base / "Chromium.app/Contents/MacOS/Chromium", base / "Brave Browser.app/Contents/MacOS/Brave Browser"]
    elif sys.platform.startswith("win"):
        local = Path(os.environ.get("LOCALAPPDATA", "C:/Users/Default/AppData/Local"))
        for base in (Path(os.environ.get("PROGRAMFILES", "C:/Program Files")), Path(os.environ.get("PROGRAMFILES(X86)", "C:/Program Files (x86)")), local):
            candidates += [base / "Google/Chrome/Application/chrome.exe", base / "Microsoft/Edge/Application/msedge.exe"]
    return next((str(c) for c in candidates if c.is_file()), None)


def _stem(ws: Workspace) -> str:
    meta = dict((ws.load("paper") or {}).get("meta") or {})
    meta.update({k: v for k, v in ((ws.load("item") or {}).get("meta_override") or {}).items() if v})
    raw = meta.get("short_zh") or meta.get("title_zh") or meta.get("title_en") or ws.id
    return re.sub(r'[\\/:*?"<>|]', "", str(raw)).strip()[:80] or ws.id


def pdf_filename(ws: Workspace, mode: str = "zh", notes: bool = False) -> str:
    suffix = tr("中英对照") if mode == "bi" else tr("译文")
    if notes:
        suffix += tr("-含批注")
    return f"{_stem(ws)}-{suffix}.pdf"


def build_pdf(ws: Workspace, out: Path | None = None, mode: str = "zh", notes: bool = False, browser: str | None = None) -> Path:
    mode = "bi" if mode == "bi" else "zh"
    browser = browser or find_browser()
    if not browser:
        raise RuntimeError(tr("本机没有找到 Chrome 或 Edge，没法直接生成 PDF；可以在阅读页用“导出译文 PDF”，交给浏览器打印另存为 PDF。"))
    out = Path(out or ws.root / pdf_filename(ws, mode, notes)).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    has_blocks = bool((ws.load("paper") or {}).get("blocks"))
    with tempfile.TemporaryDirectory(prefix="easyread-pdf-") as tmp:
        page = build(ws, out=Path(tmp) / "export.html", extra={"pdf": {"mode": mode, "notes": bool(notes)}}, page_images=not has_blocks)
        target = Path(tmp) / "out.pdf"
        cmd = [browser, "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--no-pdf-header-footer",
               "--run-all-compositor-stages-before-draw", "--virtual-time-budget=20000",
               f"--user-data-dir={Path(tmp) / 'profile'}", f"--print-to-pdf={target}", page.resolve().as_uri()]
        if sys.platform.startswith("linux") and hasattr(os, "geteuid") and os.geteuid() == 0:
            cmd.insert(1, "--no-sandbox")
        try:
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            raise RuntimeError(tr("浏览器生成 PDF 超时")) from None
        if not target.is_file() or target.stat().st_size == 0:
            err = (res.stderr or res.stdout or "").strip()[-400:]
            raise RuntimeError(tr("生成 PDF 失败：{err}", err=err or tr("浏览器没有输出文件")))
        shutil.move(str(target), out)
    return out
