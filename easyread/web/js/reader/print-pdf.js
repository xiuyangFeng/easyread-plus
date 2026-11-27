/* 导出重排的译文 PDF（EasyRead Plus）。
   - 对话框：只要译文 / 译文下附原文，是否带上笔记、划线、AI 批注和论文笔记。
   - 有本地服务时请服务端用本机 Chrome / Edge 无头打印（/api/p/<id>/export-pdf，export/pdf.py）；没有 Chrome、离线单文件版就交给浏览器“打印 → 另存为 PDF”。
   - 服务端打印的那份页面数据里带 pdf 字段：PR.printSetup 在正文排版之前切成打印用的设置（浅色、译文在前、边注收进正文）。
   排版规则在 css/print-pdf.css，只在打印时生效。 */
(function (PR) {
  "use strict";
  const S = PR.state;
  const body = document.body;

  function applyPrint(opts) {
    PR.prefs.mode = opts.mode === "bi" ? "bi" : "zh";
    PR.prefs.lead = "translation";
    PR.prefs.biOrder = "translation";
    PR.prefs.margin = false;  // 边注收进正文：笔记跟在所在段落下面打印
    body.classList.add("pdf-export");
    body.classList.toggle("print-notes", !!opts.notes);
    body.classList.toggle("print-clean", !opts.notes);
  }

  /* 服务端打印：main.js 在载入数据之后、排正文之前调 */
  PR.printSetup = function () {
    if (!S.pdf) return;
    PR.prefs.theme = "light";
    applyPrint(S.pdf);
    PR.persistReaderPrefs = () => {};  // 打印用的设置不写回本机偏好
    PR.applyPrefs();
  };

  /* 论文笔记放在标题下面（只在带批注打印时显示） */
  function paperNote() {
    PR.$$(".pdf-paper-note").forEach((x) => x.remove());
    const text = ((S.reader && S.reader.paper_note) || {}).body || "";
    const head = PR.$("#paper .paper-head");
    if (head && text.trim()) head.insertAdjacentHTML("beforeend", '<div class="pdf-paper-note"><div class="lbl">' + PR.t("论文笔记") + "</div>" + PR.mdBlocks(text) + "</div>");
  }
  function eagerImages() {
    PR.$$("#paper img[loading]").forEach((img) => img.removeAttribute("loading"));
  }
  PR.on("rendered", () => { if (S.pdf) { paperNote(); eagerImages(); } });

  /* 浏览器自己打印：临时换成打印设置，打完换回来 */
  PR.printPdf = function (opts) {
    opts = opts || {};
    const saved = { mode: PR.prefs.mode, lead: PR.prefs.lead, biOrder: PR.prefs.biOrder, margin: PR.prefs.margin, theme: PR.prefs.theme };
    const persist = PR.persistReaderPrefs;
    PR.persistReaderPrefs = () => {};
    PR.finishPaperChunks?.();
    applyPrint(opts);
    PR.applyPrefs(); PR.renderMargin(); paperNote(); eagerImages(); PR.fitWide?.(null, true);
    const restore = () => {
      window.removeEventListener("afterprint", restore);
      Object.assign(PR.prefs, saved);
      body.classList.remove("pdf-export", "print-notes", "print-clean");
      PR.$$(".pdf-paper-note").forEach((x) => x.remove());
      PR.applyPrefs(); PR.persistReaderPrefs = persist; PR.renderMargin(); PR.fitWide?.(null, true);
    };
    window.addEventListener("afterprint", restore);
    setTimeout(() => window.print(), 200);
  };

  PR.exportPdf = async function (opts) {
    if (PR.store.mode !== "server") return PR.printPdf(opts);
    PR.toast('<span class="spin"></span> ' + PR.t("正在生成译文 PDF，长论文要一会儿…"), null, 120000);
    try {
      if (PR.flushReader) await PR.flushReader();
      const r = await fetch("/api/p/" + encodeURIComponent(PR.pid) + "/export-pdf?mode=" + (opts.mode === "bi" ? "bi" : "zh") + "&notes=" + (opts.notes ? "1" : "0"), { cache: "no-store" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || PR.t("请求失败 {status}", { status: r.status }));
      const name = decodeURIComponent((r.headers.get("Content-Disposition") || "").match(/filename\*=UTF-8''([^;]+)/)?.[1] || "paper.pdf");
      const blob = await r.blob();
      const a = PR.el("a", { href: URL.createObjectURL(blob), download: name });
      document.body.appendChild(a); a.click(); a.remove();
      PR.toast(PR.t("已导出译文 PDF"));
    } catch (e) {
      PR.toast(PR.t("{msg} 改用浏览器打印，在打印窗口里选“另存为 PDF”。", { msg: PR.esc(e.message) }), null, 8000);
      PR.printPdf(opts);
    }
  };

  PR.openPdfExport = function () {
    const saved = PR.ls.get("easyread-pdf-export", { mode: "zh", notes: false });
    const notes = PR.myNotes().length + (S.discussion.entries || []).length + ((S.reader.paper_note || {}).body ? 1 : 0);
    const dlg = PR.$("#readerDlg");
    dlg.querySelector(".dialog").innerHTML = '<div data-pdf-dialog><h2>' + PR.t("导出译文 PDF") + '</h2><div class="exp-opts">' +
      '<label><input type="radio" name="pdfMode" value="zh"' + (saved.mode !== "bi" ? " checked" : "") + ">" + PR.t("只要译文") + "</label>" +
      '<label><input type="radio" name="pdfMode" value="bi"' + (saved.mode === "bi" ? " checked" : "") + ">" + PR.t("译文下附原文（双语对照）") + "</label>" +
      '<label><input type="checkbox" data-pdf-notes' + (saved.notes ? " checked" : "") + ">" + PR.t("带上我的笔记、划线、AI 批注和论文笔记") +
      (notes ? '<span class="n">' + PR.t("{n} 条", { n: notes }) + "</span>" : "") + "</label></div>" +
      '<p class="hint">' + PR.t("按阅读页重新排版成 A4：正文、公式、表格、插图和参考文献，不调用模型。要保留原论文版式，用文献库里的“生成中文 PDF”。") + "</p>" +
      '<div class="actions"><button class="btn" data-pdf-close>' + PR.t("取消") + '</button><button class="btn primary" data-pdf-go>' + PR.t("导出") + "</button></div></div>";
    dlg.classList.add("open");
  };
  PR.$("#readerDlg").addEventListener("click", (e) => {
    const dlg = PR.$("#readerDlg");
    if (!dlg.querySelector("[data-pdf-dialog]")) return;
    if (e.target.closest("[data-pdf-close]")) return dlg.classList.remove("open");
    if (!e.target.closest("[data-pdf-go]")) return;
    const opts = { mode: dlg.querySelector('input[name="pdfMode"]:checked')?.value || "zh", notes: !!dlg.querySelector("[data-pdf-notes]")?.checked };
    PR.ls.set("easyread-pdf-export", opts);
    dlg.classList.remove("open");
    PR.exportPdf(opts);
  });
})(window.PR);
