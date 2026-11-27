"""全库备份：把文献库打成 zip（不含可再生的原页图和缓存），文献库页“设置 → 文献库”里下载。"""
from __future__ import annotations

import zipfile
from pathlib import Path

_SKIP_DIRS = {"pages", "extract", "history", ".trash"}  # 原页大图和抽文字缓存都可以重新生成
_KEEP_HTML = {"source.html"}  # 网页文章的快照要留；别的 .html 是导出的离线版，可以重新导出


def backup(root: Path, out: Path) -> Path:
    """把文献库打成 zip（不含可再生的原页图和缓存），返回 zip 路径。"""
    root = Path(root)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for d in sorted(root.iterdir()):
            if not d.is_dir() or d.name.startswith("."):
                continue
            for f in sorted(d.rglob("*")):
                if not f.is_file() or f.name.startswith(".") or (f.suffix.lower() == ".html" and f.name not in _KEEP_HTML):
                    continue
                rel = f.relative_to(root)
                if len(rel.parts) > 1 and rel.parts[1] in _SKIP_DIRS:
                    continue
                z.write(f, rel)
    return out
