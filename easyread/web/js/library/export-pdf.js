/* 文献库里导出重排的译文 PDF（EasyRead Plus）：论文菜单“导出译文 PDF…”，选只要译文还是双语、带不带批注，
   服务端用本机 Chrome / Edge 打印（/api/p/<id>/export-pdf，export/pdf.py）。阅读页里的同一功能见 reader/print-pdf.js。 */
(function (PR) {
  "use strict";
  const L = PR.lib;
  let dlg = null;

  async function run(id, opts) {
    PR.toast('<span class="spin"></span> ' + PR.t("正在生成译文 PDF，长论文要一会儿…"), null, 120000);
    try {
      const r = await fetch("/api/p/" + encodeURIComponent(id) + "/export-pdf?mode=" + opts.mode + "&notes=" + (opts.notes ? "1" : "0"), { cache: "no-store" });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || PR.t("请求失败 {status}", { status: r.status }));
      const name = decodeURIComponent((r.headers.get("Content-Disposition") || "").match(/filename\*=UTF-8''([^;]+)/)?.[1] || "paper.pdf");
      const a = PR.el("a", { href: URL.createObjectURL(await r.blob()), download: name });
      document.body.appendChild(a); a.click(); a.remove();
      PR.toast(PR.t("已导出译文 PDF"));
    } catch (e) { PR.toast(PR.esc(e.message), null, 8000); }
  }

  PR.openLibPdfExport = function (id) {
    const i = L.byId(id);
    if (!i) return;
    const saved = PR.ls.get("easyread-pdf-export", { mode: "zh", notes: false });
    if (!dlg) {
      dlg = PR.el("div", { class: "dialog-backdrop", id: "pdfExportDlg" }, '<div class="dialog" role="dialog" aria-label="' + PR.esc(PR.t("导出译文 PDF")) + '"></div>');
      document.body.appendChild(dlg);
      dlg.addEventListener("click", (e) => {
        if (e.target === dlg || e.target.closest("[data-pdf-close]")) return dlg.classList.remove("open");
        if (!e.target.closest("[data-pdf-go]")) return;
        const opts = { mode: dlg.querySelector('input[name="libPdfMode"]:checked')?.value === "bi" ? "bi" : "zh", notes: !!dlg.querySelector("[data-pdf-notes]")?.checked };
        PR.ls.set("easyread-pdf-export", opts);
        dlg.classList.remove("open");
        run(dlg.dataset.id, opts);
      });
    }
    dlg.dataset.id = id;
    const notes = (i.notes || 0) + (i.highlights || 0) + (i.has_paper_note ? 1 : 0);
    dlg.firstElementChild.innerHTML = "<h2>" + PR.t("导出译文 PDF") + '</h2><div class="exp-opts">' +
      '<label><input type="radio" name="libPdfMode" value="zh"' + (saved.mode !== "bi" ? " checked" : "") + ">" + PR.t("只要译文") + "</label>" +
      '<label><input type="radio" name="libPdfMode" value="bi"' + (saved.mode === "bi" ? " checked" : "") + ">" + PR.t("译文下附原文（双语对照）") + "</label>" +
      '<label><input type="checkbox" data-pdf-notes' + (saved.notes ? " checked" : "") + ">" + PR.t("带上我的笔记、划线、AI 批注和论文笔记") +
      (notes ? '<span class="n">' + PR.t("{n} 条", { n: notes }) + "</span>" : "") + "</label></div>" +
      '<p class="hint">' + PR.t("按阅读页重新排版成 A4：正文、公式、表格、插图和参考文献，不调用模型；需要本机装有 Chrome 或 Edge。要保留原论文版式，用“生成中文 PDF”。") + "</p>" +
      '<div class="actions"><button class="btn" data-pdf-close>' + PR.t("取消") + '</button><button class="btn primary" data-pdf-go>' + PR.t("导出") + "</button></div>";
    dlg.classList.add("open");
  };
})(window.PR);
