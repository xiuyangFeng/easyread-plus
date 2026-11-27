/* 文献库右侧详情：元数据编辑、分类、状态、翻译任务、引用、删除。 */
(function (PR) {
  "use strict";
  const L = PR.lib;

  function citeKey(i) {
    const last = (i.authors || "anon").split(",")[0].trim().split(/\s+/).pop().replace(/[^A-Za-z]/g, "").toLowerCase() || "anon";
    const word = (i.title_en || "paper").split(/\s+/).find((w) => w.length > 3) || "paper";
    return last + (i.year || "") + word.replace(/[^A-Za-z]/g, "").toLowerCase();
  }
  PR.cite = function (i, style) {
    const authors = (i.authors || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (style === "bibtex") {
      const arx = (i.arxiv || "").replace(/^arXiv:/i, "").split(/\s/)[0];
      return "@article{" + citeKey(i) + ",\n  title = {" + i.title_en + "},\n  author = {" + authors.join(" and ") + "},\n  year = {" + (i.year || "") + "}" +
        (arx ? ",\n  eprint = {" + arx + "},\n  archivePrefix = {arXiv}" : "") + (i.doi ? ",\n  doi = {" + i.doi + "}" : "") + (i.url ? ",\n  url = {" + i.url + "}" : "") + "\n}";
    }
    if (style === "apa") {
      const apaNames = authors.slice(0, 20).map((a) => { const p = a.split(/\s+/); return p.length > 1 ? p.pop() + ", " + p.map((x) => x[0] + ".").join(" ") : a; });
      const who = apaNames.length > 1 ? apaNames.slice(0, -1).join(", ") + ", & " + apaNames[apaNames.length - 1] : apaNames[0] || "";
      return who + " (" + (i.year || "n.d.") + "). " + i.title_en + ". " + (i.venue || i.arxiv || "") + (i.url ? ". " + i.url : "");
    }
    // GB/T 7714 简式
    const names = authors.slice(0, 3).map((a) => { const p = a.split(/\s+/); return p.length > 1 ? p.pop() + " " + p.map((x) => x[0]).join(" ") : a; });
    return names.join(", ") + (authors.length > 3 ? ", et al" : "") + ". " + i.title_en + "[J/OL]. " + (i.venue || i.arxiv || "") + ", " + (i.year || "") + "." + (i.url ? " " + i.url : "");
  };
  async function copy(text, what) {
    try { await navigator.clipboard.writeText(text); PR.toast("已复制" + what); }
    catch (e) { PR.toast("复制失败，请手动选中"); }
  }


  function jobHtml(i) {
    const j = i.job || {};
    const running = ["queued", "running"].includes(j.state);
    const pct = j.total ? Math.round((j.done / j.total) * 100) : 0;
    let h = '<div class="jobbox">';
    if (running) {
      h += '<div><span class="spin"></span> ' + PR.esc(j.message || "处理中") + (j.total ? "（" + j.done + "/" + j.total + " 页）" : "") + "</div>" +
        '<div class="bar"><i style="width:' + pct + '%"></i></div><div class="row2"><button class="btn sm line" data-d="cancel">取消</button>' +
        '<button class="btn sm" data-d="read">边译边读</button></div>';
    } else {
      const full = i.pages && i.done_pages >= i.pages;
      h += "<div>译文：" + (i.pages ? i.done_pages + " / " + i.pages + " 页" : "尚未处理") + (full ? " · 全文" : "") + "</div>";
      const failed = Object.keys(j.failed || {}).map(Number).sort((a, b) => a - b);
      if (j.state === "error") h += '<div class="err">上次翻译出错：' + PR.esc(j.error || j.message) + "</div>";
      if (j.state === "partial" && failed.length) h += '<div class="err">第 ' + PR.esc(pageList(failed)) + " 页没译成功：" + PR.esc(j.error || "") + "</div>";
      h += '<div class="row2" style="margin-top:8px">' +
        (j.state === "partial" && failed.length ? '<button class="btn sm accent" data-d="retry-failed">重试这 ' + failed.length + " 页</button>" : "") +
        (!full && !(j.state === "partial" && failed.length) ? '<button class="btn sm accent" data-d="translate">' + (i.done_pages ? "继续翻译剩下的页" : "开始翻译") + "</button>" : "") +
        (!full && j.state === "partial" && failed.length && i.pages - i.done_pages > failed.length ? '<button class="btn sm line" data-d="translate">继续翻译剩下的页</button>' : "") +
        (j.state ? '<button class="btn sm" data-d="log">' + PR.icon("log", "sm") + "翻译记录</button>" : "") + "</div>" +
        (L.engine === "none" ? '<div class="hint" style="margin-top:6px">当前没有开启翻译引擎，去设置里选一个。</div>' : "");
    }
    return h + "</div>";
  }

  function pageList(ns) { // [3,4,5,9] → "3–5、9"
    const out = [];
    ns.forEach((n) => { const r = out[out.length - 1]; if (r && n === r[1] + 1) r[1] = n; else out.push([n, n]); });
    return out.map(([a, b]) => (a === b ? a : a + "–" + b)).join("、");
  }

  PR.renderDetail = function () {
    const box = PR.$("#detail");
    if (L.multi.size > 1 && PR.renderBatch) {
      if (box.contains(document.activeElement) && document.activeElement.matches("input")) return;
      return PR.renderBatch(box);
    }
    const i = L.byId(L.selected);
    if (!i) { box.innerHTML = ""; return; }
    if (box.contains(document.activeElement) && document.activeElement.matches("[contenteditable], input")) return; // 正在编辑，不打断
    const thumb = i.thumb ? '<div class="thumb" style="background-image:url(' + i.thumb + ')"></div>' : '<div class="thumb blank">' + PR.icon("pdf") + "</div>";
    const readLabel = i.progress > 0.02 ? "继续阅读 · " + Math.round(i.progress * 100) + "%" : "开始阅读";
    const readTab = L.openNewTab ? L.openNewTab() : true;
    const status = [["unread", "未读"], ["reading", "在读"], ["done", "已读"]].map(([k, l]) =>
      '<button data-status="' + k + '" class="' + ((i.status || "unread") === k ? "on" : "") + '">' + l + "</button>").join("");
    // 分类：全部分类都列出来，点一下放进 / 拿出
    const cats = L.cats().map((c) => '<button class="catchip' + ((i.tags || []).includes(c) ? " on" : "") + '" data-cattoggle="' + PR.esc(c) + '">' + PR.icon((i.tags || []).includes(c) ? "check" : "folder", "sm") + PR.esc(c) + "</button>").join("");
    box.innerHTML = '<div class="detail-head"><span>论文详情</span><button class="detail-close" data-d="close" title="收起（Esc）">' + PR.icon("x", "sm") + "</button></div>" +
      '<div class="detail-inner">' +
      '<div class="cover">' + thumb + '<div class="actions">' +
      '<a class="btn accent" href="/read/' + i.id + '"' + (readTab ? ' target="_blank" rel="noopener"' : "") + ' title="' + (readTab ? "在新标签页打开，文献库留着" : "在当前标签页打开") + '">' + PR.icon("book", "sm") + readLabel + "</a>" +
      '<a class="btn line" href="/p/' + i.id + '/source.pdf" target="_blank" rel="noopener">' + PR.icon("pdf", "sm") + "打开原 PDF</a>" +
      '<button class="btn line" data-d="pdf">' + PR.icon("download", "sm") + "导出中文 PDF</button>" +
      '<div class="act-row"><button class="btn line" data-d="cite" title="复制参考文献格式：GB/T 7714、APA、BibTeX">' + PR.icon("copy", "sm") + "复制引用</button>" +
      '<button class="btn icon line" data-d="star" title="星标（S）" style="color:' + (i.starred ? "#c9a24a" : "") + '">' + PR.icon("star", "sm").replace('class="i sm"', 'class="i sm"' + (i.starred ? ' style="fill:currentColor"' : "")) + "</button>" +
      '<button class="btn icon line" data-d="more" title="更多：导出、打开文件夹、回收站">' + PR.icon("more", "sm") + "</button></div></div></div>" +
      '<div class="title-zh" contenteditable="plaintext-only" data-meta="title_zh" spellcheck="false">' + PR.esc(i.title_zh || "") + "</div>" +
      '<div class="title-en" contenteditable="plaintext-only" data-meta="title_en" lang="en" spellcheck="false">' + PR.esc(i.title_en || "") + "</div>" +
      '<div class="cats">' + cats + '<input id="catInput" placeholder="＋ 新分类" maxlength="30"></div>' +
      '<div class="seg">' + status + "</div>" +
      '<div class="kv"><span>作者</span><span contenteditable="plaintext-only" data-meta="authors">' + PR.esc(i.authors) + "</span>" +
      '<span>年份</span><span contenteditable="plaintext-only" data-meta="year">' + PR.esc(i.year) + "</span>" +
      '<span>出处</span><span contenteditable="plaintext-only" data-meta="venue">' + PR.esc(i.venue || i.arxiv) + "</span>" +
      '<span>链接</span><span contenteditable="plaintext-only" data-meta="url">' + PR.esc(i.url) + "</span>" +
      "<span>添加</span><span>" + PR.esc(PR.relTime(i.added)) + (i.last_opened ? "　·　上次打开 " + PR.esc(PR.relTime(i.last_opened)) : "") + "</span></div>" +
      "<h4>翻译</h4>" + jobHtml(i) +
      (i.read_sec ? '<p class="mine-line">读了 ' + PR.esc(fmtDur(i.read_sec)) + (i.read_days > 1 ? "，分 " + i.read_days + " 天" : "") + "</p>" : "") +
      citesHtml(i) +
      (i.notes + i.highlights + i.open_questions ? '<p class="mine-line">' + [i.notes && i.notes + " 条笔记", i.highlights && i.highlights + " 处划线", i.open_questions && i.open_questions + " 个问题待回答"].filter(Boolean).join(" · ") + "</p>" : "") +
      (i.abstract ? '<h4>摘要</h4><div class="abstract" id="abs">' + PR.esc(i.abstract.replace(/\$([^$]+)\$/g, "$1")) + '</div><button class="linkish" data-d="abs">展开全文</button>' : "") +
      "</div>";
  };

  const fmtDur = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return sec < 60 ? "不到 1 分钟" : h ? h + " 小时" + (m ? " " + m + " 分" : "") : m + " 分钟"; };
  PR.fmtDur = fmtDur;
  /* 库内引用：这篇的参考文献里有库里的哪几篇，库里又有哪几篇引用了它（citegraph.py） */
  function citesHtml(i) {
    const out = L.edges.filter((e) => e.from === i.id && L.byId(e.to)), inn = L.edges.filter((e) => e.to === i.id && L.byId(e.from));
    if (!out.length && !inn.length) return "";
    const item = (id, ref) => { const p = L.byId(id); return '<li><button class="linkish" data-pick="' + id + '">' + PR.esc(p.title_zh || p.title_en) + "</button>" + (ref ? '<span class="dim">参考文献 [' + PR.esc(ref) + "]</span>" : "") + "</li>"; };
    return "<h4>库内引用</h4>" +
      (out.length ? '<div class="cite-grp"><span>它引用了库里的 ' + out.length + " 篇</span><ul>" + out.map((e) => item(e.to, e.ref)).join("") + "</ul></div>" : "") +
      (inn.length ? '<div class="cite-grp"><span>库里有 ' + inn.length + " 篇引用了它</span><ul>" + inn.map((e) => item(e.from)).join("") + "</ul></div>" : "");
  }

  async function saveMeta(el) {
    const i = L.byId(L.selected);
    const key = el.dataset.meta, val = el.textContent.trim();
    if ((i[key] || "") === val) return;
    const override = Object.assign({}, { [key]: val });
    await L.patch(i.id, { meta_override: Object.assign({}, i.meta_override || {}, override) });
  }

  const box = PR.$("#detail");
  box.addEventListener("focusout", (e) => { if (e.target.matches("[data-meta]")) saveMeta(e.target); });
  box.addEventListener("keydown", (e) => {
    if (e.target.matches("[data-meta]") && e.key === "Enter") { e.preventDefault(); e.target.blur(); }
    if (e.target.id === "catInput" && e.key === "Enter") { L.addCat(e.target.value, L.selected); e.target.value = ""; }
  });
  box.addEventListener("click", async (e) => {
    const i = L.byId(L.selected);
    if (!i) return;
    const st = e.target.closest("[data-status]");
    if (st) return L.patch(i.id, { status: st.dataset.status });
    const pick = e.target.closest("[data-pick]");
    if (pick) { L.select(pick.dataset.pick); const r = PR.$('.row[data-id="' + pick.dataset.pick + '"]'); if (r) r.scrollIntoView({ block: "nearest" }); return; }
    const ct = e.target.closest("[data-cattoggle]");
    if (ct) return L.toggleInCat(i.id, ct.dataset.cattoggle);
    const d = e.target.closest("[data-d]");
    if (!d) return;
    const act = d.dataset.d;
    if (act === "close") L.select(null);
    else if (act === "star") L.patch(i.id, { starred: !i.starred });
    else if (act === "read") L.openReader(i.id);
    else if (act === "pdf") PR.openLibPdfExport(i.id);
    else if (act === "abs") { PR.$("#abs").classList.toggle("open"); d.textContent = PR.$("#abs").classList.contains("open") ? "收起" : "展开全文"; }
    else if (act === "cite") PR.menu(d, [
      { label: "GB/T 7714 · 中文论文、学位论文", icon: "copy", fn: () => copy(PR.cite(i, "gb"), " GB/T 7714 引用") },
      { label: "APA · 英文论文常用", icon: "copy", fn: () => copy(PR.cite(i, "apa"), " APA 引用") },
      { label: "BibTeX · LaTeX / Overleaf、Zotero 导入", icon: "copy", fn: () => copy(PR.cite(i, "bibtex"), " BibTeX") },
      "-",
      { label: "标题 + 链接 · 发给别人", icon: "link", fn: () => copy((i.title_zh ? i.title_zh + "（" + i.title_en + "）" : i.title_en) + "\n" + (i.url || ""), "标题和链接") },
    ]);
    else if (act === "more") PR.rowMenu(i.id, d);
    else if (act === "cancel") { await PR.api("/api/p/" + i.id + "/cancel", { method: "POST", body: {} }); L.load(); }
    else if (act === "retry-failed") { await PR.api("/api/p/" + i.id + "/translate", { method: "POST", body: { failed: true } }); PR.toast("正在重试"); L.load(); }
    else if (act === "log") { const r = await PR.api("/api/p/" + i.id + "/log"); PR.showText("翻译记录", r.text); }
    else if (act === "translate") { await PR.api("/api/p/" + i.id + "/translate", { method: "POST", body: {} }); PR.toast("已开始翻译"); L.load(); }
  });
  async function retranslateAll(i) {
    if (!(await PR.confirm({ title: "全部重新翻译？", body: "会消耗模型额度。你改过的译文、笔记都保留。", ok: "重新翻译" }))) return;
    await PR.api("/api/p/" + i.id + "/translate", { method: "POST", body: { pages: "1-" + i.pages } });
    PR.toast("已开始重新翻译"); L.load();
  }

  PR.openLibPdfExport = function (id) {
    const i = L.byId(id);
    if (!i) return;
    const saved = PR.ls.get("easyread-pdf-export", { mode: "zh", notes: false });
    const dlg = PR.$("#textDlg");
    const box = dlg.querySelector(".dialog");
    box.classList.remove("wide");
    const noteCount = (i.notes || 0) + (i.highlights || 0);
    box.innerHTML = "<h2>导出中文 PDF</h2>" +
      '<div class="exp-opts">' +
      '<label><input type="radio" name="libPdfMode" value="zh"' + (saved.mode !== "bi" ? " checked" : "") + ">纯中文译文（推荐）</label>" +
      '<label><input type="radio" name="libPdfMode" value="bi"' + (saved.mode === "bi" ? " checked" : "") + ">中英双语对照（每段中文下附英文原文）</label>" +
      '<hr style="border:0;border-top:1px solid var(--rule);margin:4px 0">' +
      '<label><input type="checkbox" data-lib-pdf-notes' + (saved.notes ? " checked" : "") + ">包含我的笔记、划线与 AI 批注" +
      (noteCount ? '<span class="n">' + noteCount + " 处笔记/划线</span>" : "") + "</label></div>" +
      '<p class="hint">基于中文阅读页重排生成 PDF（宋体正文、KaTeX 公式、三线表、裁切插图、参考文献）。</p>' +
      '<div class="actions"><button class="btn" data-lib-pdf-close>取消</button><button class="btn primary" data-lib-pdf-go>导出 PDF</button></div>';
    dlg.classList.add("open");
    box.onclick = async (e) => {
      if (e.target.closest("[data-lib-pdf-close]")) { dlg.classList.remove("open"); box.classList.add("wide"); return; }
      if (!e.target.closest("[data-lib-pdf-go]")) return;
      const modeEl = box.querySelector('input[name="libPdfMode"]:checked');
      const notesEl = box.querySelector("[data-lib-pdf-notes]");
      const opts = { mode: modeEl ? modeEl.value : "zh", notes: !!(notesEl && notesEl.checked) };
      PR.ls.set("easyread-pdf-export", opts);
      dlg.classList.remove("open");
      box.classList.add("wide");
      PR.toast('<span class="spin"></span> 正在生成中文 PDF，请稍候…', null, 45000);
      try {
        const url = "/api/p/" + encodeURIComponent(id) + "/export-pdf?mode=" + encodeURIComponent(opts.mode) + "&notes=" + (opts.notes ? "1" : "0");
        const r = await fetch(url, { cache: "no-store" });
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.error || "生成失败 " + r.status);
        }
        const blob = await r.blob();
        const stem = (i.title_zh || i.title_en || "论文").slice(0, 40).replace(/[\\/:*?"<>|]/g, "");
        const suffix = (opts.mode === "bi" ? "中英对照" : "中文版") + (opts.notes ? "-含批注" : "");
        const a = PR.el("a", { href: URL.createObjectURL(blob), download: stem + "-" + suffix + ".pdf" });
        document.body.appendChild(a); a.click(); a.remove();
        PR.toast("已导出中文 PDF");
      } catch (err) {
        PR.toast("导出 PDF 失败：" + PR.esc(err.message));
      }
    };
  };

  PR.rowMenu = function (id, where) {
    const i = L.byId(id);
    const setStatus = (s) => () => L.patch(id, { status: s });
    PR.menu(where, [
      { label: "打开阅读", icon: "book", kbd: "Enter", fn: () => L.openReader(id) },
      L.openNewTab()
        ? { label: "在当前标签页打开", icon: "page", fn: () => L.openReader(id, false) }
        : { label: "在新标签页打开", icon: "external", fn: () => L.openReader(id, true) },
      { label: "打开原 PDF", icon: "pdf", fn: () => window.open("/p/" + id + "/source.pdf") },
      "-",
      { label: i.starred ? "取消星标" : "加星标", icon: "star", kbd: "S", fn: () => L.patch(id, { starred: !i.starred }) },
      { label: L.side.pinned.includes("p:" + id) ? "取消置顶" : "置顶到侧栏", icon: "pin", fn: () => L.togglePin("p:" + id) },
      "-",
      ...L.catMenuItems(id),
      { label: "标为未读", fn: setStatus("unread") }, { label: "标为在读", fn: setStatus("reading") }, { label: "标为已读", fn: setStatus("done") },
      "-",
      { label: "复制 BibTeX", icon: "copy", fn: () => copy(PR.cite(i, "bibtex"), " BibTeX") },
      { label: "导出中文 PDF…", icon: "download", fn: () => PR.openLibPdfExport(id) },
      { label: "导出离线 HTML（可发给别人）", icon: "download", fn: () => { PR.toast("正在打包…"); location.href = "/api/p/" + id + "/export"; } },
      { label: "打开所在文件夹", icon: "folder", fn: () => PR.api("/api/p/" + id + "/reveal", { method: "POST", body: {} }).catch((e) => PR.toast(PR.esc(e.message))) },
      { label: "全部重新翻译", icon: "redo", fn: () => retranslateAll(i) },
      { label: "翻译记录", icon: "log", fn: async () => { const r = await PR.api("/api/p/" + id + "/log"); PR.showText("翻译记录", r.text); } },
      { label: "移到回收站", icon: "trash", fn: async () => {
        if (!(await PR.confirm({ title: "移到回收站？", body: "《" + (i.title_zh || i.title_en) + "》会放进文献库的 .trash 目录，可以找回。", ok: "移到回收站", danger: true }))) return;
        await PR.api("/api/p/" + id + "/delete", { method: "POST", body: {} });
        L.select(null); L.load(); PR.toast("已移到回收站");
      } },
    ]);
  };
})(window.PR);
