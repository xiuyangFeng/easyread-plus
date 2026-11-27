/* 文献库侧栏顶上的两个视图（不是论文列表）：
   - 全部笔记：所有论文的划线、笔记、问题、论文笔记放在一处，按类型 / 颜色 / 分类筛，上面的搜索框也能搜；
     点一条回到原文那一段；“随机回顾”翻出几条以前划的，常读常新；可以导出 Markdown。
   - 阅读统计：今天 / 本周 / 本月读了多久、连续几天、读完几篇，近半年的阅读日历，读得最久的论文。
     阅读时长由阅读页记录（reader/readtime.js），只算页面在前台、人在动的时间。
   接在 app.js 的 L.render、sidebar.js 的 PR.renderSide 外面：L.view 是 notes / stats 时画这里的视图。 */
(function (PR) {
  "use strict";
  const L = PR.lib;
  const TOOLS = {};
  L.TOOLS = TOOLS;
  const COLORS = Object.fromEntries(PR.HL_COLORS);
  const KINDS = [["all", PR.t("全部")], ["highlight", PR.t("划线")], ["note", PR.t("笔记")], ["question", PR.t("问题")], ["paper", PR.t("论文笔记")]];
  const KIND_LABEL = Object.fromEntries(KINDS.slice(1));
  const ui = Object.assign({ kind: "all", color: "", cat: "", sort: "time" }, PR.ls.get("easyread-notes-view", {}));
  const save = () => PR.ls.set("easyread-notes-view", { kind: ui.kind, color: ui.color, cat: ui.cat, sort: ui.sort });
  let data = null, loading = false, review = null;
  const localDay = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const short = (p) => p.short || (p.title || "").split(/[：:]/)[0] || p.title_en || PR.t("（未命名）");
  PR.fmtDur = function (sec) {
    sec = Math.round(sec || 0);
    if (sec < 60) return sec ? PR.t("不到 1 分钟") : PR.t("0 分钟");
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? (m ? PR.t("{h} 小时 {m} 分", { h, m }) : PR.t("{h} 小时", { h })) : PR.t("{m} 分钟", { m });
  };

  /* ---------- 全部笔记 ---------- */
  async function fetchNotes(box) {
    if (loading) return;
    loading = true;
    try { data = await PR.api("/api/notes"); } catch (e) { data = { notes: [], papers: {}, error: e.message }; }
    loading = false;
    if (L.view === "notes") renderNotes(box);
  }
  function filtered() {
    const q = L.q.trim().toLowerCase();
    return data.notes.filter((n) => {
      const p = data.papers[n.pid] || {};
      if (ui.kind !== "all" && n.kind !== ui.kind) return false;
      if (ui.color && n.color !== ui.color) return false;
      if (ui.cat && !(p.tags || []).some((t) => t === ui.cat || PR.catTree.under(t, ui.cat))) return false;
      return !q || [n.quote, n.body, n.section, p.title, p.title_en].join(" ").toLowerCase().includes(q);
    });
  }
  const link = (n) => "/read/" + encodeURIComponent(n.pid) + (n.anchor && n.anchor !== "head" ? "#b-" + encodeURIComponent(n.anchor) : "");
  function card(n, withPaper) {
    const p = data.papers[n.pid] || {};
    const meta = [withPaper ? short(p) : "", n.section, n.page ? "p." + n.page : "", n.updated ? PR.relTime(n.updated) : ""].filter(Boolean);
    const kind = (KIND_LABEL[n.kind] || PR.t("笔记")) + (n.kind === "question" ? " · " + (n.answered ? PR.t("已答") : PR.t("待答")) : "");
    return '<a class="nc k-' + n.kind + (n.color ? " c-" + n.color : "") + '" href="' + link(n) + '">' +
      (n.quote ? '<div class="nc-q">' + PR.esc(n.quote) + "</div>" : "") +
      (n.body ? '<div class="nc-b">' + PR.esc(n.body) + "</div>" : "") +
      '<div class="nc-m"><span class="kind">' + kind + "</span>" + meta.map(PR.esc).join(" · ") + "</div></a>";
  }
  function pickReview() {
    const pool = data.notes.filter((n) => n.quote || (n.body && n.kind !== "paper"));
    const now = Date.now(), out = [];
    const w = pool.map((n) => 1 + Math.max(0, (now - new Date(n.updated || 0)) / 864e5) / 14);  // 越久没看越容易被翻出来
    for (let k = 0; k < 3 && pool.length; k++) {
      let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
      while (r > w[i] && i < w.length - 1) r -= w[i++];
      out.push(pool.splice(i, 1)[0]); w.splice(i, 1);
    }
    return out;
  }
  function renderNotes(box) {
    if (!data) { box.innerHTML = '<div class="empty-state"><span class="spin"></span> ' + PR.t("正在汇总所有论文的笔记…") + "</div>"; return fetchNotes(box); }
    const list = filtered();
    const cats = L.cats();
    let h = '<div class="tool-bar"><div class="seg">' + KINDS.map(([k, l]) => '<button data-nk="' + k + '" class="' + (ui.kind === k ? "on" : "") + '">' + l + "</button>").join("") + "</div>" +
      '<div class="dots"><button data-nc="" class="' + (!ui.color ? "on" : "") + '" title="' + PR.t("全部颜色") + '">' + PR.t("全") + "</button>" +
      Object.entries(COLORS).map(([c, l]) => '<button data-nc="' + c + '" class="dot c-' + c + (ui.color === c ? " on" : "") + '" title="' + PR.esc(PR.t("{color}色划线", { color: l })) + '"></button>').join("") + "</div>" +
      (cats.length ? '<select class="input" data-ncat><option value="">' + PR.t("全部分类") + "</option>" + cats.map((c) => '<option value="' + PR.esc(c) + '"' + (ui.cat === c ? " selected" : "") + ">" + "　".repeat(PR.catTree.depth(c)) + PR.esc(PR.catTree.leaf(c)) + "</option>").join("") + "</select>" : "") +
      '<select class="input" data-nsort><option value="time"' + (ui.sort === "time" ? " selected" : "") + ">" + PR.t("最近的在前") + '</option><option value="paper"' + (ui.sort === "paper" ? " selected" : "") + ">" + PR.t("按论文分组") + "</option></select>" +
      '<span class="grow"></span><button class="btn sm line" data-nt="review">' + PR.icon("sparkle", "sm") + PR.t("随机回顾") + "</button>" +
      '<button class="btn sm line" data-nt="md">' + PR.icon("download", "sm") + PR.t("导出 Markdown") + "</button>" +
      '<button class="btn icon sm" data-nt="reload" title="' + PR.t("刷新") + '">' + PR.icon("redo", "sm") + "</button></div>";
    if (review && review.length) h += '<div class="review"><div class="review-head">' + PR.t("随机回顾 · 以前划过、记过的") + '<span class="grow"></span><button class="linkish" data-nt="again">' + PR.t("换一批") + '</button><button class="linkish" data-nt="noreview">' + PR.t("收起") + "</button></div>" +
      '<div class="review-cards">' + review.map((n) => card(n, true)).join("") + "</div></div>";
    PR.$("#count").textContent = PR.t("{n} 条", { n: list.length });
    if (!list.length) h += '<div class="empty-state"><div class="big">' + (data.notes.length ? PR.t("没有符合条件的笔记") : PR.t("还没有笔记")) + "</div>" +
      (data.notes.length ? PR.t("换个筛选或关键词试试。") : PR.t("在阅读页选中文字可以划线、写笔记、提问，都会汇总到这里。")) + "</div>";
    else if (ui.sort === "paper") {
      const groups = {};
      list.forEach((n) => (groups[n.pid] = groups[n.pid] || []).push(n));
      h += Object.entries(groups).map(([pid, ns]) => '<div class="nc-group"><div class="nc-paper"><a href="/read/' + encodeURIComponent(pid) + '">' + PR.esc((data.papers[pid] || {}).title || "") + "</a><span>" + PR.t("{n} 条", { n: ns.length }) + "</span></div>" +
        ns.map((n) => card(n, false)).join("") + "</div>").join("");
    } else h += '<div class="nc-flat">' + list.map((n) => card(n, true)).join("") + "</div>";
    box.innerHTML = '<div class="notes-view">' + h + "</div>";
  }
  function notesMarkdown(list) {
    const groups = {};
    list.forEach((n) => (groups[n.pid] = groups[n.pid] || []).push(n));
    const out = ["# " + PR.t("文献笔记汇总"), "", PR.t("导出于 {time}，共 {n} 条。", { time: new Date().toLocaleString(), n: list.length }), ""];
    for (const [pid, ns] of Object.entries(groups)) {
      const p = data.papers[pid] || {};
      out.push("## " + p.title, "", [p.title_en && "*" + p.title_en + "*", p.year].filter(Boolean).join(" · "), "");
      for (const n of ns) {
        if (n.kind === "paper") { out.push("**" + PR.t("论文笔记") + "**", "", n.body, ""); continue; }
        const where = [n.section, n.page && "p." + n.page].filter(Boolean).join(" · ");
        out.push("- **" + (KIND_LABEL[n.kind] || PR.t("笔记")) + "**" + (n.quote ? " > " + n.quote.replace(/\n/g, " ") : "") + (n.body ? PR.t("：") + n.body.replace(/\n/g, " ") : "") +
          (where ? " ([" + where + "](" + location.origin + link(n) + "))" : ""));
      }
      out.push("");
    }
    return out.join("\n");
  }

  /* ---------- 阅读统计 ---------- */
  let stats = null;
  async function renderStats(box) {
    if (!stats) {
      box.innerHTML = '<div class="empty-state"><span class="spin"></span> ' + PR.t("正在统计…") + "</div>";
      try { stats = await PR.api("/api/stats"); } catch (e) { box.innerHTML = '<div class="empty-state">' + PR.t("没取到：{msg}", { msg: PR.esc(e.message) }) + "</div>"; return; }
      if (L.view !== "stats") return;
    }
    const days = stats.days || {}, nd = stats.notes_days || {};
    const now = new Date(), today = localDay(now);
    const sumSince = (from) => Object.entries(days).filter(([d]) => d >= from).reduce((a, [, s]) => a + s, 0);
    const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const month = today.slice(0, 8) + "01";
    let streak = 0;
    for (const d = new Date(now); ; d.setDate(d.getDate() - 1)) {  // 今天还没读也不断：从昨天往回数
      const k = localDay(d);
      if (days[k] >= 60 || nd[k]) streak++;
      else if (k !== today) break;
      if (streak > 3650) break;
    }
    const doneMonth = (stats.done || []).filter((x) => x.at && localDay(new Date(x.at)) >= month).length;
    const notesMonth = Object.entries(nd).filter(([d]) => d >= month).reduce((a, [, n]) => a + n, 0);
    const tile = (label, value, sub) => '<div class="tile"><div class="tl">' + label + '</div><div class="tv">' + value + "</div>" + (sub ? '<div class="ts">' + sub + "</div>" : "") + "</div>";
    PR.$("#count").textContent = "";
    let h = '<div class="stats-view"><div class="tiles">' +
      tile(PR.t("今天"), PR.fmtDur(days[today] || 0)) + tile(PR.t("本周"), PR.fmtDur(sumSince(localDay(monday)))) + tile(PR.t("本月"), PR.fmtDur(sumSince(month))) +
      tile(PR.t("累计"), PR.fmtDur(stats.total_sec || 0), PR.t("{n} 篇在库", { n: stats.papers })) + tile(PR.t("连续阅读"), PR.t("{n} 天", { n: streak })) +
      tile(PR.t("本月读完"), PR.t("{n} 篇", { n: doneMonth }), PR.t("标为“已读”的")) + tile(PR.t("本月笔记"), PR.t("{n} 条", { n: notesMonth }), PR.t("划线、笔记、问题")) + "</div>";
    // 近 26 周的阅读日历：一格一天，颜色越深读得越久
    const start = new Date(now); start.setDate(now.getDate() - ((now.getDay() + 6) % 7) - 25 * 7);
    const level = (sec, n) => (sec >= 3600 ? 4 : sec >= 1800 ? 3 : sec >= 600 ? 2 : sec >= 60 || n ? 1 : 0);
    const monthName = (d) => d.toLocaleDateString(PR.lang === "zh" ? "zh-CN" : PR.lang === "zh-Hant" ? "zh-TW" : "en", { month: "short" });
    let cells = "", months = "", lastM = -1;
    for (let w = 0; w < 26; w++) {
      const d0 = new Date(start); d0.setDate(start.getDate() + w * 7);
      months += '<span style="grid-column:' + (w + 1) + '">' + (d0.getMonth() !== lastM ? monthName(d0) : "") + "</span>";
      lastM = d0.getMonth();
      for (let k = 0; k < 7; k++) {
        const d = new Date(d0); d.setDate(d0.getDate() + k);
        const key = localDay(d), sec = days[key] || 0, n = nd[key] || 0;
        const future = key > today;
        const tip = d.toLocaleDateString() + PR.t("：") + (sec ? PR.t("读了 {time}", { time: PR.fmtDur(sec) }) : PR.t("没有阅读记录")) + (n ? " · " + PR.t("写了 {n} 条笔记", { n }) : "");
        cells += '<i class="lv' + (future ? " fu" : level(sec, n)) + '" style="grid-column:' + (w + 1) + ";grid-row:" + (k + 1) + '"' + (future ? "" : ' title="' + PR.esc(tip) + '"') + "></i>";
      }
    }
    const wd = [PR.t("一"), "", PR.t("三"), "", PR.t("五"), "", PR.t("日")];
    h += "<h3>" + PR.t("阅读日历 · 近半年") + '</h3><div class="heat"><div class="hm-months">' + months + '</div><div class="hm-wrap"><div class="hm-days">' + wd.map((x) => "<span>" + x + "</span>").join("") + '</div><div class="hm">' + cells + "</div></div>" +
      '<div class="hm-legend">' + PR.t("少") + '<i class="lv0"></i><i class="lv1"></i><i class="lv2"></i><i class="lv3"></i><i class="lv4"></i>' + PR.t("多") +
      "<span>" + PR.t("（不到 10 分钟 / 10–30 分钟 / 30–60 分钟 / 1 小时以上；只写了笔记的日子算最浅一档）") + "</span></div></div>";
    const top = stats.top || [];
    if (top.length) {
      const max = top[0].sec;
      h += "<h3>" + PR.t("读得最久的论文") + '</h3><div class="bars">' + top.map((t) => '<a class="bar-row" href="/read/' + encodeURIComponent(t.pid) + '"><span class="bt">' + PR.esc(t.title) + '</span><span class="bb"><i style="width:' + Math.max(2, (t.sec / max) * 100) + '%"></i></span><span class="bv">' + PR.fmtDur(t.sec) + (t.days > 1 ? " · " + PR.t("{n} 天", { n: t.days }) : "") + "</span></a>").join("") + "</div>";
    } else h += '<p class="hint stats-hint">' + PR.t("阅读时长从现在开始记录：在阅读页里页面在前台、两分钟内有滚动或点击，才算在读。读一会儿再回来看。") + "</p>";
    const done = (stats.done || []).slice(0, 8);
    if (done.length) h += "<h3>" + PR.t("最近读完") + '</h3><ul class="done-list">' + done.map((x) => '<li><a href="/read/' + encodeURIComponent(x.pid) + '">' + PR.esc(x.title) + "</a><span>" + (x.at ? PR.esc(PR.relTime(x.at)) : "") + "</span></li>").join("") + "</ul>";
    box.innerHTML = h + "</div>";
  }

  TOOLS.notes = { title: PR.t("全部笔记"), icon: "note", render: renderNotes, enter: () => { data = null; review = null; } };
  TOOLS.stats = { title: PR.t("阅读统计"), icon: "log", render: renderStats, enter: () => { stats = null; } };

  const list = PR.$("#list");
  list.addEventListener("click", (e) => {
    if (L.view !== "notes" || !data) return;
    const k = e.target.closest("[data-nk]"), c = e.target.closest("[data-nc]"), t = e.target.closest("[data-nt]");
    if (k) { ui.kind = k.dataset.nk; save(); return renderNotes(list); }
    if (c) { ui.color = c.dataset.nc; save(); return renderNotes(list); }
    if (!t) return;
    const act = t.dataset.nt;
    if (act === "review" || act === "again") { review = pickReview(); if (!review.length) PR.toast(PR.t("还没有可回顾的划线或笔记")); renderNotes(list); }
    if (act === "noreview") { review = null; renderNotes(list); }
    if (act === "reload") { data = null; renderNotes(list); }
    if (act === "md") {
      const items = filtered();
      if (!items.length) return PR.toast(PR.t("没有可导出的笔记"));
      const a = PR.el("a", { href: URL.createObjectURL(new Blob([notesMarkdown(items)], { type: "text/markdown;charset=utf-8" })), download: PR.t("文献笔记汇总-{date}.md", { date: localDay(new Date()) }) });
      document.body.appendChild(a); a.click(); a.remove();
    }
  });
  list.addEventListener("change", (e) => {
    if (L.view !== "notes") return;
    if (e.target.matches("[data-ncat]")) { ui.cat = e.target.value; save(); renderNotes(list); }
    if (e.target.matches("[data-nsort]")) { ui.sort = e.target.value; save(); renderNotes(list); }
  });

  /* 接到 app.js 的 L.render 外面：工具视图不画论文列表；轮询刷新（每 15 秒）时别重画、别丢滚动位置，切进来或搜索词变了才重画 */
  const render0 = L.render;
  let lastView = null, lastQ = null;
  L.render = function () {
    const tool = TOOLS[L.view];
    PR.$(".main").classList.toggle("tool-view", !!tool);
    if (!tool) { lastView = null; return render0(); }
    PR.renderSide();
    if (lastView === L.view && lastQ === L.q && list.firstElementChild) return;
    if (lastView !== L.view) tool.enter();
    lastView = L.view; lastQ = L.q;
    if (L.picking) L.endPick();
    if (L.selected) L.select(null);
    PR.$("#viewTitle").textContent = tool.title;
    PR.$("#count").textContent = "";
    tool.render(list);
  };

  /* 侧栏最上面加一组：全部笔记、阅读统计 */
  const side0 = PR.renderSide;
  PR.renderSide = function () {
    side0();
    const box = PR.$("#side");
    if (!box || box.querySelector(".sgroup.tools")) return;
    const nNotes = L.items.reduce((n, i) => n + (i.notes || 0) + (i.highlights || 0) + (i.has_paper_note ? 1 : 0), 0);
    const row = (k, t, n) => '<button class="srow' + (L.view === k ? " on" : "") + '" data-tool="' + k + '">' + PR.icon(t.icon, "sm") + '<span class="t">' + t.title + "</span>" + (n ? '<span class="n">' + n + "</span>" : "") + "</button>";
    box.insertAdjacentHTML("afterbegin", '<div class="sgroup tools">' + row("notes", TOOLS.notes, nNotes) + row("stats", TOOLS.stats) + "</div>");
  };
  PR.$("#side").addEventListener("click", (e) => {
    const t = e.target.closest("[data-tool]");
    if (!t) return;
    e.stopPropagation();
    L.view = t.dataset.tool; L.tag = null;
    L.render();
  }, true);
})(window.PR);
