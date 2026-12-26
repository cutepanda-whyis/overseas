/* Prism — Bing 搜索结果页注入脚本
 * 在 #b_results 顶部插入 AI 概览卡片，外观对齐原生 Copilot Answer，功能名称自有。 */
(function () {
  'use strict';

  var CARD_ID = 'prism-card-root';
  var MAX_SOURCES = 8;
  var cache = {}; // 同一页面会话内按查询词缓存

  function query() {
    try {
      var u = new URL(location.href);
      var q = u.searchParams.get('q');
      if (q) return q.trim();
    } catch (e) {}
    var input = document.getElementById('sb_form_q');
    return input ? (input.value || '').trim() : '';
  }

  function textOf(el) {
    return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  /* 链接与图标只放行 http(s)：来源 URL 来自页面 DOM，不把 javascript: / data: 直接绑到锚点或 img */
  function safeUrl(u) {
    var raw = String(u || '').trim();
    if (!raw) return '';
    try {
      var base = (typeof location !== 'undefined' && location.href) || undefined;
      var x = new URL(raw, base);
      return (x.protocol === 'https:' || x.protocol === 'http:') ? x.href : '';
    } catch (e) { return ''; }
  }
  function safeLink(u) { return safeUrl(u) || '#'; }

  function faviconOf(li, url) {
    var img = li.querySelector('.b_attribution img, cite img, img[src*="favicon"]');
    if (img && img.getAttribute('src')) {
      var src = safeUrl(img.getAttribute('src'));
      if (src) return src;
    }
    try {
      // 国内版补全体验：不用 Google favicon 服务（国内不可达），直接取来源站点自身图标
      var u = new URL(url);
      return /^https?:$/.test(u.protocol) ? u.origin + '/favicon.ico' : '';
    } catch (e) { return ''; }
  }

  // 从原生结果中抓来源
  function collectSources() {
    var nodes = document.querySelectorAll('#b_results > li.b_algo');
    var out = [];
    for (var i = 0; i < nodes.length && out.length < MAX_SOURCES; i++) {
      var li = nodes[i];
      if (li.classList && li.classList.contains('prism-deduped')) continue;
      var a = li.querySelector('h2 a');
      if (!a) continue;
      var url = safeLink(a.href || '');
      var title = textOf(a);
      if (!title || url === '#') continue;
      var snippet = textOf(li.querySelector('.b_caption p, .b_snippet, p')) || '';
      out.push({
        title: title,
        url: url,
        snippet: snippet.slice(0, 300),
        favicon: faviconOf(li, url)
      });
    }
    return out;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function svgIcon(paths) {
    var wrap = document.createElement('span');
    wrap.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>';
    return wrap.firstChild;
  }

  /* 品牌标识（静态定稿 v5.2.4）：三层圆角矩形，内两层相对外方顺时针旋转，
   * 每层的四个圆角切在上一层四条边上，只留发丝缝。视口 32；外方 1..31（边长 30、圆角 4.6）。
   * 中层 边长 22.642 / 圆角 3.454 / 顺时针 33.69°（角离外框 0.45）；
   * 内层 边长 17.089 / 圆角 2.607 / 累计 67.38°（角离中层 0.34）；边长比 0.755。
   * 缝 ≈ 0.333×圆角半径：要调「角离边多远」必须边长与圆角一起重解，单独改任一个都会破坏贴边。
   * 颜色走 CSS 变量（--prism-mk-*），暗色在样式表里整体提亮。 */
  var MARK_SVG =
    '<svg viewBox="0 0 32 32" focusable="false">' +
      '<defs><linearGradient id="prism-mk-grad" x1="0" y1="0" x2="1" y2="1">' +
        '<stop class="prism-mk-s1" offset="0" stop-color="#26418F"/>' +
        '<stop class="prism-mk-s2" offset=".55" stop-color="#3B5BB8"/>' +
        '<stop class="prism-mk-s3" offset="1" stop-color="#6E8DE8"/>' +
      '</linearGradient></defs>' +
      '<path class="prism-mk-plate" fill="url(#prism-mk-grad)" ' +
        'd="M1 5.6Q1 1 5.6 1H26.4Q31 1 31 5.6V26.4Q31 31 26.4 31H5.6Q1 31 1 26.4Z"/>' +
      '<path class="prism-mk-mid" fill="#9BB2EC" ' +
        'd="M28.826 10.944Q 31.700 12.860 29.784 15.734L 21.056 28.826Q 19.140 31.700 16.266 29.784L 3.174 21.056Q 0.300 19.140 2.216 16.266L 10.944 3.174Q 12.860 0.300 15.734 2.216Z"/>' +
      '<path class="prism-mk-core" fill="#DCE5FC" ' +
        'd="M26.171 18.195Q 27.174 20.601 24.767 21.603L 13.805 26.171Q 11.399 27.174 10.397 24.767L 5.829 13.805Q 4.826 11.399 7.233 10.397L 18.195 5.829Q 20.601 4.826 21.603 7.233Z"/>' +
    '</svg>';

  function buildCard() {
    var card = el('li', 'b_ans b_topborder prism-card');
    card.id = CARD_ID;
    card.setAttribute('data-si', '1');

    var upper = el('div', 'prism-upper');

    var header = el('div', 'prism-header');
    var mark = el('span', 'prism-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = MARK_SVG;
    header.appendChild(mark);
    header.appendChild(el('span', 'prism-title', 'Prism'));

    var actions = el('div', 'prism-actions');
    var copyBtn = el('button', 'prism-act');
    copyBtn.type = 'button';
    copyBtn.title = '复制概览';
    copyBtn.setAttribute('aria-label', '复制概览');
    copyBtn.appendChild(svgIcon('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 0 0-2 2v9"/>'));
    actions.appendChild(copyBtn);
    header.appendChild(actions);
    upper.appendChild(header);

    upper.appendChild(el('div', 'prism-body'));
    card.appendChild(upper);
    card.appendChild(el('div', 'prism-lower'));
    return card;
  }

  function ensureCard() {
    var results = document.getElementById('b_results');
    if (!results) return null;
    var card = document.getElementById(CARD_ID);
    if (!card) {
      card = buildCard();
      results.insertBefore(card, results.firstChild);
    } else if (results.firstChild !== card) {
      // Bing 异步重绘可能把卡片挪走，重新置顶
      results.insertBefore(card, results.firstChild);
    }
    return card;
  }

  function showStatus(card, kind, message, retry) {
    var body = card.querySelector('.prism-body');
    body.innerHTML = '';
    var lower = card.querySelector('.prism-lower');
    if (lower) lower.innerHTML = '';
    // 只有加载态才让标识转起来（方案 A 齿轮）：出错/完成都回到定稿姿态
    card.classList.toggle('is-loading', kind === 'loading');
    var box = el('div', 'prism-status' + (kind === 'err' ? ' err' : ''));
    box.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    if (kind === 'loading') {
      box.appendChild(el('span', 'prism-spinner'));
      box.appendChild(el('span', '', message || '正在生成概览'));
    } else {
      box.appendChild(el('span', '', message || ''));
      if (retry) {
        var btn = el('button', 'prism-retry', '重试');
        btn.type = 'button';
        btn.addEventListener('click', function (e) { e.preventDefault(); generate(true); });
        box.appendChild(btn);
      }
    }
    body.appendChild(box);
  }

  function renderAnswer(card, answer, sources, deepCount, deepNote) {
    card.classList.remove('is-loading'); // 出结果即停转，标识回到定稿姿态
    var body = card.querySelector('.prism-body');
    body.innerHTML = '';

    if (answer.intro) body.appendChild(el('p', 'prism-intro', answer.intro));

    var ul = el('ul', 'prism-points');
    (answer.points || []).forEach(function (p) {
      var li = el('li');
      if (p.term) li.appendChild(el('span', 'prism-term', p.term));
      if (p.term && p.text) li.appendChild(el('span', 'prism-sep', '：'));
      if (p.text) li.appendChild(el('span', 'prism-text', p.text));
      if (p.sources && p.sources.length) {
        var cites = el('span', 'prism-cites');
        p.sources.forEach(function (n) {
          var s = sources[n];
          if (!s) return; // 越界来源不渲染坏角标
          var a = el('a', 'prism-cite');
          a.href = safeLink(s ? s.url : '');
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.title = s ? s.title : '';
          // 原生规格：chip 内是「链形图标 + 序号」
          a.appendChild(svgIcon('<path d="M10.5 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7L12 6.2"/><path d="M13.5 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7L11.7 18"/>'));
          a.appendChild(document.createTextNode(String(n + 1)));
          cites.appendChild(a);
        });
        li.appendChild(cites);
      }
      ul.appendChild(li);
    });
    body.appendChild(ul);

    // 来源区在辉光之外的白底上（原生规格：上部辉光 + 下部白底）
    var lower = card.querySelector('.prism-lower');
    lower.innerHTML = '';
    var used = (answer.usedSources && answer.usedSources.length)
      ? answer.usedSources
      : sources.map(function (_, i) { return i; });
    used = used.filter(function (n) { return n >= 0 && n < sources.length; }).slice(0, 4);
    // AI 偶尔会给重复索引：去重，否则标题数字与卡片数对不上
    used = used.filter(function (n, i) { return used.indexOf(n) === i; });

    if (used.length) {

      // 原生 Copilot 规格（visual/copilot-answer-new.png）：标题 = 来源**总数**，
      // 收起态只铺 2 张卡，其余收进末尾那张「+N more」卡片块，整行刚好铺满。
      var VISIBLE = 2;
      var visible = used.slice(0, VISIBLE);
      // 抓取成功写页数；失败写原因——DeepGlean静默降级时用户会以为功能没触发
      var titleEl = el('div', 'prism-sources-title', sources.length + ' Sources');
      if (deepCount) {
        titleEl.appendChild(el('span', 'prism-deep-ok', ' (' + deepCount + ' in depth)'));
      } else if (deepNote) {
        titleEl.appendChild(el('span', 'prism-deep-warn', ' (depth failed)'));
      }
      lower.appendChild(titleEl);
      var row = el('div', 'prism-sources');

      var sourceCard = function (n) {
        var s = sources[n];
        if (!s) return null;
        var href = safeLink(s.url);
        var a = el('a', 'prism-source');
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.appendChild(el('div', 'prism-source-title', s.title));
        var urlLine = el('div', 'prism-source-url');
        var icon = safeUrl(s.favicon);
        if (icon) {
          var img = el('img', 'prism-source-favicon');
          img.alt = '';
          // 站点 favicon.ico 可能 404；加载失败就隐藏，避免裂图占位
          img.addEventListener('error', function () { img.style.display = 'none'; });
          img.src = icon;
          urlLine.appendChild(img);
        }
        var host = '';
        try { host = new URL(href).hostname.replace(/^www\./, ''); } catch (e) { host = href; }
        urlLine.appendChild(el('span', '', host));
        a.appendChild(urlLine);
        return a;
      };

      visible.forEach(function (n) {
        var a = sourceCard(n);
        if (a) row.appendChild(a);
      });

      // 其余来源：被引用但没铺出来的（used 第 3 张起）排在前，未引用的排在后。
      // 点「+N more」原地展开；旧实现是 href="#b_results"——卡片自己就在 #b_results 里，
      // 点击只是滚回自身容器顶部，看起来像「页面往下挪一点」，实际什么都没展开。
      var restUsed = used.slice(VISIBLE);
      var extraIdx = [];
      for (var k = 0; k < sources.length; k++) {
        if (used.indexOf(k) < 0) extraIdx.push(k);
      }
      var extras = restUsed.concat(extraIdx).map(sourceCard).filter(Boolean);

      if (extras.length) {
        var more = el('button', 'prism-source-more');
        more.type = 'button';
        more.setAttribute('aria-expanded', 'false');
        var rowId = CARD_ID + '-sources-row';
        row.id = rowId;
        more.setAttribute('aria-controls', rowId);
        var label = function (open) {
          more.textContent = open ? '收起' : '+' + extras.length + ' more';
          more.setAttribute('aria-expanded', open ? 'true' : 'false');
        };
        label(false);
        more.addEventListener('click', function (e) {
          e.preventDefault();
          var open = !row.classList.contains('is-open');
          if (open) {
            // 插在 more 之前，让按钮始终是来源条的最后一块
            extras.forEach(function (a) { row.insertBefore(a, more); });
          } else {
            extras.forEach(function (a) { if (a.parentNode === row) row.removeChild(a); });
            if (row.scrollWidth > row.clientWidth) row.scrollLeft = 0;
          }
          row.classList.toggle('is-open', open);
          label(open);
        });
        row.appendChild(more);
      }
      lower.appendChild(row);
    }

    // 复制按钮取纯文本
    var plain = [answer.intro || ''];
    (answer.points || []).forEach(function (p) {
      plain.push('• ' + (p.term ? p.term + '：' : '') + (p.text || ''));
    });
    var copyBtn = card.querySelector('.prism-act');
    copyBtn.onclick = function (e) {
      e.preventDefault();
      var text = plain.filter(Boolean).join('\n');
      function done() {
        copyBtn.classList.add('on');
        setTimeout(function () { copyBtn.classList.remove('on'); }, 1200);
      }
      function legacy() {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (er) {}
        ta.remove();
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, legacy);
      } else {
        legacy();
      }
    };
  }

  /* ---------- 原生 AI 总结检测：Bing 自带总结出现时，本插件让位不注入 ---------- */

  // 精确容器选择器：命中即认定原生总结存在。
  // cht_* 系为实测真身（2026-12-03 bsk 抓取用户浏览器渲染 DOM）：
  //   <main> > #b_mcw > #b_topw(b_results_eml) > li.b_ans > div.cht_container[role=region][aria-label="AI 概览"]
  // 原生总结不在 #b_results / #b_pole 里，在顶层答案列表 #b_topw 中。
  // 注意：不能用 .b_acf_answer_expansion_control（通用答案卡展开控件，天气卡等
  // 未触发页也有，实测造成全局误杀）；.b_genserp_citation_hover_md 是隐藏悬浮
  // 模板，同样不构成可靠的「已触发」证据，一并不用。
  var NATIVE_EXACT = [
    '.cht_container', '.cht_ans_root', '.cht_mdroot',
    '[role="region"][aria-label="AI 概览"]', '[aria-label="AI 概览"]',
    '#b_genserp_container', '.b_genserp_container', '#gs_main',
    '.gs_caphead', '.gs_temp', '.gs_temp_with_iv', '.gs_cit_cont',
    '#copans_container', '#b_copilot_search_container', '#b_copilot_search',
    '[data-testid*="ai-overview"]', '[data-testid*="aiOverview"]',
    '[data-testid*="generative"]', '[class*="ai-overview"]', '[class*="aiOverview"]'
  ].join(',');
  // 兜底特征：标题关键词（结果块内）
  var NATIVE_TITLES = ['AI 概览', 'AI概览', 'AI 摘要', 'AI 生成摘要', 'AI 生成的摘要', '智能摘要', 'AI Overview'];
  // 仅标题命中时的佐证特征，二者同时出现才判定，防止误伤标题碰巧同名的普通结果
  var NATIVE_CORROBORATE = [
    '[aria-label*="AI 摘要"]', '[aria-label*="AI-generated"]',
    '[title="显示更多"]', '[title="Show more"]',
    '.gs_cit_cont', '.gs_caphead'
  ].join(',');

  // 可见性判定：只排除「确实不可见」的节点（隐藏模板 / display:none / b_hide / aria-hidden）。
  // 不依赖布局尺寸——content script 里 offsetParent 在部分情形不可靠，且测试环境无布局。
  // 用途：Bing 会在页面里保留隐藏的 cht_*/gs_* 模板，不加过滤会误判原生总结存在。
  function isVisible(el) {
    if (!el) return false;
    // 非元素节点（文本/注释）不可见；未知 nodeType 的对象（测试桩）不拦
    if (el.nodeType !== undefined && el.nodeType !== 1) return false;
    var cur = el;
    var depth = 0;
    while (cur && cur.nodeType === 1 && depth < 40) {
      var tag = String(cur.tagName || '').toLowerCase();
      if (tag === 'template' || tag === 'script' || tag === 'style') return false;
      if (cur.getAttribute && cur.getAttribute('aria-hidden') === 'true') return false;
      var cls = ' ' + String(cur.className || '') + ' ';
      if (/\s(b_hide|b_hidden|d-none)\s/.test(cls)) return false;
      var st = (cur.getAttribute && cur.getAttribute('style')) || '';
      if (/display\s*:\s*none|visibility\s*:\s*hidden/i.test(st)) return false;
      try {
        var win = cur.ownerDocument && cur.ownerDocument.defaultView;
        if (win && win.getComputedStyle) {
          var cs = win.getComputedStyle(cur);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
        }
      } catch (e) {}
      cur = cur.parentElement;
      depth++;
    }
    return true;
  }

  function nativeSummaryPresent(doc) {
    var d = doc || document;
    try {
      var exact = d.querySelectorAll(NATIVE_EXACT);
      for (var i = 0; i < exact.length; i++) {
        if (isVisible(exact[i])) return true;
      }
    } catch (e) {}
    try {
      var lis = d.querySelectorAll('#b_results > li');
      for (var i = 0; i < lis.length; i++) {
        var li = lis[i];
        if (!isVisible(li)) continue;
        var heads = li.querySelectorAll('h1,h2,h3,h4,[role="heading"]');
        var titleHit = false;
        for (var j = 0; j < heads.length; j++) {
          var t = textOf(heads[j]);
          for (var k = 0; k < NATIVE_TITLES.length; k++) {
            if (t.indexOf(NATIVE_TITLES[k]) >= 0) { titleHit = true; break; }
          }
          if (titleHit) break;
        }
        if (titleHit && li.querySelector(NATIVE_CORROBORATE)) return true;
      }
    } catch (e2) {}
    // 结构识别兜底：不依赖类名。实测国内版原生总结没有「AI 概览」标题，
    // 可见特征是长正文 + 「显示更多/显示全部」控件 + 赞踩按钮/多来源链接。
    return structuralNativeHit(d);
  }

  // 结构识别：扫描结果列/顶层答案/顶位置容器的直接子块（文档序），
  // 只认排在第一条自然结果之前的候选——排在后面的含「显示更多」的块一律放过，
  // 避免误伤新闻/图片等正常展开区。#b_topw 是原生总结实测所在（天气卡同容器，
  // 但结构识别的「长文+展开控件+佐证」条件足以区分）。
  function structuralNativeHit(d) {
    var candidates;
    try { candidates = d.querySelectorAll('#b_results > *, #b_pole > *, #b_topw > li'); } catch (e) { return false; }
    if (!candidates || !candidates.length) return false;
    var seenAlgo = false;
    for (var i = 0; i < candidates.length; i++) {
      var li = candidates[i];
      if (li.id === CARD_ID) continue;
      if (/\bb_algo\b/.test(String(li.className || ''))) { seenAlgo = true; continue; }
      if (seenAlgo) continue;
      if (looksLikeNativeSummaryBlock(li)) return true;
    }
    return false;
  }

  function looksLikeNativeSummaryBlock(li) {
    if (!isVisible(li)) return false;
    var text = textOf(li);
    if (text.length < 150) return false; // 原生总结正文很长，普通短答案卡不算
    if (!/显示全部|显示更多|Show all|Show more/i.test(text)) return false;
    // 佐证二选一：赞/踩反馈按钮（原生右上角 👍👎），或 ≥3 个指向不同域名的链接（引用 chip / 来源卡）
    try {
      if (li.querySelector('[aria-label*="喜欢"], [aria-label*="不喜欢"], [aria-label*="AI 摘要"]')) return true;
    } catch (e) {}
    var hosts = {};
    var count = 0;
    var links;
    try { links = li.querySelectorAll('a[href]'); } catch (e2) { return false; }
    for (var i = 0; links && i < links.length && count < 3; i++) {
      try {
        var h = new URL(links[i].getAttribute ? links[i].getAttribute('href') : links[i].href).host;
        if (h && !hosts[h]) { hosts[h] = 1; count++; }
      } catch (e3) {}
    }
    return count >= 3;
  }

  /* ---------- 用户语言检测：Bing 搜索设置优先，多级兜底 ----------
   * 实测（2026-12-03 curl 响应头验证）：Bing 把搜索设置里的语言存在
   * SRCHHPGUSR cookie 的 SRCHLANG 字段里（SRCHHPGUSR=V=...&SRCHLANG=zh-Hans），
   * 且不带 HttpOnly，content script 的 document.cookie 可直接读取。
   * 兜底链：SRCHLANG → URL setlang 参数 → <html lang> → navigator.language。
   * 检测结果只影响提示词默认语言，不做强行翻译（措辞见 prism-background languageRule）。 */

  var LANG_NAMES = {
    'zh': '简体中文', 'zh-cn': '简体中文', 'zh-hans': '简体中文', 'zh-sg': '简体中文',
    'zh-hant': '繁體中文', 'zh-tw': '繁體中文', 'zh-hk': '繁體中文(香港)',
    'en': 'English', 'en-us': 'English', 'en-gb': 'English',
    'ja': '日本語', 'ko': '한국어', 'fr': 'Français', 'de': 'Deutsch',
    'es': 'Español', 'pt': 'Português', 'pt-br': 'Português (Brasil)',
    'it': 'Italiano', 'ru': 'Русский', 'ar': 'العربية',
    'th': 'ไทย', 'vi': 'Tiếng Việt', 'id': 'Bahasa Indonesia',
    'de-at': 'Deutsch (Österreich)', 'fr-ca': 'Français (Canada)'
  };

  /* 语言标签只接受 BCP-47 形状（2–3 位主语言 + 可选子标签，最多 35 字符）：
     setlang / SRCHLANG 来自页面地址与 cookie，不能把任意文本带进提示词；不合形状的值跳过、继续兜底 */
  var LANG_TAG_RE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
  function normalizeLangTag(raw) {
    var t = String(raw == null ? '' : raw).trim().replace(/_/g, '-');
    if (!t || t.length > 35 || !LANG_TAG_RE.test(t)) return '';
    return t;
  }

  function langNameOf(tag) {
    var t = normalizeLangTag(tag);
    if (!t) return '';
    var key = t.toLowerCase();
    if (LANG_NAMES[key]) return LANG_NAMES[key];
    return LANG_NAMES[key.split('-')[0]] || ('语言代码 ' + t);
  }

  function detectUserLanguage() {
    var tag = '';
    // 1) Bing 搜索设置：SRCHHPGUSR 内的 SRCHLANG 字段
    try {
      var m = /(?:^|;\s*)SRCHHPGUSR=([^;]*)/.exec(document.cookie || '');
      if (m && m[1]) {
        var val = m[1];
        var dec = val;
        try { dec = decodeURIComponent(val); } catch (e1) {} // 值未编码或含杂散 % 时用原文
        var f = /(?:^|&)SRCHLANG=([^&]*)/.exec(dec);
        if (f && f[1]) tag = normalizeLangTag(f[1]);
      }
    } catch (e2) {}
    // 2) 结果页 URL 的 setlang 参数
    if (!tag) {
      try { tag = normalizeLangTag(new URL(location.href).searchParams.get('setlang')); } catch (e3) {}
    }
    // 3) <html lang>（国内版实测为 zh）
    if (!tag) tag = normalizeLangTag((document.documentElement && document.documentElement.getAttribute('lang')) || '');
    // 4) 浏览器界面语言兜底
    if (!tag) tag = normalizeLangTag(navigator.language || '');
    if (!tag) return null;
    return { tag: tag, name: langNameOf(tag) };
  }

  /* ---------- 调度层：让位可恢复 + 查询变化跟踪 ----------
   * 旧版两个致命缺陷（2026-12-03 定位，导致「二次搜索/间歇性不出概览」）：
   *  1) generate() 只在 init 跑一次；二次搜索若为软导航（结果区重绘）脚本不重跑，
   *     旧卡被页面清掉后不会再有新卡 → 新查询永远没有概览。
   *  2) 原生总结检测是一次性否决：加载中 Bing 短暂出现带「显示更多」的答案块，
   *     或隐藏模板命中，就让位且永不恢复 → 条件消失后卡片也不回来。
   * 现改为：让位只是临时状态，定时复查；查询变化主动重生成；卡片被清可自愈。 */

  var state = {
    enabled: false,   // AI 概览开关（Prism 不设总开关，其余功能各自独立）
    qvEnabled: false,  // 极速验证：开关打开时在结果前标注「存疑」
    dedupeEnabled: false, // 搜索去重：开关打开时折叠相似结果
    q: '',            // 当前卡片对应的查询词
    suppressed: false, // 因原生总结而临时让位
    inflight: '',     // 正在请求的查询词
    retryTimer: null,
    requestId: 0,   // 每次生成递增，旧请求回调不得改动新卡片
    waitFrom: 0       // 结果区未就绪的等待起点
  };

  function scheduleRetry(delay) {
    if (state.retryTimer) return;
    state.retryTimer = setTimeout(function () {
      state.retryTimer = null;
      ensureOverview(false);
    }, delay || 900);
  }

  function removeCard() {
    var card = document.getElementById(CARD_ID);
    if (card) card.remove();
  }

  // 幂等入口：判断「现在该不该有卡片」，缺则建、陈旧则换、原生总结在则暂避。
  function ensureOverview(force) {
    if (!state.enabled) return;
    var q = query();
    var card = document.getElementById(CARD_ID);

    // 原生总结（可见）存在：临时让位，定时复查；消失后自动恢复
    if (nativeSummaryPresent()) {
      state.suppressed = true;
      if (card) card.remove();
      scheduleRetry(1000);
      return;
    }
    state.suppressed = false;
    if (!q) return;

    // 查询变了：旧卡立刻让位，避免展示上一个查询的答案
    if (card && state.q && state.q !== q) { card.remove(); card = null; }
    if (!force && card && state.q === q) return; // 已就绪
    if (state.inflight === q) return;              // 同查询请求在途

    generate(force);
  }

  function generate(force) {
    // 二次确认：入口处再检一次原生总结（异步渲染期间可能刚出现）
    if (nativeSummaryPresent()) {
      state.suppressed = true;
      scheduleRetry(1000);
      return;
    }
    var card = ensureCard();
    if (!card) { scheduleRetry(1200); return; } // #b_results 尚未就绪，稍后再试
    var q = query();
    if (!q) { showStatus(card, 'err', '未识别到搜索词，请刷新页面后重试'); return; }
    state.q = q;
    if (!force && Object.prototype.hasOwnProperty.call(cache, q)) {
      var hit = cache[q];
      if (hit.ok) renderAnswer(card, hit.answer, hit.sources, hit.deep, hit.deepNote);
      else showStatus(card, 'err', hit.error, true);
      return;
    }

    var sources = collectSources();
    if (!sources.length) {
      // 结果区可能还在渲染：短暂续等（最多 6 秒），而不是立刻报错或死等
      state.q = ''; // 清掉，允许 ensureOverview 再次进入
      var now = Date.now();
      if (!state.waitFrom) state.waitFrom = now;
      if (now - state.waitFrom < 6000) { scheduleRetry(1200); return; }
      state.waitFrom = 0;
      showStatus(card, 'err', '未找到可用的搜索结果', true);
      return;
    }
    state.waitFrom = 0;
    showStatus(card, 'loading', '正在生成概览');
    var requestId = ++state.requestId;
    state.inflight = q;
    // 后台被回收或网络悬挂时给出可重试的明确状态；晚到结果按 requestId 丢弃
    var inflightGuard = setTimeout(function () {
      if (requestId !== state.requestId || !state.enabled || query() !== q) return;
      state.requestId++;
      state.inflight = '';
      var current = document.getElementById(CARD_ID);
      if (current) showStatus(current, 'err', '生成超时', true);
    }, 180000);

    chrome.runtime.sendMessage({ type: 'prism:generate', query: q, sources: sources, lang: detectUserLanguage() }, function (res) {
      clearTimeout(inflightGuard);
      if (requestId !== state.requestId || !state.enabled) return;
      state.inflight = '';
      // 生成期间原生总结后到：放弃渲染，让位并等待复查
      if (nativeSummaryPresent()) {
        state.suppressed = true;
        removeCard();
        scheduleRetry(1000);
        return;
      }
      // 查询已切换：旧请求的结果直接丢弃（不缓存、不渲染）
      if (query() !== q) { ensureOverview(false); return; }
      var card2 = document.getElementById(CARD_ID) || ensureCard();
      if (!card2) return;
      if (chrome.runtime.lastError) {
        var msg = chrome.runtime.lastError.message;
        cache[q] = { ok: false, error: msg };
        showStatus(card2, 'err', msg, true);
        return;
      }
      if (!res || !res.ok) {
        var err = (res && res.error) || '生成失败';
        cache[q] = { ok: false, error: err };
        if (err === 'disabled') showStatus(card2, 'err', 'AI 概览未启用，请在扩展设置中开启');
        else showStatus(card2, 'err', err, true);
        return;
      }
      cache[q] = { ok: true, answer: res.answer, sources: sources, deep: res.deep || 0, deepNote: res.deepNote || '' };
      renderAnswer(card2, res.answer, sources, res.deep || 0, res.deepNote || '');
    });
  }

  /* ---------- 极速验证：在可能失实的搜索结果前标注橙色「存疑」标签 ----------
   * 仅使用搜索结果标题与简介，交给后台 Decision 模型（TypeSafe /v1/systemone）或全局模型快速判断；
   * 异步执行、不读取链接正文、不阻塞结果展示；只给未通过验证的结果加标签。
   * 只验证当前结果页：首次进来验第一页；翻页后按新页重新验证（上限 50 条只是安全保底）。 */
  var QV_MAX_ITEMS = 50;
  var qv = { query: '', page: '', key: '', suspects: [], seq: 0, timer: null };

  /* 当前结果页：优先看分页条的当前页标记（换页时随结果一起更新）；
     没有分页条时按 URL 的 first 参数折算（Bing：first=11 是第 2 页，21 是第 3 页）。 */
  function currentPage() {
    var cur = typeof document !== 'undefined' && document.querySelector
      ? document.querySelector('.b_pag .sb_pagS, .b_pag [aria-current="page"]')
      : null;
    var txt = cur ? textOf(cur) : '';
    if (/^\d+$/.test(txt)) return txt;
    try {
      var first = parseInt(new URL(location.href).searchParams.get('first') || '', 10);
      if (first > 1) return String(Math.floor((first - 1) / 10) + 1);
    } catch (e) {}
    return '1';
  }

  function quickVerifyItems() {
    var nodes = document.querySelectorAll('#b_results > li.b_algo');
    var out = [];
    for (var i = 0; i < nodes.length && out.length < QV_MAX_ITEMS; i++) {
      var li = nodes[i];
      if (!li || li.id === CARD_ID) continue;
      if (li.classList && li.classList.contains('prism-deduped')) continue;
      var a = li.querySelector('h2 a');
      if (!a) continue;
      var title = textOf(a);
      if (!title) continue;
      var snippet = textOf(li.querySelector('.b_caption p, .b_snippet, p')) || '';
      out.push({ el: li, title: title.slice(0, 160), snippet: snippet.slice(0, 300) });
    }
    return out;
  }

  function qvSignature(items) {
    return items.map(function (it) { return it.title + '\u0001' + it.snippet; }).join('\u0002');
  }

  function removeQuickVerifyTags() {
    var tags = document.querySelectorAll('#b_results .prism-qv-tag');
    for (var i = 0; i < tags.length; i++) {
      if (tags[i].parentNode) tags[i].parentNode.removeChild(tags[i]);
    }
  }

  function addSuspectTag(li) {
    if (!li || li.querySelector('.prism-qv-tag')) return;
    var tag = el('span', 'prism-qv-tag', '存疑');
    tag.setAttribute('data-prism-qv', '1');
    tag.setAttribute('title', '极速验证：该结果可能违背客观物理规律或常识');
    var h2 = li.querySelector('h2');
    if (h2) h2.insertBefore(tag, h2.firstChild);
    else li.insertBefore(tag, li.firstChild);
  }

  function applySuspectTags(suspects) {
    var items = quickVerifyItems();
    (suspects || []).forEach(function (n) {
      if (items[n]) addSuspectTag(items[n].el);
    });
  }

  function ensureQuickVerify() {
    if (!state.qvEnabled) { removeQuickVerifyTags(); return; }
    var q = query();
    if (!q) return;
    var items = quickVerifyItems();
    if (!items.length) return; // 结果区尚未渲染：DOM 观察与定时器会再次触发
    var sig = qvSignature(items);
    var page = currentPage();
    var key = page + '|' + q + '|' + sig;
    if (qv.query !== q || qv.page !== page) {
      removeQuickVerifyTags();
      qv.query = q;
      qv.page = page;
      qv.key = '';
      qv.suspects = [];
    }
    if (qv.key === key) {
      applySuspectTags(qv.suspects); // 已判定：结果节点被重绘时补回标签
      return;
    }
    removeQuickVerifyTags();
    qv.key = key;
    qv.suspects = [];
    var seq = ++qv.seq;
    var payload = items.map(function (it) { return { title: it.title, snippet: it.snippet }; });
    chrome.runtime.sendMessage({ type: 'prism:quickVerify', items: payload }, function (res) {
      if (seq !== qv.seq) return;
      if (chrome.runtime.lastError) return;
      if (!res || !res.ok || !Array.isArray(res.suspects)) return; // 未配置模型或失败：静默不标注
      if (query() !== q || currentPage() !== page) return;
      var cur = quickVerifyItems();
      if (qvSignature(cur) !== sig) {
        qv.key = '';
        scheduleQuickVerify(120);
        return;
      }
      qv.suspects = res.suspects;
      applySuspectTags(res.suspects);
    });
  }

  function scheduleQuickVerify(delay) {
    if (qv.timer) return; // 已排队：不因后续 DOM 抖动不断重置倒计时
    qv.timer = setTimeout(function () {
      qv.timer = null;
      ensureQuickVerify();
    }, delay == null ? 600 : delay);
  }

  function resetQuickVerify() {
    if (qv.timer) { clearTimeout(qv.timer); qv.timer = null; }
    qv.seq++;
    qv.query = '';
    qv.page = '';
    qv.key = '';
    qv.suspects = [];
    removeQuickVerifyTags();
  }

  /* 搜索去重：算法统一由 dedupe.js（OverseasDedupe）提供，与概览选源共用同一套
     归一化 → 3-gram 指纹 → Jaccard / 包含度 判重；内容脚本只负责 DOM 应用。 */
  var DEDUPE_MAX_ITEMS = 50;
  var DD = (typeof OverseasDedupe !== 'undefined') ? OverseasDedupe : null;

  /* ---------- 搜索去重：DOM 应用（隐藏相似项 + 每组一条折叠卡片） ----------
   * 相似组各自独立：A 与 A1/A2 相似就只在 A 下面放一张折叠卡，B 与 B1/B2 相似就只在 B 下面放一张；
   * 不做页面底部汇总卡。 */
  var dedupe = { els: null, contentSig: '', hidden: [], open: {} };

  function dedupeItems() {
    var nodes = document.querySelectorAll('#b_results > li.b_algo');
    var out = [];
    for (var i = 0; i < nodes.length && out.length < DEDUPE_MAX_ITEMS; i++) {
      var li = nodes[i];
      if (!li || li.id === CARD_ID) continue;
      var a = li.querySelector('h2 a');
      if (!a) continue;
      var title = textOf(a);
      if (!title) continue;
      var snippet = textOf(li.querySelector('.b_caption p, .b_snippet, p')) || '';
      out.push({ el: li, title: title.slice(0, 200), snippet: snippet.slice(0, 400), url: a.href || '' });
    }
    return out;
  }

  function removeDedupeCards() {
    var cards = document.querySelectorAll('#b_results > li.prism-dedupe');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].parentNode) cards[i].parentNode.removeChild(cards[i]);
    }
  }

  function clearDedupeMarks() {
    var marks = document.querySelectorAll('#b_results > li.b_algo.prism-deduped');
    for (var i = 0; i < marks.length; i++) {
      marks[i].classList.remove('prism-deduped');
      marks[i].removeAttribute('data-prism-dedup');
    }
  }

  function resetDedupe() {
    removeDedupeCards();
    clearDedupeMarks();
    dedupe.els = null;
    dedupe.contentSig = '';
    dedupe.hidden = [];
    dedupe.open = {};
  }

  function openDedupeList(root, open) {
    if (!root) return;
    var key = String(root.getAttribute('data-dedupe-key') || '');
    dedupe.open[key] = !!open;
    var btn = root.querySelector('.prism-dedupe-toggle');
    var list = root.querySelector('.prism-dedupe-list');
    var act = root.querySelector('.prism-dedupe-action');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (list) list.hidden = !open;
    root.classList.toggle('is-open', !!open);
    if (act) act.textContent = open ? '收起' : ('展开 ' + (root.getAttribute('data-dedupe-count') || '') + ' 条');
  }

  function buildDedupeCard(hiddenItems, key) {
    var count = hiddenItems.length;
    var root = el('li', 'prism-dedupe');
    root.setAttribute('data-dedupe-key', String(key));
    root.setAttribute('data-dedupe-count', String(count));
    var box = el('div', 'prism-dedupe-box');
    var btn = el('button', 'prism-dedupe-toggle');
    btn.type = 'button';
    btn.setAttribute('aria-expanded', 'false');
    var listId = 'prism-dedupe-list-' + key;
    btn.setAttribute('aria-controls', listId);
    var mark = el('span', 'prism-dedupe-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = MARK_SVG.replace(/prism-mk-grad/g, 'prism-dedupe-mk-grad-' + key);
    btn.appendChild(mark);
    btn.appendChild(el('span', 'prism-dedupe-name', '搜索去重'));
    btn.appendChild(el('span', 'prism-dedupe-sum', '已折叠 ' + count + ' 条相似结果'));
    btn.appendChild(el('span', 'prism-dedupe-action', '展开 ' + count + ' 条'));
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      openDedupeList(root, !root.classList.contains('is-open'));
    });
    box.appendChild(btn);
    var list = el('div', 'prism-dedupe-list');
    list.id = listId;
    list.hidden = true;
    hiddenItems.forEach(function (it) {
      var a = el('a', 'prism-dedupe-item');
      a.href = safeLink(it.url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.appendChild(el('span', 'prism-dedupe-item-title', it.title));
      var line = el('span', 'prism-dedupe-item-url');
      var icon = faviconOf(it.el, safeUrl(it.url));
      if (icon) {
        var img = el('img', 'prism-dedupe-favicon');
        img.alt = '';
        img.addEventListener('error', function () { img.style.display = 'none'; });
        img.src = icon;
        line.appendChild(img);
      }
      var shownHost = DD ? DD.host(it.url) : '';
      line.appendChild(el('span', '', shownHost || it.url));
      a.appendChild(line);
      list.appendChild(a);
    });
    box.appendChild(list);
    root.appendChild(box);
    return root;
  }

  function ensureDedupe() {
    if (!state.dedupeEnabled) { resetDedupe(); return; }
    var items = dedupeItems();
    var plan = DD ? DD.planResults(items) : { hidden: [], groups: [] };
    var hiddenEls = plan.hidden.map(function (i) { return items[i].el; });
    var contentSig = items.map(function (it) { return it.title + '\u0001' + it.url; }).join('\u0002');
    var contentChanged = dedupe.contentSig !== contentSig;
    // 结果与折叠状态都没变：不写 DOM，避免观察器自己触发自己
    if (dedupe.els && dedupe.els.length === items.length && !contentChanged
        && dedupe.hidden.join(',') === plan.hidden.join(',')) {
      var sameEls = true;
      for (var i = 0; i < items.length; i++) if (items[i].el !== dedupe.els[i]) { sameEls = false; break; }
      if (sameEls) {
        var marksOk = true;
        for (var h = 0; h < hiddenEls.length; h++) if (!hiddenEls[h].classList.contains('prism-deduped')) { marksOk = false; break; }
        var cards = document.querySelectorAll('#b_results > li.prism-dedupe');
        var cardsOk = cards.length === plan.groups.length;
        if (cardsOk) {
          for (var g = 0; g < plan.groups.length; g++) {
            var anchorEl = items[plan.groups[g].keep].el;
            var key = String(plan.groups[g].keep);
            var found = null;
            for (var c = 0; c < cards.length; c++) if (cards[c].getAttribute('data-dedupe-key') === key) { found = cards[c]; break; }
            if (!found || found.previousElementSibling !== anchorEl) { cardsOk = false; break; }
          }
        }
        if (marksOk && cardsOk) return;
      }
    }
    clearDedupeMarks();
    hiddenEls.forEach(function (li) {
      li.classList.add('prism-deduped');
      li.setAttribute('data-prism-dedup', '1');
    });
    removeDedupeCards();
    dedupe.els = items.map(function (it) { return it.el; });
    if (contentChanged) dedupe.open = {};
    dedupe.contentSig = contentSig;
    dedupe.hidden = plan.hidden;
    if (!plan.groups.length) return;
    var results = document.getElementById('b_results');
    // 每个相似组一张折叠卡：紧跟在保留的那条结果下面（A 下面放 A1/A2，B 下面放 B1/B2）
    plan.groups.forEach(function (group) {
      var key = String(group.keep);
      var card = buildDedupeCard(group.hidden.map(function (i) { return items[i]; }), key);
      var anchor = items[group.keep] && items[group.keep].el;
      if (anchor && anchor.parentNode) {
        anchor.parentNode.insertBefore(card, anchor.nextSibling);
      } else if (results) {
        results.insertBefore(card, results.querySelector('.b_pag'));
      }
      if (dedupe.open[key]) openDedupeList(card, true);
    });
  }

  function init() {
    /* 内容脚本不再直接读存储（后台已把 storage.local 限制在可信上下文），
       开关经后台 prism:getConfig 取 */
    chrome.runtime.sendMessage({ type: 'prism:getConfig' }, function (res) {
      void chrome.runtime.lastError;
      state.enabled = !!(res && res.enabled);
      state.qvEnabled = !!(res && res.qvEnabled);
      state.dedupeEnabled = !!(res && res.dedupeEnabled);
      if (state.enabled) ensureOverview(true);
      ensureDedupe(); // 同步执行，零网络，几乎与结果同时出现
      scheduleQuickVerify(350);
    });
  }

  // 观察：Bing 异步补渲染会重建 #b_results / 清掉卡片 / 晚于插件注入原生总结。
  // 现在不再「看到没卡就退出」，而是统一交给 ensureOverview 自愈。
  var observer = null;
  var ensureQueued = false;
  function watch() {
    if (observer) return;
    observer = new MutationObserver(function () {
      if (ensureQueued) return;
      ensureQueued = true;
      setTimeout(function () {
        ensureQueued = false;
        ensureDedupe();
        scheduleQuickVerify();
        var card = document.getElementById(CARD_ID);
        var cardInPlace = card && card.parentElement && card.parentElement.id === 'b_results'
          && card.parentElement.firstChild === card;
        // 卡片缺失 / 被挤下首位 / 让位状态需要复查 → 交给幂等入口
        if (!cardInPlace) { ensureOverview(false); return; }
        if (nativeSummaryPresent()) { removeCard(); state.suppressed = true; scheduleRetry(1000); }
      }, 120);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // 查询与翻页跟踪：软导航（pushState/replaceState/popstate）与普通跳转都覆盖。
  // 500ms 轮询成本可忽略，且不受 Bing 内部路由实现变化影响。
  var lastHref = (typeof location !== 'undefined' && location.href) || '';
  var lastPage = (typeof currentPage === 'function') ? currentPage() : '1';
  function watchQuery() {
    setInterval(function () {
      var href = (typeof location !== 'undefined' && location.href) || '';
      if (href === lastHref) return;
      lastHref = href;
      var oldQ = state.q;
      var q = query();
      if (q === oldQ) {
        // 同一查询词翻页：清掉上一页的标签，等新一页结果渲染后重新触发验证
        var page = currentPage();
        if (page !== lastPage) {
          lastPage = page;
          resetQuickVerify();
          scheduleQuickVerify(600);
          ensureDedupe();
        }
        return;
      }
      lastPage = currentPage();
      state.requestId++;
      state.inflight = '';
      state.q = '';
      state.suppressed = false;
      state.waitFrom = 0;
      removeCard();
      resetQuickVerify();
      ensureOverview(false);
      scheduleQuickVerify(600);
      ensureDedupe();
    }, 500);
  }

  // 工具栏弹窗 / 设置页改配置后即时生效：清缓存、按后台最新开关重渲染
  chrome.runtime.onMessage.addListener(function (msg) {
    if (!msg || msg.type !== 'prism:configChanged') return;
    chrome.runtime.sendMessage({ type: 'prism:getConfig' }, function (res) {
      void chrome.runtime.lastError;
      cache = {};
      state.requestId++;
      state.inflight = '';
      state.q = '';
      state.suppressed = false;
      removeCard();
      state.enabled = !!(res && res.enabled);
      state.qvEnabled = !!(res && res.qvEnabled);
      state.dedupeEnabled = !!(res && res.dedupeEnabled);
      resetQuickVerify();
      if (state.enabled) ensureOverview(true);
      ensureDedupe();
      scheduleQuickVerify(300);
    });
  });

  if (typeof globalThis !== 'undefined') {
    globalThis.__prismContent = {
      nativeSummaryPresent: nativeSummaryPresent,
      structuralNativeHit: structuralNativeHit,
      looksLikeNativeSummaryBlock: looksLikeNativeSummaryBlock,
      detectUserLanguage: detectUserLanguage,
      safeUrl: safeUrl,
      safeLink: safeLink,
      normalizeLangTag: normalizeLangTag,
      langNameOf: langNameOf,
      isVisible: isVisible,
      ensureOverview: ensureOverview,
      quickVerifyItems: quickVerifyItems,
      currentPage: currentPage,
      addSuspectTag: addSuspectTag,
      ensureQuickVerify: ensureQuickVerify,
      dedupePlan: function (items) { return DD ? DD.planResults(items) : { hidden: [], groups: [] }; },
      ensureDedupe: ensureDedupe,
      resetDedupe: resetDedupe,
      dedupeState: dedupe,
      state: state
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { init(); watch(); watchQuery(); });
  } else {
    init();
    watch();
    watchQuery();
  }
})();
