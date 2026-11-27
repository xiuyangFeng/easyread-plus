/* 朗读：用浏览器 / 系统自带的语音（不调用任何付费服务），从当前读到的那段开始往下念，念到哪跟到哪。
   键 V 开 / 关，Esc 停止，阅读设置里能调语速。正文显示原文时念原文，否则念译文。长句拆开念，避开 Chrome 对超长段落的截断。 */
(function (PR) {
  "use strict";
  const S = PR.state;
  let queue = [], qi = 0, on = false, curEl = null, lang = "zh-CN";

  const synth = () => window.speechSynthesis;
  const LANGS = { zh: "zh-CN", "zh-Hant": "zh-TW", en: "en-US", ja: "ja-JP", ko: "ko-KR" };

  function pickVoice() {
    const vs = synth().getVoices() || [];
    const base = lang.split("-")[0];
    return vs.find((v) => v.lang.replace("_", "-").toLowerCase() === lang.toLowerCase()) || vs.find((v) => v.lang.toLowerCase().startsWith(base)) || null;
  }

  /* 朗读用的文字：标题带编号，段落用译文（优先“我的修改”）或原文，列表逐条，图表读题注；公式跳过。 */
  function texts(original) {
    const out = [];
    const pick = (key, en) => PR.plain((original ? en : PR.textFor(key)) || "");
    for (const b of S.paper.blocks || []) {
      if (!b || !b.id) continue;
      if (b.type === "heading" || b.type === "references") {
        const t = pick(b.id, b.en);
        if (t) out.push([b.id, (b.num ? b.num + ", " : "") + t]);
      } else if (b.type === "para") {
        const t = pick(b.id, b.en);
        if (t) out.push([b.id, t]);
      } else if (b.type === "list") {
        (b.items || []).forEach((it, i) => {
          const t = pick(b.id + "#" + i, it && it.en);
          if (t) out.push([b.id, t]);
        });
      } else if (b.type === "figure" || b.type === "table") {
        const t = pick(b.id + "#caption", b.caption_en);
        if (t) out.push([b.id, t]);
      }
    }
    return out;
  }

  function chunks(t) {  // 按句子拆成 ≤160 字的小段
    const parts = t.replace(/([。！？；.!?;])/g, "$1\u0001").split("\u0001");  // i18n-ok 句末标点
    const out = [];
    let buf = "";
    for (let p of parts) {
      while (p.length > 160) { out.push(p.slice(0, 160)); p = p.slice(160); }
      if ((buf + p).length > 160) { if (buf) out.push(buf); buf = p; }
      else buf += p;
    }
    if (buf) out.push(buf);
    return out;
  }

  function highlight(id) {
    if (curEl) curEl.classList.remove("tts-on");
    curEl = document.getElementById("b-" + id);
    if (curEl) {
      curEl.classList.add("tts-on");
      const r = curEl.getBoundingClientRect();
      if (r.bottom < 80 || r.top > innerHeight - 80) PR.centerOn(curEl);
    }
  }

  function speakNext() {
    if (!on || qi >= queue.length) return PR.ttsStop(true);
    const [id, text] = queue[qi];
    highlight(id);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = Math.max(0.7, Math.min(1.6, PR.prefs.ttsRate || 1));
    const v = pickVoice();
    if (v) u.voice = v;
    u.onend = () => { if (!on) return; qi++; setTimeout(speakNext, 120); };
    u.onerror = () => { if (on) { qi++; setTimeout(speakNext, 300); } };
    synth().speak(u);
  }

  PR.ttsStart = function () {
    if (!synth() || !window.SpeechSynthesisUtterance) return PR.toast(PR.t("这个浏览器不支持语音朗读"));
    PR.ttsStop(true);
    PR.finishPaperChunks?.();  // 长论文分批补正文：要念到后面，正文得都在
    const original = PR.readingView && PR.readingView() === "original";
    lang = original ? "en-US" : LANGS[document.documentElement.dataset.target || "zh"] || document.documentElement.dataset.target || "zh-CN";
    const all = texts(original);
    if (!all.length) return PR.toast(PR.t("这篇还没有可朗读的文字"));
    const cur = (PR.currentBlock && PR.currentBlock()) || PR.readingBlock();
    let start = all.findIndex(([id]) => id === cur);
    if (start < 0) {  // 从公式、图片上开始：往后找最近的文字段
      const o = PR.order[cur] != null ? PR.order[cur] : -1;
      start = Math.max(0, all.findIndex(([id]) => (PR.order[id] ?? 0) >= o));
    }
    queue = [];
    all.slice(start).forEach(([id, t]) => chunks(t).forEach((c) => queue.push([id, c])));
    qi = 0;
    on = true;
    document.body.classList.add("tts-on");
    document.body.style.setProperty("--tts-label", JSON.stringify(PR.keyOf("tts") ? PR.t("朗读中 · {key} 停止", { key: PR.keyOf("tts") }) : PR.t("朗读中 · Esc 停止")));
    speakNext();
  };
  PR.ttsStop = function (silent) {
    const was = on;
    on = false;
    queue = [];
    if (synth()) synth().cancel();
    if (curEl) curEl.classList.remove("tts-on");
    curEl = null;
    document.body.classList.remove("tts-on");
    if (was && !silent) PR.toast(PR.t("朗读已停止"));
  };
  PR.ttsToggle = function () { on ? PR.ttsStop() : PR.ttsStart(); };
  PR.ttsActive = () => on;

  document.addEventListener("keydown", (e) => {  // 第一下 Esc 先停朗读
    if (on && e.key === "Escape" && !e.target.closest("input, textarea, [contenteditable]")) { e.preventDefault(); e.stopImmediatePropagation(); PR.ttsStop(); }
  }, true);
  window.addEventListener("beforeunload", () => synth() && synth().cancel());
})(window.PR);
