"""跨论文的汇总：全部笔记、阅读统计、文献对比表、库内全文搜索。都是现读各篇的 JSON 现算，不另存一份。
某篇的数据文件读不了（DataReadError）就跳过那篇，不影响别的论文。"""
from __future__ import annotations

from collections import Counter

from ..app.i18n import tr
from .store import DataReadError, Workspace


def meta_of(ws) -> dict:
    meta = dict((ws.load("paper") or {}).get("meta") or {})
    meta.update({k: v for k, v in ((ws.load("item") or {}).get("meta_override") or {}).items() if v})
    return meta


def _readable(lib):
    """逐篇给出能读的论文。"""
    for ws in lib.all():
        try:
            ws.load("paper"), ws.load("item"), ws.load("reader")
        except DataReadError:
            continue
        yield ws


def _sections(paper: dict, edits: dict) -> tuple[dict, dict]:
    """块 id → 所在章节标题、所在页。"""
    sec, page, cur = {}, {}, ""
    for b in paper.get("blocks") or []:
        bid = b.get("id")
        if not bid:
            continue
        if b.get("type") in ("heading", "references"):
            e = edits.get(bid) or {}
            zh = e.get("zh") if e.get("zh") is not None else b.get("zh")
            text, num = (zh or b.get("en") or "").strip(), (b.get("num") or "").strip()
            cur = text if not num or text.startswith(num) else num + " " + text  # 有的译文标题自己带了编号
        sec[bid] = cur
        page[bid] = b.get("page")
    return sec, page


def _paper_info(ws, meta: dict, item: dict) -> dict:
    return {"title": meta.get("title_zh") or meta.get("title_en") or tr("（未命名）"), "title_en": meta.get("title_en", ""),
            "short": meta.get("short_zh", ""), "tags": item.get("tags") or [], "status": item.get("status", "unread"),
            "year": meta.get("year") or "", "authors": meta.get("authors", "")}


def notes(lib) -> dict:
    """全部论文的划线、笔记、问题和论文笔记。{"notes": [...], "papers": {id: 标题等}}"""
    out, papers = [], {}
    for ws in _readable(lib):
        paper = ws.load("paper") or {}
        reader = ws.load("reader") or {}
        item = ws.load("item") or {}
        papers[ws.id] = _paper_info(ws, meta_of(ws), item)
        sec, page = _sections(paper, reader.get("edits") or {})
        replied = {e.get("reply_to") for e in (ws.load("discussion") or {}).get("entries", []) if e.get("reply_to")}
        for n in (reader.get("notes") or {}).values():
            if n.get("deleted") or not (n.get("quote") or n.get("body")):
                continue
            anchor = n.get("anchor") or "head"
            out.append({"pid": ws.id, "id": n.get("id"), "kind": n.get("kind") or "note", "color": n.get("color") or "",
                        "style": n.get("style") or "", "quote": n.get("quote") or "", "body": n.get("body") or "",
                        "anchor": anchor, "page": page.get(anchor), "section": sec.get(anchor, ""),
                        "created": n.get("created") or "", "updated": n.get("updated") or n.get("created") or "",
                        "answered": n.get("id") in replied})
        pn = reader.get("paper_note") or {}
        if (pn.get("body") or "").strip():
            out.append({"pid": ws.id, "id": "paper-note", "kind": "paper", "color": "", "style": "", "quote": "",
                        "body": pn["body"], "anchor": "head", "page": None, "section": "", "created": pn.get("at") or "",
                        "updated": pn.get("at") or "", "answered": False})
    out.sort(key=lambda n: n["updated"], reverse=True)
    return {"notes": out, "papers": papers}


def stats(lib) -> dict:
    """阅读统计的原始数据；本周、连续天数这些按读者本地日期在页面上算。"""
    days: Counter = Counter()
    notes_days: Counter = Counter()
    top, done = [], []
    papers = list(_readable(lib))
    for ws in papers:
        item = ws.load("item") or {}
        info = _paper_info(ws, meta_of(ws), item)
        read = item.get("read") or {}
        for d, s in (read.get("days") or {}).items():
            days[d] += int(s or 0)
        if read.get("total"):
            top.append({"pid": ws.id, "title": info["title"], "sec": int(read["total"]),
                        "days": len(read.get("days") or {}), "last": max((read.get("days") or {"": 0}).keys())})
        if item.get("status") == "done":
            done.append({"pid": ws.id, "title": info["title"], "at": item.get("done_at") or ""})
        for n in ((ws.load("reader") or {}).get("notes") or {}).values():
            if not n.get("deleted") and n.get("created"):
                notes_days[n["created"][:10]] += 1
    top.sort(key=lambda x: x["sec"], reverse=True)
    done.sort(key=lambda x: x["at"], reverse=True)
    return {"days": dict(days), "notes_days": dict(notes_days), "top": top[:10], "done": done,
            "total_sec": sum(days.values()), "papers": len(papers)}


