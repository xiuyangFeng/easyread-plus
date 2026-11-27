/* 侧栏“随文看图”标签：图跟着阅读位置走 + 本段脉络。
   上半部分放图：读到提到“图 N”的段落时换成这些图；一张占满，两张按长宽比自动并排或上下，三张以上（或点“聚焦”）一张大图加一排小图。
   下半部分放脉络：正在读的这段前后几段的主旨和承接、上面这几张图和别的图表 / 结果之间的关系、它们所在的结果链；点哪个就跳过去或在上面换图。
   中间的分隔条可以拖。侧栏关着、宽屏时读到提图的段会自动打开（可在面板里关掉“自动”）；侧栏开着别的标签时不抢位置。
   面板放在 reader-dock.js 的侧栏里（键 figs）；PDF 原页、图表总览、钉住的单张图仍用侧栏原有的标签。 */
(function (PR) {
  "use strict";
  const S = PR.state;
  const body = document.body;
  const panel = PR.$("#figpanel");
  if (!panel) return;

  const saved = PR.ls.get("easyread-fp", {});
  let auto = saved.auto !== false;     // 读到“图 N”时自动打开
  let refBlocks = [];                  // [{id, el, figs}]，正文里提到了图的块，按文中顺序
  let shown = [];                      // 面板里正在显示的图（figure / table 块 id）
  let from = null;                     // 是哪一段提到的
  let dismissed = "";                  // 用户关掉面板时显示的那组图：读到同一组不再自己弹出来
  let lastActive = null;               // 上次同步时正在读的那段：只有换了段才换图，免得盖掉手动点开的图
  let focus = null;                    // 几张图里“聚焦”的那张
  let hold = 0;                        // 侧栏刚打开、正文正在让位重排：这段时间里阅读线扫过的段不算“读到别处”

  const visible = () => PR.dockVisible && PR.dockVisible("figs");
  const keyOf = (ids) => ids.join(",");
  const readKey = (r) => (r ? r.id : "-" + ((PR.nearestGisted ? PR.nearestGisted(PR.readingBlock()) : PR.readingBlock()) || ""));
  const wide = () => innerWidth >= 1180;  // 窄屏时侧栏盖在正文上，不自动弹

  panel.innerHTML =
    '<div class="fp-head"><b class="fp-title">' + PR.t("看图") + '</b><button class="fp-from" data-fp="from" title="' + PR.esc(PR.t("跳回提到这些图的段落")) + '"></button>' +
    '<span class="grow"></span>' +
    '<label class="pv-follow" title="' + PR.esc(PR.t("侧栏关着时，读到提到“图 N”的段落自动打开")) + '"><input type="checkbox"' + (auto ? " checked" : "") + "> " + PR.t("自动") + "</label></div>" +
    '<div class="fp-top"></div><div class="fp-split" title="' + PR.esc(PR.t("拖动调整图和脉络的上下比例（双击恢复）")) + '"></div><div class="fp-bottom"></div>';
  const top = panel.querySelector(".fp-top");
  const titleEl = panel.querySelector(".fp-title");
  const bottom = panel.querySelector(".fp-bottom");
  const fromBtn = panel.querySelector(".fp-from");
  panel.querySelector(".pv-follow input").addEventListener("change", (e) => {
    auto = e.target.checked;
    PR.ls.set("easyread-fp", Object.assign(PR.ls.get("easyread-fp", {}), { auto }));
  });

  /* 正文重排后重新收集：哪些块提到了哪些图（取渲染后的链接，改过的译文、对照的原文都算） */
  function collect() {
    refBlocks = [];
    for (const el of PR.$$("#paper > .blk")) {
      const id = el.dataset.id;
      const figs = [];
      el.querySelectorAll('a.xref[data-kind="fig"], a.xref[data-kind="tab"]').forEach((a) => {
        const fid = (PR.xindex[a.dataset.kind] || {})[a.dataset.key];
        if (fid && fid !== id && !figs.includes(fid) && PR.media.isMedia(PR.blockById[fid])) figs.push(fid);
      });
      if (figs.length) refBlocks.push({ id, el, figs });
    }
  }

  /* 正在读的、提到了图的那段：先看点中的段，再看阅读线（视口 30%）穿过的段，再看屏幕上半部离阅读线最近的 */
  function activeRef() {
    const cur = PR.currentBlock && PR.currentBlock();
    if (cur) { const r = refBlocks.find((x) => x.id === cur); if (r) return r; }
    const bar = (PR.$("#bar") || {}).offsetHeight || 0;
    const line = innerHeight * 0.3, low = innerHeight * 0.62;
    let best = null, dist = Infinity;
    for (const r of refBlocks) {
      if (!r.el.isConnected) continue;
      const rc = r.el.getBoundingClientRect();
      if (rc.top > low) break;
      if (rc.bottom < bar + 20) continue;
      if (rc.top <= line && rc.bottom >= line) return r;
      const d = Math.min(Math.abs(rc.top - line), Math.abs(rc.bottom - line));
      if (d < dist) { dist = d; best = r; }
    }
    return best;
  }

  /* 面板开着：附近提到了图就上图下脉络；读到没提图的地方，有脉络就把图收起、脉络占满（没有脉络时图留着） */
  PR.syncFigs = function () {
    if (!PR.feature("figs")) return;
    const r = refBlocks.length ? activeRef() : null;
    if (visible()) {
      const key = readKey(r);
      if (key === lastActive) return;
      lastActive = key;
      if (Date.now() < hold) return;
      if (r) { if (keyOf(r.figs) !== keyOf(shown) || r.id !== from) show(r.figs, r.id); }
      else if (shown.length && ctxOn()) show([], null);
      return;
    }
    if (!r || PR.dockOpen()) return;  // 侧栏开着别的标签：不抢
    if (auto && wide() && keyOf(r.figs) !== dismissed && !body.classList.contains("drawer-open") && !(PR.skimOn && PR.skimOn())) {
      lastActive = r.id;
      show(r.figs, r.id);
      PR.openSide("figs");
    }
  };

  PR.toggleFigs = function (force) {
    const open = force != null ? force : !visible();
    if (!open) return PR.closeDockTab("figs");
    const r = activeRef();
    lastActive = readKey(r);
    if (r) show(r.figs, r.id); else if (ctxOn()) show([], null); else if (!shown.length) render();
    PR.openSide("figs");
  };

  /* 正文里点“图 N”：面板开着就在面板里看（不跳走），返回 true；没开就照常跳到图 */
  PR.figShow = function (fid, srcBlock) {
    if (!visible() || !PR.media.isMedia(PR.blockById[fid])) return false;
    lastActive = readKey(activeRef());
    if (!shown.includes(fid)) {
      const r = srcBlock && refBlocks.find((x) => x.id === srcBlock);
      show(r && r.figs.includes(fid) ? r.figs : [fid], srcBlock || from);
    } else if (shown.length > 2) { focus = fid; render(); }
    flash(fid);
    return true;
  };

  function flash(fid) {
    const card = top.querySelector('.fp-fig[data-id="' + CSS.escape(fid) + '"]');
    if (card) { card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash"); }
  }
  function show(ids, src) {
    shown = ids.slice();
    from = src || null;
    focus = null;
    render();
  }
  /* 在上半部分看某张图：已经在就聚焦它；pair 给了就两张一起摆出来对比 */
  function showFig(fid, pair) {
    if (!PR.blockById[fid]) return;
    if (pair && PR.media.isMedia(PR.blockById[pair]) && pair !== fid) { shown = [pair, fid]; focus = null; }
    else if (shown.includes(fid)) focus = shown.length > 1 ? fid : null;
    else { shown = [fid]; focus = null; }
    lastActive = readKey(activeRef());
    render();
    flash(fid);
  }

  const floatInfo = (id) => ((S.gist || {}).floats || {})[id] || null;
  const labelOf = (id) => (PR.blockById[id] ? PR.media.label(PR.blockById[id]) : id);
  const capOf = (id) => PR.textFor(id + "#caption") || PR.blockById[id]?.caption_en || "";

  function mediaHtml(b, label) {
    if (b.type === "table") return PR.media.thumbnail(b);
    const translated = PR.readingView?.() !== "original" && PR.hasTranslatedFigure?.(b) ? b.translated_image.src : "";
    const src = translated || b.src;
    return src ? '<img src="' + PR.esc(PR.imageUrl(src)) + '" alt="' + PR.esc(label) + '" decoding="async">'
      : '<button class="fig-missing" data-fp="page">' + PR.t("图见原文第 {page} 页（点击查看）", { page: b.page }) + "</button>";
  }

  function figHtml(id, opts) {
    const b = PR.blockById[id];
    const cap = capOf(id);
    const m = cap.match(/^([^：:]{1,12})[：:.．]\s*/);
    const label = labelOf(id);
    const info = floatInfo(id);
    if (opts && opts.thumb) {
      return '<button class="fp-thumb" data-fp="focus" data-id="' + PR.esc(id) + '" title="' + PR.esc(label + (info && info.q ? PR.t("：") + info.q : "")) + '">' +
        (b.type === "figure" && b.src ? '<img src="' + PR.esc(PR.imageUrl(b.src)) + '" alt="" decoding="async">' : "") + "<span>" + PR.esc(label) + "</span></button>";
    }
    const many = shown.length > 1;
    return '<figure class="fp-fig" data-id="' + PR.esc(id) + '">' +
      '<div class="fp-bar"><b>' + PR.esc(label) + '</b><span class="pg">p.' + b.page + '</span><span class="grow"></span>' +
      (many ? '<button class="btn sm" data-fp="focus" title="' + PR.esc(focus === id ? PR.t("回到并排") : PR.t("只看这张，其余缩成小图")) + '">' + (focus === id ? PR.t("并排") : PR.t("聚焦")) + "</button>" : "") +
      '<button class="btn sm" data-fp="jump" title="' + PR.esc(PR.t("跳到正文里的这张图")) + '">' + PR.t("定位") + "</button>" +
      '<button class="btn sm" data-fp="pin" title="' + PR.esc(PR.t("在侧栏单独开一个标签，钉住这张图")) + '">' + PR.t("钉住") + "</button></div>" +
      (info && (info.q || info.look) ? '<div class="fp-look" title="' + PR.esc((info.q || "") + (info.look ? "\n" + PR.t("看点：{text}", { text: info.look }) : "")) + '">' + (info.q ? "<b>" + PR.esc(info.q) + "</b>" : "") + (info.look ? "<span>" + PR.t("看点：{text}", { text: PR.esc(info.look) }) + "</span>" : "") + "</div>" : "") +
      '<div class="fp-img' + (b.type === "table" ? " fp-tbl" : "") + '">' + mediaHtml(b, label) + "</div>" +
      (cap ? '<figcaption class="fp-cap" title="' + PR.esc(PR.t("点击展开 / 收起图注")) + '">' + PR.md(m ? cap.slice(m[0].length) : cap, { xref: false, cite: false }) + "</figcaption>" : "") +
      "</figure>";
  }

  function render() {
    const ids = shown.filter((id) => PR.blockById[id]);
    panel.classList.toggle("has-ctx", ctxOn());
    panel.classList.toggle("ctx-only", !ids.length && ctxOn());
    titleEl.textContent = !ids.length && ctxOn() ? PR.t("本段脉络") : PR.t("看图");
    if (!ids.length && ctxOn()) {
      fromBtn.textContent = PR.t("这里没有提到图");
      top.className = "fp-top none"; top.innerHTML = ""; top.style.flexBasis = "";
      renderCtx();
      return;
    }
    if (!ids.length) {
      const all = (S.paper.blocks || []).filter((b) => b && b.type === "figure" && b.num);
      fromBtn.textContent = "";
      top.className = "fp-top empty";
      top.innerHTML = '<div class="fp-empty hint">' + PR.t("读到提到“图 N”的段落时，图会出现在这里；面板开着时在正文里点“图 N”也会在这里打开。") +
        (all.length ? '<div class="fp-all">' + all.map((b) => '<button class="btn sm line" data-fp="pick" data-id="' + PR.esc(b.id) + '">' + PR.esc(labelOf(b.id)) + "</button>").join("") + "</div>" : "") + "</div>";
      renderCtx();
      return;
    }
    const fb = from && PR.blockById[from];
    const here = activeRef() && activeRef().id === from;
    fromBtn.textContent = fb ? (here ? PR.t("本段提到 {n} 张", { n: ids.length }) : PR.t("上文提到 {n} 张", { n: ids.length })) + (fb.page ? " · p." + fb.page : "") : "";
    // 一张：占满；两张：并排或上下（fit 里按长宽比选）；三张以上或点了“聚焦”：一张大图 + 一排小图
    const multi = ids.length >= 3 || (focus && ids.includes(focus));
    const main = multi ? (focus && ids.includes(focus) ? focus : ids[0]) : null;
    top.className = "fp-top " + (multi ? "multi" : ids.length === 2 ? "two" : "one");
    top.innerHTML = multi
      ? figHtml(main) + '<div class="fp-thumbs">' + ids.filter((x) => x !== main).map((x) => figHtml(x, { thumb: true })).join("") + "</div>"
      : ids.map((x) => figHtml(x)).join("");
    top.querySelectorAll(".fp-img img").forEach((im) => { if (!im.complete) im.addEventListener("load", fit, { once: true }); });
    fit();
    renderCtx();
  }

  /* 上半部分排图：图都按比例完整显示（contain），不滚动。
     两张时比较“并排”和“上下”两种摆法下两张图各自能放多大，取较小那张更大的摆法——两张都看得清。 */
  function fit() {
    top.style.flexBasis = "";  // 先按拖出来的比例（上限）量
    const cards = Array.from(top.querySelectorAll(".fp-fig"));
    if (!cards.length || !top.clientHeight) return;
    const imgs = cards.map((c) => c.querySelector(".fp-img img"));
    const cs = getComputedStyle(top);
    const W = top.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let H = top.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const thumbs = top.querySelector(".fp-thumbs");
    if (thumbs) H -= thumbs.offsetHeight + 8;
    const GAP = 10, PADX = 20;
    const chrome = (c, im) => c.offsetHeight - (im ? im.parentNode.offsetHeight : 0);
    const scaleOf = (im, w, h) => (im && im.naturalWidth ? Math.min(w / im.naturalWidth, h / im.naturalHeight) : 0);
    imgs.forEach((im) => { if (im) im.style.maxHeight = "40px"; });
    if (cards.length === 2 && imgs[0] && imgs[1]) {
      top.classList.remove("row");
      const ch = cards.map((c, i) => chrome(c, imgs[i]));
      const col = Math.min(...imgs.map((im, i) => scaleOf(im, W - PADX, (H - GAP) / 2 - ch[i])));
      const row = Math.min(...imgs.map((im, i) => scaleOf(im, (W - GAP) / 2 - PADX, H - ch[i] * 1.25)));
      top.classList.toggle("row", row > col * 1.05);
    }
    const isRow = top.classList.contains("row");
    cards.forEach((c, i) => {
      const im = imgs[i];
      if (!im) return;
      const share = cards.length === 2 && !isRow ? (H - GAP) / 2 : H;
      im.style.maxHeight = Math.max(80, Math.floor(share - chrome(c, im))) + "px";
    });
    // 图按比例放完还有空：上半部分收到刚好装下，多出来的高度给下面的脉络
    if (panel.classList.contains("has-ctx")) {
      const tr = top.getBoundingClientRect();
      const used = Math.max(...Array.from(top.children).map((c) => c.getBoundingClientRect().bottom)) - tr.top + parseFloat(cs.paddingBottom);
      if (used < tr.height - 16) top.style.flexBasis = Math.ceil(used) + "px";
    }
  }

  /* ---------- 下半部分：本段脉络、图表关系、结果链 ---------- */
  const ctxOn = () => PR.feature("gist") && !!PR.hasGists && PR.hasGists();
  let ctxFor = null;

  function nodeChip(id, pair) {
    const b = PR.blockById[id];
    if (!b) return "";
    if (PR.media.isMedia(b)) {
      return '<button class="fp-node float' + (shown.includes(id) ? " on" : "") + '" data-node="' + PR.esc(id) + '"' + (pair ? ' data-pair="' + PR.esc(pair) + '"' : "") +
        ' title="' + PR.esc((floatInfo(id) || {}).q || labelOf(id)) + '">' + PR.esc(labelOf(id)) + "</button>";
    }
    const g = PR.gists()[id];
    return '<button class="fp-node para' + (id === ctxFor ? " on" : "") + '" data-node="' + PR.esc(id) + '" title="' + PR.esc(g ? g.gist : "") + '">' +
      (g && g.role ? '<span class="g-role ' + PR.roleCls(g.role) + '">' + PR.esc(PR.roleName(g.role)) + "</span>" : "") +
      "<span>" + PR.esc(g ? g.gist.slice(0, 16) + (g.gist.length > 16 ? "…" : "") : "p." + b.page) + "</span></button>";
  }

  function renderCtx() {
    if (!ctxOn()) { bottom.innerHTML = ""; return; }
    const G = S.gist || {};
    const id = PR.nearestGisted((PR.currentBlock && PR.currentBlock()) || PR.readingBlock());
    ctxFor = id;
    const secs = PR.gistOutline ? PR.gistOutline() : [];
    let sec = null, i = -1;
    for (const s of secs) { const k = s.paras.findIndex((p) => p.id === id); if (k >= 0) { sec = s; i = k; break; } }
    if (!sec && secs.length) {  // 停在标题、图、公式上：用它所在那一节（或之前最近的一节）的开头
      const o = PR.order[id] != null ? PR.order[id] : 0;
      sec = secs.filter((s) => s.id === id || PR.order[s.paras[0].id] <= o).pop() || secs[0];
      i = 0;
    }
    let h = "";
    if (panel.classList.contains("ctx-only")) {  // 上文最近提到的图：一键拿回来
      const line = innerHeight * 0.3;
      const prev = refBlocks.filter((x) => x.el.isConnected && x.el.getBoundingClientRect().top < line).pop();
      if (prev) h += '<button class="fp-prevfigs" data-fp="prevfigs" data-id="' + PR.esc(prev.id) + '">' + PR.icon("image", "sm") + PR.t("看上文提到的 {figs}", { figs: prev.figs.map((f) => PR.esc(labelOf(f))).join(PR.t("、")) }) + "</button>";
    }
    if (sec) {
      const full = panel.classList.contains("ctx-only");  // 没有图、脉络占满整个面板：多看几段
      const lo = Math.max(0, i - (full ? 3 : 1)), hi = Math.min(sec.paras.length, i + (full ? 7 : 3));  // 有图时前 1 段、本段、后 2 段，留地方给图表关系
      h += '<div class="fp-ctx-h"><span class="ttl">' + PR.t("本段脉络 · {title}", { title: PR.esc(sec.title) }) + '</span><span class="grow"></span><button class="btn sm" data-fp="map" title="' + PR.esc(PR.t("打开全文脉络")) + '">' + PR.t("全文脉络 ›") + "</button></div>";
      const sg = ((G.sections || {})[sec.id] || {}).gist;
      if (sg && lo === 0) h += '<div class="mp-sec-g">' + PR.esc(sg) + "</div>";
      if (lo > 0) h += '<div class="fp-more hint">' + PR.t("…前面还有 {n} 段", { n: lo }) + "</div>";
      for (let k = lo; k < hi; k++) {
        const p = sec.paras[k], e = PR.gists()[p.id];
        if (k > lo) h += PR.gistLinkRow ? PR.gistLinkRow(e) : "";
        h += e ? '<button class="mp-card ' + PR.roleCls(e.role) + (p.id === id ? " on-read" : "") + '" data-jump="' + PR.esc(p.id) + '"' + (e.why ? ' title="' + PR.esc(e.why) + '"' : "") + ">" +
          (e.role ? '<span class="g-role ' + PR.roleCls(e.role) + '">' + PR.esc(PR.roleName(e.role)) + "</span>" : "") + '<span class="t">' + PR.esc(e.gist) + "</span></button>"
          : '<button class="mp-card missing" data-jump="' + PR.esc(p.id) + '"><span class="t">' + PR.t("（这段还没有主旨）") + "</span></button>";
      }
      if (hi < sec.paras.length) h += '<div class="fp-more hint">' + PR.t("…后面还有 {n} 段", { n: sec.paras.length - hi }) + "</div>";
    }
    // 和上面这几张图、和本段有关的关系
    const focusIds = new Set(shown.concat(id ? [id] : []));
    const links = (G.links || []).filter((l) => focusIds.has(l.from) || focusIds.has(l.to));
    if (links.length) {
      h += '<div class="fp-ctx-h"><span class="ttl">' + PR.t("图表与结果之间") + '</span></div><div class="fp-links">' + links.slice(0, 8).map((l) =>
        '<div class="fp-link ' + PR.relCls(l.rel) + '">' + nodeChip(l.from, l.to) + '<span class="rel">' + PR.esc(PR.gistWord(l.rel)) + " →</span>" + nodeChip(l.to, l.from) +
        (l.note ? '<span class="note">' + PR.esc(l.note) + "</span>" : "") + "</div>").join("") + "</div>";
    }
    // 结果链：上面的图 / 本段在哪条链上
    const chains = (G.chains || []).filter((c) => c.steps.some((st) => focusIds.has(st.id)));
    for (const c of chains.slice(0, 2)) {
      h += '<div class="fp-ctx-h"><span class="ttl">' + PR.t("结果链 · {title}", { title: PR.esc(c.title) }) + "</span></div>" +
        '<div class="fp-chain">' + c.steps.map((st, k) => (k ? '<span class="arr">→</span>' : "") +
          '<span class="step' + (focusIds.has(st.id) ? " here" : "") + '"><span class="k">' + (k + 1) + "</span>" + nodeChip(st.id) +
          (st.note ? '<span class="note">' + PR.esc(st.note) + "</span>" : "") + "</span>").join("") + "</div>" +
        (c.conclusion ? '<div class="fp-concl">⇒ ' + PR.esc(c.conclusion) + "</div>" : "");
    }
    if (!links.length && !chains.length && PR.canAsk() && !G.chains) {
      h += '<div class="hint fp-more">' + PR.t("还没有整理图表之间的关系。") + '<button class="btn sm line" data-fp="relations">' + PR.t("整理") + "</button></div>";
    }
    bottom.innerHTML = h;
    const on = bottom.querySelector(".mp-card.on-read");
    if (on) { const r = on.getBoundingClientRect(), br = bottom.getBoundingClientRect(); if (r.top < br.top || r.bottom > br.bottom) bottom.scrollTop += r.top - br.top - 40; }
  }
  /* 读到别的段：只重画下半部分（上半部分的图留着） */
  const syncCtx = PR.throttle(() => {
    if (!visible() || !ctxOn()) return;
    const id = PR.nearestGisted((PR.currentBlock && PR.currentBlock()) || PR.readingBlock());
    if (id !== ctxFor) renderCtx();
  }, 250);

  /* 上下比例：拖中间的分隔条，记在本机，双击恢复 */
  const split = panel.querySelector(".fp-split");
  const setSplit = (r) => panel.style.setProperty("--fp-top", Math.round(Math.max(25, Math.min(85, r))) + "%");
  setSplit(saved.split || 60);
  const saveSplit = (r) => { saved.split = Math.round(Math.max(25, Math.min(85, r))); PR.ls.set("easyread-fp", Object.assign(PR.ls.get("easyread-fp", {}), { split: saved.split })); };
  split.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    split.setPointerCapture(e.pointerId);
    body.classList.add("resizing-v");
    const box = panel.getBoundingClientRect(), headH = panel.querySelector(".fp-head").offsetHeight;
    let r = saved.split || 60;
    const move = (ev) => { r = ((ev.clientY - box.top - headH) / (box.height - headH)) * 100; setSplit(r); };
    const up = () => {
      split.removeEventListener("pointermove", move); split.removeEventListener("pointerup", up);
      body.classList.remove("resizing-v");
      saveSplit(r); fit();
    };
    split.addEventListener("pointermove", move); split.addEventListener("pointerup", up);
  });
  split.addEventListener("dblclick", () => { saveSplit(60); setSplit(60); fit(); });

  panel.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fp]");
    const fig = e.target.closest(".fp-fig");
    const id = fig && fig.dataset.id;
    if (!b) {
      const cap = e.target.closest(".fp-cap");
      if (cap && !e.target.closest("a")) { cap.classList.toggle("open"); fit(); }
      return;
    }
    const act = b.dataset.fp;
    if (act === "from" && from) PR.jumpTo("b-" + from);
    if (act === "jump" && id) PR.jumpTo("b-" + id);
    if (act === "pin" && id) PR.pinDockFigure(id);
    if (act === "page" && id) { const fb = PR.blockById[id]; PR.openPage(fb.page, id); }
    if (act === "pick") { lastActive = readKey(activeRef()); show([b.dataset.id], null); }
    if (act === "focus") { const fid = b.dataset.id || id; focus = focus === fid ? null : fid; render(); }
    if (act === "map") PR.toggleMap(true);
    if (act === "relations") PR.gistRun("relations");
    if (act === "prevfigs") { const r = refBlocks.find((x) => x.id === b.dataset.id); if (r) { lastActive = readKey(activeRef()); show(r.figs, r.id); } }
  });
  /* 下半部分：段落卡片跳到原文；图表节点在上面换图（关系里的两张图一起摆出来对比），段落跳到原文 */
  bottom.addEventListener("click", (e) => {
    const j = e.target.closest("[data-jump]");
    if (j) { PR.jumpTo("b-" + j.dataset.jump); return; }
    const n = e.target.closest("[data-node]");
    if (!n) return;
    const nid = n.dataset.node, nb = PR.blockById[nid];
    if (PR.media.isMedia(nb)) showFig(nid, n.dataset.pair);
    else PR.jumpTo("b-" + nid);
  });

  PR.on("dock-shown", ({ shown: now, previous }) => {
    if (now.size && !previous.size) hold = Date.now() + 900;
    if (previous.has("figs") && !now.has("figs")) dismissed = keyOf(shown);  // 关掉了：这组图别再自己弹出来
    if (now.has("figs") && !previous.has("figs")) { dismissed = ""; render(); setTimeout(fit, 60); }
  });
  const recollect = PR.debounce(() => { collect(); if (visible()) render(); }, 60);
  PR.on("rendered", recollect);
  PR.on("paper-chunk", recollect);
  PR.on("gist-changed", () => { if (visible()) render(); });
  PR.on("remote", (changed) => { if (changed.includes("gist") && visible()) render(); });
  PR.on("block-rendered", recollect);
  PR.on("ui-changed", () => { if (!PR.feature("figs")) PR.closeDockTab("figs"); });
  PR.$("#paper").addEventListener("click", (e) => { if (!e.target.closest("a")) setTimeout(PR.syncFigs, 0); });  // 点了段落：马上换成这段提到的图
  window.addEventListener("resize", PR.debounce(() => { if (visible()) fit(); }, 150));
  new ResizeObserver(PR.debounce(() => { if (visible()) fit(); }, 120)).observe(panel);
  window.addEventListener("scroll", PR.throttle(PR.syncFigs, 200), { passive: true });
  window.addEventListener("scroll", syncCtx, { passive: true });
  PR.$("#paper").addEventListener("click", () => setTimeout(syncCtx, 0));
  PR.showFig = (fid, pair) => { if (!visible()) { shown = []; PR.openSide("figs"); } showFig(fid, pair); };
})(window.PR);
