/* 段落主旨（gist.json）：每段一句话、它在论证里的角色、和上一段怎么接。
   - 宽屏时排在正文左边的留白里（右边是批注，互不挤），一条条往下错开不重叠；左边放不下就成段首一行小字。
   - “只看主旨”：正文收成一行行主旨，按章节扫一遍论证骨架；点一行展开那段，再点收起。
   - 双击主旨可以改（存成 by=me，重新生成不覆盖）；段落“⋯”菜单里可以让模型重写这一段。
   - 生成任务（整篇 / 一段 / 只重新提炼论点）在服务端单独跑，这里轮询进度，发 gist-job 事件给脉络面板。
   角色、承接是模型按固定词表写进 gist.json 的中文值，显示时再查 ROLE_T / LINK_T 译成界面语言。 */
(function (PR) {
  "use strict";
  const S = PR.state;
  const body = document.body;

  PR.GIST_ROLES = ["概述", "背景", "问题", "思路", "方法", "设定", "结果", "对比", "解释", "局限", "结论"];  // i18n-ok 数据值，和 gist.py 的 ROLES 一致
  const ROLE_CLS = { 概述: "sum", 背景: "bg", 问题: "prob", 思路: "idea", 方法: "meth", 设定: "set", 结果: "res", 对比: "cmp", 解释: "exp", 局限: "lim", 结论: "con" };
  const ROLE_T = { 概述: PR.t("概述"), 背景: PR.t("背景"), 问题: PR.t("问题"), 思路: PR.t("思路"), 方法: PR.t("方法"), 设定: PR.t("设定"),
    结果: PR.t("结果"), 对比: PR.t("对比"), 解释: PR.t("解释"), 局限: PR.t("局限"), 结论: PR.t("结论") };
  const LINK_T = { 开启: PR.t("开启"), 递进: PR.t("递进"), 转折: PR.t("转折"), 举例: PR.t("举例"), 证据: PR.t("证据"), 细化: PR.t("细化"), 并列: PR.t("并列"), 总结: PR.t("总结"),
    对照: PR.t("对照"), 推广: PR.t("推广"), 互证: PR.t("互证"), 补充: PR.t("补充"), 反差: PR.t("反差"),
    主结论: PR.t("主结论"), 方法主张: PR.t("方法主张"), 次要结论: PR.t("次要结论") };
  PR.roleCls = (role) => "r-" + (ROLE_CLS[role] || "none");
  const REL_CLS = { 对照: "cmp", 递进: "up", 推广: "gen", 细化: "fine", 互证: "co", 补充: "add", 反差: "anti" };
  PR.relCls = (rel) => "rel-" + (REL_CLS[rel] || "add");
  PR.roleName = (role) => ROLE_T[role] || role || "";
  PR.gistWord = (w) => LINK_T[w] || w || "";  // 承接、图表关系、论点类别
  const FIRST = "开启";  // i18n-ok 数据值：本节第一段

  PR.gists = () => (S.gist && S.gist.blocks) || {};
  PR.hasGists = () => Object.keys(PR.gists()).length > 0;
  const on = () => PR.feature("gist") && (PR.prefs.gist !== false || body.classList.contains("gist-skim"));

  /* 和服务端 gist.outline 一样取这段的文字：读者改过的译文优先，列表各项连起来，去掉首尾空白 */
  PR.gistSource = function (b) {
    if (!b) return "";
    if (b.type === "list") return (b.items || []).map((_, i) => PR.textFor(b.id + "#" + i)).join("\n").trim();
    return (PR.textFor(b.id) || "").trim();
  };
  PR.gistStale = function (id) {
    const e = PR.gists()[id];
    return !!(e && e.h && e.h !== PR.hashText(PR.gistSource(PR.blockById[id])));
  };

  function gistHtml(id, e) {
    const link = e.link && e.link !== FIRST ? '<span class="g-link">' + PR.esc(PR.gistWord(e.link)) + "</span>" : "";
    const why = e.why ? e.why : e.by === "me" ? PR.t("我改过的主旨") : "";
    return '<div class="gist' + (e.by === "me" ? " mine" : "") + '" data-gid="' + PR.esc(id) + '" title="' + PR.esc(why ? PR.t("{why}（双击修改）", { why }) : PR.t("双击修改")) + '">' +
      '<span class="g-meta">' + (e.role ? '<span class="g-role ' + PR.roleCls(e.role) + '">' + PR.esc(PR.roleName(e.role)) + "</span>" : "") + link + "</span>" +
      '<span class="g-text">' + PR.esc(e.gist) + "</span>" +
      (PR.gistStale(id) ? '<span class="g-stale" title="' + PR.esc(PR.t("这段译文后来改过，主旨可能过时；在“脉络”面板里点“补全”会重写")) + '">' + PR.t("可能过时") + "</span>" : "") + "</div>";
  }

  function clear(scope) {
    PR.$$(".gist, .gist-sec, .gist-story", scope || PR.$("#paper")).forEach((x) => x.remove());
    PR.$$(".has-gist", scope || PR.$("#paper")).forEach((x) => x.classList.remove("has-gist"));
  }

  /* scope：还没插进正文的一批块（paper-chunks.js 分批补正文时），不给就在整篇正文里找 */
  function addTo(id, scope) {
    const e = PR.gists()[id];
    const el = scope ? scope.querySelector("#b-" + CSS.escape(id)) : document.getElementById("b-" + id);
    if (!e || !el || el.querySelector(":scope > .gist")) return;
    el.insertAdjacentHTML("afterbegin", gistHtml(id, e));
    el.classList.add("has-gist");
  }
  function addSections(scope) {
    const secs = (S.gist && S.gist.sections) || {};
    for (const [hid, s] of Object.entries(secs)) {
      const el = scope ? scope.querySelector("#b-" + CSS.escape(hid)) : document.getElementById("b-" + hid);
      if (el && s.gist && !el.querySelector(":scope > .gist-sec")) el.insertAdjacentHTML("beforeend", '<div class="gist-sec">' + PR.esc(s.gist) + "</div>");
    }
  }

  PR.renderGists = function () {
    clear();
    body.classList.toggle("has-gists", PR.hasGists());
    if (!on() || !PR.hasGists()) { body.classList.remove("gist-on", "gist-side"); return; }
    body.classList.add("gist-on");
    Object.keys(PR.gists()).forEach((id) => addTo(id));
    // 只看主旨时，标题下面带上“这一节在做什么”，最前面是全文故事线
    addSections();
    const head = PR.$("#paper .paper-head");
    if (head && S.gist.story) head.insertAdjacentHTML("beforeend", '<div class="gist-story"><b>' + PR.t("故事线") + "</b>" + PR.esc(S.gist.story) + "</div>");
    layout();
  };

  /* 左侧留白够宽（≥150px）就排在左边，按段落位置往下错开、不重叠 */
  function layout() {
    const paper = PR.$("#paper");
    const list = PR.$$("#paper > .blk > .gist");
    if (!list.length) return;
    const skim = body.classList.contains("gist-skim");
    const avail = paper.getBoundingClientRect().left - 28;
    const side = !skim && avail >= 150;
    body.classList.toggle("gist-side", side);
    list.forEach((g) => { g.style.top = ""; });
    if (!side) return;
    paper.style.setProperty("--gist-w", Math.min(232, avail - 6) + "px");
    const tops = list.map((g) => g.getBoundingClientRect().top);
    const hs = list.map((g) => g.offsetHeight);
    let bottom = -Infinity;
    list.forEach((g, i) => {
      const want = Math.max(tops[i], bottom + 8);
      if (want - tops[i] > 0.5) g.style.top = Math.round(want - tops[i]) + "px";
      bottom = want + hs[i];
    });
  }
  PR.layoutGists = layout;

  /* ---------- 只看主旨 ---------- */
  let pill = null;
  PR.skimOn = () => body.classList.contains("gist-skim");
  PR.toggleSkim = function (force) {
    const want = force != null ? force : !PR.skimOn();
    if (want && !PR.hasGists()) { PR.toast(PR.t("还没有段落主旨：在侧栏打开“脉络”生成")); return; }
    if (want) PR.finishPaperChunks?.();  // 长论文分批补正文：只看主旨要整篇都在
    // 记住正在读的段：切换后它（或它前面最近一条主旨）还在屏幕同一位置
    const anchor = nearestGisted(PR.readingBlock && PR.readingBlock());
    const node = anchor && document.getElementById("b-" + anchor);
    const before = node ? node.getBoundingClientRect().top : 0;
    body.classList.toggle("gist-skim", want);
    PR.$$("#paper .blk.open").forEach((x) => x.classList.remove("open"));
    PR.renderGists();
    if (want) showPill(); else if (pill) { pill.remove(); pill = null; }
    if (node) window.scrollBy(0, node.getBoundingClientRect().top - before);
    PR.$$('[data-mp="skim"]').forEach((b) => b.classList.toggle("on", want));
    if (!want) { PR.fitWide(); PR.renderMargin(); }
    PR.emit("skim", want);
  };
  function nearestGisted(id) {
    const blocks = S.paper.blocks || [];
    let i = PR.order[id];
    if (i == null) return id;
    for (; i >= 0; i--) { const b = blocks[i]; if (b && (PR.gists()[b.id] || b.type === "heading")) return b.id; }
    return id;
  }
  PR.nearestGisted = nearestGisted;
  function showPill() {
    if (pill) return;
    const n = Object.keys(PR.gists()).length;
    const key = PR.keyOf("skim");
    pill = PR.el("div", { id: "skimbar" }, "<span>" + PR.t("只看主旨 · {n} 段 · 点一行展开", { n }) + '</span><button class="btn sm" data-s="all">' + PR.t("全部展开") + "</button>" +
      '<button class="btn sm" data-s="exit">' + (key ? PR.t("回到正文（{key}）", { key }) : PR.t("回到正文")) + "</button>");
    pill.addEventListener("click", (e) => {
      const b = e.target.closest("[data-s]");
      if (!b) return;
      if (b.dataset.s === "exit") PR.toggleSkim(false);
      if (b.dataset.s === "all") {
        const all = PR.$$("#paper .has-gist");
        const open = all.some((x) => !x.classList.contains("open"));
        all.forEach((x) => x.classList.toggle("open", open));
        b.textContent = open ? PR.t("全部收起") : PR.t("全部展开");
      }
    });
    document.body.appendChild(pill);
  }
  /* 只看主旨时：点主旨行展开 / 收起那段（不触发段落操作条） */
  PR.$("#paper").addEventListener("click", (e) => {
    if (!PR.skimOn()) return;
    const g = e.target.closest(".gist");
    const blk = e.target.closest("#paper > .has-gist");
    if (!blk || (!g && blk.classList.contains("open"))) return;
    if (e.target.closest("input, select, button")) return;
    e.stopPropagation();
    blk.classList.toggle("open");
  }, true);

  /* ---------- 改主旨 ---------- */
  PR.$("#paper").addEventListener("dblclick", (e) => {
    const g = e.target.closest(".gist");
    if (!g) return;
    e.stopPropagation();
    getSelection().removeAllRanges();
    if (PR.store.mode !== "server") return PR.toast(PR.t("离线版不能改主旨"));
    editGist(g);
  }, true);
  function editGist(g) {
    const id = g.dataset.gid, e = PR.gists()[id];
    if (!e || g.classList.contains("editing")) return;
    g.classList.add("editing");
    g.innerHTML = '<select class="input">' + PR.GIST_ROLES.map((r) => '<option value="' + PR.esc(r) + '"' + (r === e.role ? " selected" : "") + ">" + PR.esc(PR.roleName(r)) + "</option>").join("") + "</select>" +
      '<input class="input" maxlength="60" value="' + PR.esc(e.gist) + '">' +
      '<span class="g-acts"><button class="btn sm" data-g="save">' + PR.t("保存") + '</button><button class="btn sm" data-g="cancel">' + PR.t("取消") + "</button>" +
      (e.by === "me" ? '<button class="btn sm" data-g="revert" title="' + PR.esc(PR.t("换回 AI 写的版本")) + '">' + PR.t("恢复 AI 版") + "</button>" : "") + "</span>";
    const inp = g.querySelector("input"), sel = g.querySelector("select");
    inp.focus(); inp.select();
    const done = async (act) => {
      if (act === "cancel") { g.outerHTML = gistHtml(id, e); layout(); return; }
      try {
        const r = await PR.api("/api/p/" + PR.pid + "/gist-edit", { method: "POST", body: act === "revert" ? { block: id, revert: true } : { block: id, gist: inp.value, role: sel.value } });
        S.gist.blocks = S.gist.blocks || {};
        if (r.entry && r.entry.gist) S.gist.blocks[id] = r.entry; else delete S.gist.blocks[id];
        S.versions.gist = (r.versions || {}).gist || S.versions.gist;
        PR.renderGists(); PR.emit("gist-changed");
        PR.toast(act === "revert" ? PR.t("已换回 AI 写的主旨") : PR.t("主旨已保存"));
      } catch (err) { PR.toast(PR.t("没保存上：{msg}", { msg: PR.esc(err.message) })); }
    };
    g.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (ev.key === "Enter") { ev.preventDefault(); done("save"); }
      if (ev.key === "Escape") { ev.preventDefault(); done("cancel"); }
    });
    g.addEventListener("click", (ev) => { ev.stopPropagation(); const b = ev.target.closest("[data-g]"); if (b) done(b.dataset.g); });
  }

  /* ---------- 生成任务 ---------- */
  PR.gistJob = null;
  let pollT = null;
  PR.gistRun = async function (mode, block) {
    if (!PR.canAsk()) return PR.toast(PR.t("离线版或还没设置模型，不能生成主旨"));
    try {
      const job = await PR.api("/api/p/" + PR.pid + "/gist", { method: "POST", body: { mode: mode || "missing", block } });
      track(job);
    } catch (e) { PR.toast(PR.t("没开始：{msg}", { msg: PR.esc(e.message) })); }
  };
  PR.gistStop = () => PR.api("/api/p/" + PR.pid + "/gist", { method: "POST", body: { cancel: true } }).catch(() => {});
  function track(job) {
    PR.gistJob = job;
    PR.emit("gist-job", job);
    clearInterval(pollT);
    pollT = setInterval(async () => {
      let list;
      try { list = (await PR.api("/api/jobs?pid=" + encodeURIComponent(PR.pid))).jobs; } catch (e) { return; }
      const j = list.find((x) => x.id === job.id) || job;
      const finished = !list.find((x) => x.id === job.id) || ["done", "error"].includes(j.state);
      PR.gistJob = finished ? null : j;
      if (!finished) { PR.emit("gist-job", j); PR.poll(); return; }  // 边写边显示
      clearInterval(pollT);
      await PR.poll();
      PR.emit("gist-job", null);
      PR.toast(j.state === "error" ? PR.t("主旨没生成完：{msg}", { msg: PR.esc(j.message) })
        : j.mode === "block" ? PR.t("这段的主旨已重写") : PR.t("主旨与脉络：{msg}", { msg: PR.esc(j.message) }), null, 6000);
    }, 1500);
  }
  /* 打开页面时，如果这篇正在生成（比如翻译完自动开始的），接上进度 */
  async function resume() {
    if (PR.store.mode !== "server") return;
    try {
      const j = (await PR.api("/api/jobs?pid=" + encodeURIComponent(PR.pid))).jobs.find((x) => x.kind === "gist" && ["queued", "running"].includes(x.state));
      if (j) track(j);
    } catch (e) { /* 服务没开 */ }
  }

  /* 段落菜单里的“重写这段主旨” */
  PR.gistAction = function (id) {
    const b = PR.blockById[id];
    if (!b || !["para", "list"].includes(b.type) || !PR.feature("gist") || !PR.canAsk() || PR.gistSource(b).length < 24) return null;
    return { k: "gist", label: PR.gists()[id] ? PR.t("让模型重写这段主旨") : PR.t("让模型写这段主旨"), icon: "redo", menuOnly: true, fn: () => PR.gistRun("block", id) };
  };

  PR.on("rendered", () => { PR.renderGists(); });
  PR.on("paper-chunk", (fragment) => {  // 分批补进来的正文：插进页面之前先带上主旨
    if (!on() || !PR.hasGists()) return;
    for (const el of fragment.children || []) if (el.matches(".blk[data-id]")) addTo(el.dataset.id, fragment);
    addSections(fragment);
    requestAnimationFrame(layout);
  });
  PR.on("block-rendered", (id) => {  // 改译文后这一块重排了：主旨补回去，顺便看看是不是过时了
    const el = document.getElementById("b-" + id);
    if (!el || !on()) return;
    addTo(id); layout();
  });
  PR.on("remote", (changed) => { if (changed.includes("gist")) { PR.renderGists(); PR.emit("gist-changed"); } });
  PR.on("dock-shown", () => requestAnimationFrame(layout));  // 侧栏开合，版心挪了位置
  PR.on("ui-changed", () => PR.renderGists());
  window.addEventListener("resize", PR.debounce(layout, 150));
  if (document.fonts) document.fonts.ready.then(layout);
  new ResizeObserver(PR.debounce(layout, 120)).observe(PR.$("#paper"));
  setTimeout(resume, 1200);
})(window.PR);