def compare(lib, ids: list[str]) -> list[dict]:
    """文献对比表的一行一篇：基本信息 + 脉络里的故事线和核心论点 + 我的论文笔记。"""
    rows = []
    for pid in ids[:40]:
        ws = lib.ws(pid)
        if not ws:
            continue
        try:
            s = lib.summary(ws)
            gist = ws.load("gist") or {}
            reader = ws.load("reader") or {}
        except DataReadError:
            continue
        rows.append({
            **{k: s.get(k) for k in ("id", "title_zh", "title_en", "authors", "year", "venue", "arxiv", "url", "status",
                                     "progress", "notes", "highlights", "abstract", "tags")},
            "story": gist.get("story") or "",
            "claims": [{"kind": c.get("kind", ""), "claim": c.get("claim", ""), "weak": c.get("weak", "")}
                       for c in (gist.get("claims") or [])[:6] if c.get("claim")],
            "has_gist": bool(gist.get("story") or gist.get("blocks")),
            "paper_note": ((reader.get("paper_note") or {}).get("body") or "").strip(),
        })
    return rows


# ---------- 跨论文全文搜索 ----------

_PER_PAPER = 8  # 每篇最多返回的命中数，防止一篇论文刷屏


def _search_texts(ws: Workspace) -> list[tuple]:
    """一篇论文里可搜索的文字：(block_id, 页码, 章节, 位置说明, 文字)。译文优先取“我的修改”。"""
    paper = ws.load("paper") or {}
    reader = ws.load("reader") or {}
    edits = reader.get("edits", {})
    section = ""
    out: list[tuple] = []

    def zh_of(key: str, fallback: str) -> str:
        e = edits.get(key)
        return (e.get("zh") if e and e.get("zh") is not None else "") or fallback or ""

    for b in paper.get("blocks", []):
        bid, page = b.get("id"), b.get("page")
        if not bid:
            continue
        if b.get("type") in ("heading", "references"):
            section = ((b.get("num") or "") + " " + zh_of(bid or "", b.get("zh") or "")).strip()
            out.append((bid, page, section, tr("标题"), zh_of(bid or "", b.get("zh") or "")))
        elif b.get("type") in ("para", "note"):
            out.append((bid, page, section, tr("译文"), zh_of(bid, b.get("zh") or "")))
            if b.get("en"):
                out.append((bid, page, section, tr("原文"), b["en"]))
        elif b.get("type") == "list":
            for i, it in enumerate(b.get("items", [])):
                out.append((f"{bid}#{i}", page, section, tr("译文"), zh_of(f"{bid}#{i}", it.get("zh") or "")))
                if it.get("en"):
                    out.append((f"{bid}#{i}", page, section, tr("原文"), it["en"]))
        elif b.get("type") in ("figure", "table"):
            out.append((f"{bid}#caption", page, section, tr("题注"), zh_of(f"{bid}#caption", b.get("caption_zh") or "")))
            if b.get("caption_en"):
                out.append((f"{bid}#caption", page, section, tr("题注"), b["caption_en"]))
    note = (reader.get("paper_note") or {}).get("body") or ""
    if note:
        out.append(("head", 1, "", tr("论文笔记"), note))
    for n in reader.get("notes", {}).values():
        if n.get("deleted"):
            continue
        body = n.get("body") or n.get("quote") or ""
        if body:
            out.append((n.get("anchor") or "head", n.get("page"), section, tr("笔记"), body))
    return out


def search(lib, q: str, limit: int = 40) -> list[dict]:
    """在整篇文献库里搜译文 / 原文 / 笔记，返回 {论文, 块 id, 章节, 片段}，前端高亮后可点击跳回原段。"""
    q = (q or "").strip()
    if len(q) < 2:
        return []
    ql = q.lower()
    results: list[dict] = []
    for ws in _readable(lib):
        meta = meta_of(ws)
        title = meta.get("title_zh") or meta.get("title_en") or tr("（未命名）")
        found = 0
        for bid, page, section, where, text in _search_texts(ws):
            if not text or found >= _PER_PAPER or len(results) >= limit:
                continue
            pos = text.lower().find(ql)
            if pos < 0:
                continue
            start = max(0, pos - 30)
            end = min(len(text), pos + len(q) + 40)
            snippet = ("…" if start else "") + text[start:end] + ("…" if end < len(text) else "")
            results.append({"id": ws.id, "title": title, "block": bid, "page": page, "section": section,
                            "where": where, "snippet": snippet})
            found += 1
        if len(results) >= limit:
            break
    return results
