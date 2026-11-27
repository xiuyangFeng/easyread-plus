/* 文献对比表：批量操作里勾几篇，点“文献对比表”。每篇一行：作者年份出处、论文脉络里的故事线和核心论点、我的论文笔记、阅读情况。
   可以复制成 Markdown 表格、下载 CSV（带 BOM，Excel 打开不乱码）；没生成脉络的可以一键让模型补上（/api/p/<id>/gist）。 */
(function (PR) {
  "use strict";
  const L = PR.lib;
  const plain = (s) => String(s || "").replace(/\$([^$]+)\$/g, "$1").replace(/\*\*|`/g, "");
  const stamp = () => { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); };
  const copy = (text, msg) => navigator.clipboard.writeText(text).then(() => PR.toast(msg), () => PR.toast(PR.t("复制失败")));
  function download(text, name, mime) {
    const a = PR.el("a", { href: URL.createObjectURL(new Blob([text], { type: mime })), download: name });
    document.body.appendChild(a); a.click(); a.remove();
  }

  let cmp = null, rows = [];
  const STATUS = { unread: PR.t("未读"), reading: PR.t("在读"), done: PR.t("已读") };
  const KIND = { 主结论: PR.t("主结论"), 方法主张: PR.t("方法主张"), 次要结论: PR.t("次要结论") };
  const claimsText = (r) => r.claims.map((c, k) => (k + 1) + ". " + (KIND[c.kind] ? "[" + KIND[c.kind] + "] " : "") + plain(c.claim) + (c.weak ? PR.t("（证据偏弱）") : "")).join("\n");
  const authors = (r) => { const a = (r.authors || "").split(","); return a.slice(0, 3).join(",") + (a.length > 3 ? PR.t(" 等") : ""); };
  // [列名, 取值, 空着时显示什么]
  const COLS = [
    [PR.t("论文"), (r) => plain(r.title_zh || r.title_en) + (r.title_zh && r.title_en ? "\n" + plain(r.title_en) : ""), ""],
    [PR.t("作者 · 年份 · 出处"), (r) => [authors(r), r.year, r.venue || r.arxiv].filter(Boolean).join(" · "), ""],
    [PR.t("故事线（脉络）"), (r) => plain(r.story), PR.t("还没有生成脉络")],
    [PR.t("核心论点（脉络）"), claimsText, PR.t("还没有生成脉络")],
    [PR.t("我的论文笔记"), (r) => r.paper_note, PR.t("还没写")],
    [PR.t("阅读"), (r) => (STATUS[r.status] || STATUS.unread) + (r.progress ? " · " + Math.round(r.progress * 100) + "%" : "") +
      (r.notes + r.highlights ? " · " + PR.t("{n} 条笔记/划线", { n: r.notes + r.highlights }) : ""), ""],
  ];
  function tableHtml() {
    const cell = (r, [, fn, empty], k) => {
      const v = fn(r);
      if (!v && empty) return '<td class="dim">' + PR.esc(empty) + "</td>";
      if (k === 0) return '<td><a href="/read/' + PR.esc(r.id) + '" target="_blank" rel="noopener">' + PR.esc(plain(r.title_zh || r.title_en)) + "</a>" +
        (r.title_zh && r.title_en ? '<span class="en">' + PR.esc(plain(r.title_en)) + "</span>" : "") + "</td>";
      return "<td>" + PR.esc(v).replace(/\n/g, "<br>") + "</td>";
    };
    return '<div class="cmp-scroll"><table class="cmp"><thead><tr>' + COLS.map(([n]) => "<th>" + PR.esc(n) + "</th>").join("") + "</tr></thead><tbody>" +
      rows.map((r) => "<tr>" + COLS.map((c, k) => cell(r, c, k)).join("") + "</tr>").join("") + "</tbody></table></div>";
  }
  function csv() {
    const q = (s) => '"' + String(s || "").replace(/"/g, '""') + '"';
    return "﻿" + [COLS.map(([n]) => q(n)).join(",")].concat(rows.map((r) => COLS.map(([, fn]) => q(fn(r))).join(","))).join("\r\n");
  }
  function markdown() {
    const esc = (s) => String(s || "").replace(/\|/g, "\\|").replace(/\n/g, "<br>");
    return "| " + COLS.map(([n]) => n).join(" | ") + " |\n|" + COLS.map(() => " --- ").join("|") + "|\n" +
      rows.map((r) => "| " + COLS.map(([, fn]) => esc(fn(r))).join(" | ") + " |").join("\n") + "\n";
  }
  function renderCmp() {
    const missing = rows.filter((r) => !r.has_gist);
    cmp.querySelector(".dialog").innerHTML = '<div class="cmp-head"><h2>' + PR.t("文献对比表 · {n} 篇", { n: rows.length }) + '</h2><span class="grow"></span>' +
      '<button class="btn sm line" data-c="md">' + PR.icon("copy", "sm") + PR.t("复制 Markdown") + "</button>" +
      '<button class="btn sm line" data-c="csv">' + PR.icon("download", "sm") + PR.t("下载 Excel（CSV）") + "</button>" +
      '<button class="btn sm" data-c="close">' + PR.t("关闭") + "</button></div>" +
      (missing.length ? '<p class="hint cmp-miss">' + PR.t("{n} 篇还没有生成论文脉络，故事线和核心论点是空的。", { n: missing.length }) +
        (L.engine !== "none" ? '<button class="linkish" data-c="gist">' + PR.t("让模型为这 {n} 篇生成脉络", { n: missing.length }) + "</button>" + PR.t("（会花模型额度，好了点“刷新”）") : "") +
        '<button class="linkish" data-c="reload">' + PR.t("刷新") + "</button></p>" : "") + tableHtml();
  }
  async function load(ids) {
    rows = (await PR.api("/api/compare?ids=" + encodeURIComponent(ids.join(",")))).rows || [];
    renderCmp();
  }
  PR.openCompare = async function (ids) {
    if (ids.length < 2) return PR.toast(PR.t("至少选两篇"));
    if (!cmp) {
      cmp = PR.el("div", { class: "dialog-backdrop", id: "cmpDlg" }, '<div class="dialog cmp-dialog" role="dialog" aria-label="' + PR.esc(PR.t("文献对比表")) + '"></div>');
      document.body.appendChild(cmp);
      cmp.addEventListener("click", async (e) => {
        if (e.target === cmp) return cmp.classList.remove("open");
        const b = e.target.closest("[data-c]");
        if (!b) return;
        const act = b.dataset.c;
        if (act === "close") cmp.classList.remove("open");
        if (act === "md") copy(markdown(), PR.t("已复制 Markdown 表格，可以贴进 Obsidian / Notion"));
        if (act === "csv") download(csv(), PR.t("文献对比-{date}.csv", { date: stamp() }), "text/csv;charset=utf-8");
        if (act === "reload") load(rows.map((r) => r.id));
        if (act === "gist") {
          const miss = rows.filter((r) => !r.has_gist);
          if (!(await PR.confirm({ title: PR.t("为 {n} 篇生成脉络？", { n: miss.length }), body: PR.t("用设置里的翻译模型逐章读译文，每篇的花费大约是翻译这篇的几分之一。"), ok: PR.t("生成"), at: b }))) return;
          for (const r of miss) await PR.api("/api/p/" + r.id + "/gist", { method: "POST", body: { mode: "missing" } }).catch((err) => PR.toast(PR.esc(err.message)));
          PR.toast(PR.t("已开始生成，好了点“刷新”"));
        }
      });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && cmp.classList.contains("open")) cmp.classList.remove("open"); });
    }
    cmp.querySelector(".dialog").innerHTML = '<p class="hint"><span class="spin"></span> ' + PR.t("正在整理…") + "</p>";
    cmp.classList.add("open");
    try { await load(ids); } catch (err) { cmp.querySelector(".dialog").innerHTML = '<p class="hint">' + PR.t("没取到：{msg}", { msg: PR.esc(err.message) }) + "</p>"; }
  };
})(window.PR);
