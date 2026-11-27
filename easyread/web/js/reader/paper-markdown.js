/* 整篇导出成 Markdown：标题、正文（读者改过的译文优先）、列表、公式（LaTeX 源码）、表格、图（本机服务开着时图片链接可用）、参考文献。
   抽屉“说明”里的“导出整篇译文 MD”。正文显示原文时导出原文。 */
(function (PR) {
  "use strict";
  const S = PR.state;

  PR.fullMarkdown = function () {
    const m = S.paper.meta || {};
    const original = PR.readingView && PR.readingView() === "original";
    const text = (key, en) => PR.unlink((original ? en : PR.textFor(key)) || "");
    const cap = (b) => PR.plain(text(b.id + "#caption", b.caption_en)).replace(/^\s*(?:图|表|Fig(?:ure)?\.?|Table)\s*[\dA-Z.]*\s*[：:.．]\s*/i, "");  // i18n-ok 去掉题注开头的编号
    const out = ["# " + (original ? m.title_en || m.title_zh : m.title_zh || m.title_en || PR.t("论文"))];
    const bits = [m.authors, m.year, m.venue || m.arxiv, m.url].filter(Boolean).map((x) => String(x).replace(/\n+/g, " "));
    if (bits.length) out.push("", bits.join(" · "));
    out.push("", "> " + PR.t("由 EasyRead 导出，公式为 LaTeX 源码，图片链接在本机服务开着时可用。"), "");
    for (const b of S.paper.blocks || []) {
      if (!b || !b.id) continue;
      if (b.type === "heading") out.push("", ((b.level || 1) === 1 ? "## " : "### ") + (b.num ? b.num + " " : "") + PR.plain(text(b.id, b.en)), "");
      else if (b.type === "para") out.push(text(b.id, b.en), "");
      else if (b.type === "list") {
        (b.items || []).forEach((it, i) => out.push((b.ordered ? (i + 1) + ". " : "- ") + text(b.id + "#" + i, it && it.en)));
        out.push("");
      } else if (b.type === "math") out.push("$$", (b.tex || "") + (b.tag && /^\d+$/.test(b.tag) ? "\n\\tag{" + b.tag + "}" : ""), "$$", "");
      else if (b.type === "table") {
        if (cap(b)) out.push("**" + PR.media.label(b) + PR.t("：") + cap(b) + "**", "");
        if (PR.markdownTable) out.push(PR.markdownTable(b), "");
      } else if (b.type === "figure") {
        const url = PR.store.mode === "server" && b.src ? location.origin + PR.imageUrl(b.src) : "";
        if (url) out.push("![" + cap(b).slice(0, 60) + "](" + url + ")");
        if (cap(b)) out.push("*" + PR.media.label(b) + PR.t("：") + cap(b) + "*");
        out.push("");
      } else if (b.type === "references") {
        out.push("", "## " + (PR.plain(text(b.id, b.en)) || PR.t("参考文献")), "");
        (S.paper.references || []).forEach((r) => out.push((PR.refLabel && PR.refLabel(String(r.id)) ? PR.refLabel(String(r.id)) + " " : "") + r.text));
        out.push("");
      }
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  };

  PR.downloadFullMd = function () {
    const m = S.paper.meta || {};
    const stem = (m.short_zh || m.title_zh || m.title_en || PR.t("论文")).replace(/[\\/:*?"<>|]/g, "");
    const a = PR.el("a", { href: URL.createObjectURL(new Blob([PR.fullMarkdown()], { type: "text/markdown;charset=utf-8" })), download: PR.t("{name}-全文.md", { name: stem }) });
    document.body.appendChild(a); a.click(); a.remove();
    PR.toast(PR.t("已导出整篇 Markdown"));
  };
})(window.PR);
