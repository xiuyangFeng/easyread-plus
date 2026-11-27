/* 表格和公式的复制工具：给表格块、行间公式块右上角加一个复制按钮（悬停才出现）。
   表格可以复制成贴进 Excel 的 TSV、Markdown 表格，或下载 CSV（带 BOM，Excel 打开不乱码）；公式复制 LaTeX 源码。
   按钮在正文排好后补进块里（rendered / paper-chunk / block-rendered），不改 render.js 的块结构。 */
(function (PR) {
  "use strict";
  const S = PR.state;
  const cellText = (c) => PR.plain(String(c == null ? "" : c)).replace(/\s*\n\s*/g, " ").trim();

  function tableData(b) {
    const parts = PR.tableParts ? PR.tableParts(b) : { head: b.head || [], rows: b.rows || [] };
    return { head: parts.head.map((r) => r.map(cellText)), rows: parts.rows.map((r) => r.map(cellText)) };
  }
  function tsv(b) {
    const { head, rows } = tableData(b);
    return head.concat(rows).map((r) => r.join("\t")).join("\n");
  }
  function mdTable(b) {
    const { head, rows } = tableData(b);
    const al = (b.align || "").split("");
    const esc = (s) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");
    const line = (r) => "| " + r.map(esc).join(" | ") + " |";
    const first = head[0] || rows[0] || [];
    const sep = "|" + first.map((_, i) => (al[i] === "l" ? " :--- " : al[i] === "r" ? " ---: " : al[i] === "c" ? " :---: " : " --- ")).join("|") + "|";
    return [line(head[0] || first.map(() => "")), sep].concat(head.slice(1).concat(rows).map(line)).join("\n");
  }
  PR.markdownTable = mdTable;
  function csv(b) {
    const { head, rows } = tableData(b);
    const q = (s) => '"' + s.replace(/"/g, '""') + '"';
    return "﻿" + head.concat(rows).map((r) => r.map(q).join(",")).join("\r\n");
  }
  const copied = (text, msg) => navigator.clipboard.writeText(text).then(() => PR.toast(msg), () => PR.toast(PR.t("复制失败")));

  function tableMenu(anchor, b) {
    const stem = ((S.paper.meta || {}).short_zh || (S.paper.meta || {}).title_zh || "table").replace(/[\\/:*?"<>|]/g, "").slice(0, 40);
    const dl = (text, ext, mime) => {
      const a = PR.el("a", { href: URL.createObjectURL(new Blob([text], { type: mime })), download: stem + "-" + b.id + "." + ext });
      document.body.appendChild(a); a.click(); a.remove();
    };
    PR.menu(anchor, [
      { label: PR.t("复制表格 · 贴进 Excel / WPS"), icon: "copy", fn: () => copied(tsv(b), PR.t("已复制，直接粘贴进 Excel")) },
      { label: PR.t("复制 Markdown 表格"), icon: "copy", fn: () => copied(mdTable(b), PR.t("已复制 Markdown 表格")) },
      "-",
      { label: PR.t("下载 CSV"), icon: "download", fn: () => dl(csv(b), "csv", "text/csv;charset=utf-8") },
      { label: PR.t("下载 Markdown 表格"), icon: "download", fn: () => dl(mdTable(b), "md", "text/markdown;charset=utf-8") },
    ]);
  }

  function addButtons(root) {
    if (!root || !root.querySelectorAll) return;
    for (const el of root.querySelectorAll(".blk-table, .blk-math")) {
      const b = PR.blockById[el.dataset.id];
      if (!b || el.querySelector(":scope > .blk-copy")) continue;
      const tex = b.type === "math";
      if (tex && !b.tex) continue;
      const btn = PR.el("button", { class: "blk-copy", "data-copy": tex ? "tex" : "table",
        title: tex ? PR.t("复制 LaTeX 源码") : PR.t("复制表格（Excel / Markdown / CSV）") }, PR.icon("copy", "sm"));
      el.appendChild(btn);
    }
  }
  PR.on("rendered", () => addButtons(PR.$("#paper")));
  PR.on("paper-chunk", addButtons);
  PR.on("block-rendered", (id) => { const el = document.getElementById("b-" + id); if (el) addButtons(el.parentNode); });

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn || !btn.closest("#paper")) return;
    e.preventDefault();
    e.stopPropagation();
    const blk = btn.closest(".blk");
    const b = blk && PR.blockById[blk.dataset.id];
    if (!b) return;
    if (btn.dataset.copy === "tex" && b.tex) copied(b.tex, PR.t("已复制 LaTeX 源码"));
    else if (btn.dataset.copy === "table") tableMenu(btn, b);
  }, true);
})(window.PR);
