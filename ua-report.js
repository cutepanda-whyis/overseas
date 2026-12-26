/* ==========================================================================
   Browser Info 采集与分享报告（ua-report.js）
   --------------------------------------------------------------------------
   · parseUA(ua)       —— 纯函数解析：浏览器 / 版本 / 引擎 / 系统 / 设备 / 架构
   · collect()         —— 汇总当前窗口的基础信息（UA / 主题 / 扩展版本）
   · collectAsync()    —— 再调用 BrowserInfo.inspect()，与面板读同一份数据
   · buildBlob(info)   —— 用 canvas 按当前主题（Fluent / Chrome / Acorn /
                          Immersive Live）与深浅色绘制分享图，返回 PNG Blob；
                          版式与 Browser Info 面板一致：内核 / 系统 + 四行信息 +
                          先进支持 + User-Agent + 隐私状态（按组排布）
   · shareReport(info) —— 生成图片：支持 Web Share 时调用系统分享，否则下载
   ========================================================================== */
(function () {
  'use strict';
  if (window.UAReport) return;

  var THEME_NAMES = {
    fluent: 'Fluent',
    chrome: 'Chrome',
    acorn: 'Acorn',
    immersive: 'Immersive Live'
  };

  /* ---------------- UA 解析（纯函数） ---------------- */
  function match1(ua, re) {
    var m = ua.match(re);
    return m ? m[1] : '';
  }

  function parseUA(ua) {
    ua = String(ua || '');
    var out = {
      browser: '未知浏览器', browserVersion: '', engine: '', engineVersion: '',
      os: '未知系统', osVersion: '', device: '桌面设备', arch: ''
    };
    var m;

    /* 浏览器：套壳与品牌壳在前，避免被内部的 Chrome/ 抢走；
       Ladybird 为独立引擎 LibWeb，UA 带 AppleWebKit/537.36 + Chrome/ 兼容串，必须先认 Ladybird/ */
    if ((m = ua.match(/Ladybird\/([\d.]+)/))) {
      out.browser = 'Ladybird'; out.browserVersion = m[1]; out.engine = 'LibWeb';
    } else if ((m = ua.match(/(?:Edg|EdgA|EdgiOS)\/([\d.]+)/))) {
      out.browser = 'Microsoft Edge'; out.browserVersion = m[1]; out.engine = 'Blink';
    } else if ((m = ua.match(/OPR\/([\d.]+)/))) {
      out.browser = 'Opera'; out.browserVersion = m[1]; out.engine = 'Blink';
    } else if ((m = ua.match(/HuaweiBrowser\/([\d.]+)/))) {
      out.browser = '华为浏览器'; out.browserVersion = m[1]; out.engine = 'Blink';
    } else if ((m = ua.match(/Firefox\/([\d.]+)/))) {
      out.browser = 'Firefox'; out.browserVersion = m[1]; out.engine = 'Gecko';
    } else if (/Chromium\//.test(ua) && !/Chrome\//.test(ua)) {
      out.browser = 'Chromium'; out.browserVersion = match1(ua, /Chromium\/([\d.]+)/); out.engine = 'Blink';
    } else if ((m = ua.match(/Chrome\/([\d.]+)/))) {
      out.browser = 'Chrome'; out.browserVersion = m[1]; out.engine = 'Blink';
    } else if ((m = ua.match(/Version\/([\d.]+).*Safari\//)) && /AppleWebKit/.test(ua)) {
      out.browser = 'Safari'; out.browserVersion = m[1]; out.engine = 'WebKit';
    } else if (/AppleWebKit/.test(ua)) {
      out.browser = 'WebKit'; out.engine = 'WebKit';
    }

    if (out.engine === 'Blink') out.engineVersion = match1(ua, /AppleWebKit\/([\d.]+)/);
    else if (out.engine === 'Gecko') out.engineVersion = match1(ua, /Gecko\/(\d+)/);
    else if (out.engine === 'WebKit') out.engineVersion = match1(ua, /AppleWebKit\/([\d.]+)/);

    /* 系统 */
    if ((m = ua.match(/HarmonyOS[\/\s]?([\d.]*)/))) {
      out.os = 'HarmonyOS'; out.osVersion = m[1] || '';
    } else if (/OpenHarmony|ArkWeb/.test(ua)) {
      out.os = 'HarmonyOS';
    } else if ((m = ua.match(/Android\s+([\d.]+)/))) {
      out.os = 'Android'; out.osVersion = m[1];
    } else if (/iPhone/.test(ua)) {
      out.os = 'iOS'; out.osVersion = (match1(ua, /OS\s+([\d_]+)/) || '').replace(/_/g, '.');
    } else if (/iPad/.test(ua)) {
      out.os = 'iPadOS'; out.osVersion = (match1(ua, /OS\s+([\d_]+)/) || '').replace(/_/g, '.');
    } else if ((m = ua.match(/Windows NT ([\d.]+)/))) {
      out.os = 'Windows';
      out.osVersion = m[1] === '10.0' ? '10 / 11' : m[1] === '6.3' ? '8.1' : m[1] === '6.1' ? '7' : 'NT ' + m[1];
    } else if ((m = ua.match(/Mac OS X\s+([\d_.]+)/))) {
      out.os = 'macOS'; out.osVersion = m[1].replace(/_/g, '.');
    } else if (/CrOS/.test(ua)) {
      out.os = 'ChromeOS';
    } else if (/Linux/.test(ua)) {
      out.os = 'Linux';
    }

    /* 设备 */
    if (/iPad/.test(ua)) out.device = 'iPad';
    else if (/iPhone/.test(ua)) out.device = 'iPhone';
    else if (/Android/.test(ua)) {
      var am = ua.match(/Android\s+[\d.]+;\s*(?:[a-z]{2}[-_][a-z]{2};\s*)?([^;)]+?)(?:\s+Build\/[^;)]*)?(?:\s*;\s*[^)]*)?\s*\)/i);
      var model = am ? am[1].trim() : '';
      if (!model || model.length < 2 || /^(wv|U|Mobile|Tablet)$/i.test(model)) {
        model = /Mobile/i.test(ua) ? 'Android 手机' : 'Android 平板';
      }
      out.device = model;
    } else if (/HarmonyOS|OpenHarmony|ArkWeb/.test(ua)) {
      out.device = /Phone|Mobile/i.test(ua) ? '鸿蒙手机' : '鸿蒙设备';
    } else if (/CrOS/.test(ua)) out.device = 'Chromebook';
    else if (/Macintosh/.test(ua)) out.device = 'Mac';
    else if (/Windows/.test(ua)) out.device = 'PC';
    else if (/Linux/.test(ua)) out.device = '桌面设备';

    /* 架构 */
    if (/x86_64|Win64|WOW64|\bx64\b/i.test(ua)) out.arch = 'x64';
    else if (/arm64|aarch64/i.test(ua)) out.arch = 'arm64';
    else if (/\barmv?\d/i.test(ua)) out.arch = 'arm';
    else if (/\b(i[3-6]86|x86)\b/i.test(ua)) out.arch = 'x86';
    else if (/Intel Mac/.test(ua)) out.arch = 'x64';

    return out;
  }

  /* ---------------- 当前环境采集 ---------------- */
  function currentTheme() {
    var attr = document.documentElement.getAttribute('data-ui-theme');
    if (attr) return attr;
    if (window.OverseasTheme && window.OverseasTheme.DEFAULT) return window.OverseasTheme.DEFAULT;
    return 'fluent';
  }

  function collect() {
    var ua = navigator.userAgent || '';
    var p = parseUA(ua);
    var uad = navigator.userAgentData || null;
    var dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var langs = [];
    if (navigator.languages && navigator.languages.length) langs = Array.prototype.slice.call(navigator.languages);
    else if (navigator.language) langs = [navigator.language];

    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}

    var manifest = { name: 'Overseas', version: '' };
    try {
      var m = chrome.runtime.getManifest();
      if (m && m.name) manifest.name = m.name;
      if (m && m.version) manifest.version = m.version;
    } catch (e) {}

    var theme = currentTheme();
    var themeName = THEME_NAMES[theme] || theme;
    try {
      if (window.OverseasTheme && window.OverseasTheme.THEMES) {
        var list = window.OverseasTheme.THEMES;
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === theme) { themeName = list[i].name || themeName; break; }
        }
      }
    } catch (e) {}

    return {
      ua: ua,
      browser: p.browser,
      browserVersion: p.browserVersion,
      browserMajor: p.browserVersion ? p.browserVersion.split('.')[0] : '',
      engine: p.engine,
      engineVersion: p.engineVersion,
      os: p.os,
      osVersion: p.osVersion,
      device: p.device,
      arch: p.arch,
      vendor: navigator.vendor || '',
      platform: (uad && uad.platform) ? uad.platform : (navigator.platform || ''),
      platformRaw: navigator.platform || '',
      languages: langs,
      language: langs[0] || '',
      timezone: tz,
      screen: [window.screen ? screen.width : 0, window.screen ? screen.height : 0],
      viewport: [window.innerWidth || 0, window.innerHeight || 0],
      dpr: window.devicePixelRatio || 1,
      cores: navigator.hardwareConcurrency || 0,
      memory: navigator.deviceMemory || 0,
      touchPoints: navigator.maxTouchPoints || 0,
      dark: dark,
      theme: theme,
      themeName: themeName,
      appName: manifest.name,
      version: manifest.version,
      /* 与 Browser Info「先进支持」同一份判定（browser-info.js 在分享前已加载） */
      features: (window.BrowserInfo && window.BrowserInfo.featuresSync)
        ? window.BrowserInfo.featuresSync()
        : {}
    };
  }

  /* ---------------- 取当前主题令牌（canvas 绘制用） ---------------- */
  function readTokens() {
    var cs = getComputedStyle(document.documentElement);
    function g(name, fallback) {
      var v = cs.getPropertyValue(name);
      v = v ? String(v).trim() : '';
      return v || fallback;
    }
    var theme = currentTheme();
    var dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    return {
      theme: theme,
      dark: dark,
      bg: g('--ui-bg', dark ? '#202020' : '#f3f3f3'),
      surface: g('--ui-surface', dark ? '#2b2b2b' : '#ffffff'),
      subtle: g('--ui-surface-subtle', dark ? '#323232' : '#f9f9f9'),
      stroke: g('--ui-stroke', 'rgba(0,0,0,0.08)'),
      strokeStrong: g('--ui-stroke-strong', 'rgba(0,0,0,0.15)'),
      text: g('--ui-text', dark ? '#ffffff' : '#242424'),
      text2: g('--ui-text-2', dark ? '#d6d6d6' : '#616161'),
      text3: g('--ui-text-3', dark ? '#a8a8a8' : '#787878'),
      accent: g('--ui-accent', '#0078d4'),
      onAccent: g('--ui-on-accent', '#ffffff'),
      accentSoft: g('--ui-accent-soft', 'rgba(0,120,212,0.10)'),
      warn: g('--ui-warn', dark ? '#f2c661' : '#9d5d00'),
      ok: g('--ui-ok', dark ? '#6bd4ab' : '#107c5a'),
      cardRadius: parseFloat(g('--ui-card-radius', '8')) || 8,
      font: g('--ui-font', '"Segoe UI", "Microsoft YaHei UI", system-ui, sans-serif'),
      mono: g('--ui-font-mono', 'ui-monospace, Consolas, monospace'),
      headWeight: parseInt(g('--ui-weight-heading', '600'), 10) || 600
    };
  }

  /* ---------------- 绘图基础 ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function setFont(ctx, t, size, weight) {
    ctx.font = (weight || 400) + ' ' + size + 'px ' + t.font;
  }

  function fitText(ctx, text, maxW) {
    text = String(text == null ? '' : text);
    if (ctx.measureText(text).width <= maxW) return text;
    var ell = '…';
    var n = text.length;
    while (n > 0 && ctx.measureText(text.slice(0, n) + ell).width > maxW) n--;
    return text.slice(0, n) + ell;
  }

  function wrapText(ctx, text, maxW, maxLines) {
    text = String(text == null ? '' : text);
    var lines = [], line = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ctx.measureText(line + ch).width > maxW && line) {
        if (lines.length === maxLines - 1) {
          lines.push(fitText(ctx, line + text.slice(i), maxW));
          return lines;
        }
        /* 优先在最近的空格处换行（UA 令牌从中间断开很难读），没有空格才逐字断 */
        var cut = text[i] === ' ' ? -1 : line.lastIndexOf(' ');
        if (cut > 0) {
          lines.push(line.slice(0, cut));
          line = line.slice(cut + 1) + ch;
        } else {
          lines.push(line);
          line = ch;
        }
      } else {
        line += ch;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawBackdrop(ctx, t, W, H) {
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, W, H);
    function glow(cx, cy, r, rgb, a) {
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    if (t.theme === 'immersive') {
      if (t.dark) {
        glow(140, -60, 680, '10,89,247', 0.40); glow(1380, 60, 640, '79,180,227', 0.26); glow(780, H + 60, 760, '88,120,255', 0.24);
      } else {
        glow(140, -60, 680, '10,89,247', 0.18); glow(1380, 60, 640, '79,180,227', 0.22); glow(780, H + 60, 760, '88,120,255', 0.14);
      }
    } else if (t.theme === 'acorn') {
      if (t.dark) {
        glow(160, -60, 700, '143,91,215', 0.36); glow(1380, 160, 660, '255,140,90', 0.24);
      } else {
        glow(160, -60, 700, '143,91,215', 0.20); glow(1380, 160, 660, '255,153,102', 0.26);
      }
    } else if (t.theme === 'chrome') {
      glow(1240, -80, 660, '26,115,232', t.dark ? 0.20 : 0.12);
      glow(60, H, 600, '124,58,237', t.dark ? 0.14 : 0.08);
    } else {
      glow(1280, -100, 680, '0,120,212', t.dark ? 0.18 : 0.10);
      glow(20, H, 600, '0,120,212', t.dark ? 0.10 : 0.05);
    }
  }

  function drawCard(ctx, t, x, y, w, h) {
    var r = t.cardRadius;
    ctx.save();
    if (t.theme === 'chrome') {
      ctx.shadowColor = t.dark ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.16)';
      ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
    } else if (t.theme === 'acorn') {
      ctx.shadowColor = t.dark ? 'rgba(0,0,0,0.38)' : 'rgba(60,20,80,0.10)';
      ctx.shadowBlur = 16; ctx.shadowOffsetY = 4;
    } else if (t.theme === 'immersive') {
      ctx.shadowColor = t.dark ? 'rgba(0,0,0,0.36)' : 'rgba(10,60,140,0.10)';
      ctx.shadowBlur = 28; ctx.shadowOffsetY = 8;
    }
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = t.surface;
    ctx.fill();
    ctx.restore();
    if (t.theme === 'fluent' || t.theme === 'acorn' || t.theme === 'immersive') {
      var stroke = t.stroke;
      if (t.theme === 'acorn') stroke = t.dark ? 'rgba(255,255,255,0.10)' : 'rgba(60,30,80,0.10)';
      if (t.theme === 'immersive') stroke = t.dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.78)';
      ctx.save();
      roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(0, r - 0.5));
      ctx.lineWidth = 1;
      ctx.strokeStyle = stroke;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPill(ctx, t, xRight, y, text, h) {
    var wgt = (t.theme === 'fluent' || t.theme === 'acorn') ? 600 : 500;
    setFont(ctx, t, 11, wgt);
    var w = ctx.measureText(text).width + 22;
    var x = xRight - w;
    var r = h / 2;
    ctx.save();
    if (t.theme === 'immersive') {
      var g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, t.dark ? '#317af7' : '#0a59f7');
      g.addColorStop(1, t.dark ? '#5291ff' : '#3d86ff');
      roundRect(ctx, x, y, w, h, r);
      ctx.fillStyle = g; ctx.fill();
      ctx.fillStyle = '#ffffff';
    } else if (t.theme === 'chrome') {
      roundRect(ctx, x, y, w, h, r);
      ctx.fillStyle = t.dark ? '#0842a0' : '#d3e3fd'; ctx.fill();
      ctx.fillStyle = t.dark ? '#d3e3fd' : '#041e49';
    } else {
      roundRect(ctx, x, y, w, h, 4);
      ctx.fillStyle = t.accentSoft; ctx.fill();
      ctx.fillStyle = t.accent;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
    return w;
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function stampText(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  /* 隐私状态圆点：与面板 .pv-mark 同款（ok 绿底白勾 / warn 橙底白竖线 / neutral 灰框横线，竖线即横线旋转 90°） */
  function drawToneMark(ctx, t, cx, cy, tone) {
    ctx.save();
    var r = 5;
    if (tone === 'warn' || tone === 'ok') {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = tone === 'warn' ? t.warn : t.ok; ctx.fill();
      ctx.strokeStyle = t.onAccent; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (tone === 'ok') {
        ctx.beginPath();
        ctx.moveTo(cx - 2.2, cy + 0.1);
        ctx.lineTo(cx - 0.5, cy + 1.8);
        ctx.lineTo(cx + 2.4, cy - 1.8);
        ctx.stroke();
      } else {
        /* 白竖线 = neutral 横线旋转 90°（半长 2.2、圆头线帽） */
        ctx.beginPath();
        ctx.moveTo(cx, cy - 2.2);
        ctx.lineTo(cx, cy + 2.2);
        ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = t.strokeStrong; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = t.text3; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 2.2, cy);
      ctx.lineTo(cx + 2.2, cy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMark(ctx, t, cx, cy, on, rainbow) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    if (rainbow) {
      /* Google 主导 / 社区草案：炫彩圆点 —— 启用白勾、未启用半透明彩底白横 */
      var g;
      if (typeof ctx.createConicGradient === 'function') {
        g = ctx.createConicGradient(-Math.PI / 3, cx, cy);
        g.addColorStop(0, '#4285f4'); g.addColorStop(0.25, '#9b72cb'); g.addColorStop(0.45, '#d96570');
        g.addColorStop(0.65, '#fbbc04'); g.addColorStop(0.85, '#34a853'); g.addColorStop(1, '#4285f4');
      } else {
        g = ctx.createLinearGradient(cx - 5, cy - 5, cx + 5, cy + 5);
        g.addColorStop(0, '#4285f4'); g.addColorStop(0.35, '#d96570');
        g.addColorStop(0.65, '#fbbc04'); g.addColorStop(1, '#34a853');
      }
      ctx.globalAlpha = on ? 1 : 0.55;
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      if (on) {
        ctx.moveTo(cx - 2.2, cy + 0.1);
        ctx.lineTo(cx - 0.5, cy + 1.8);
        ctx.lineTo(cx + 2.4, cy - 1.8);
      } else {
        ctx.moveTo(cx - 2.2, cy);
        ctx.lineTo(cx + 2.2, cy);
      }
      ctx.stroke();
    } else if (on) {
      ctx.fillStyle = t.accent; ctx.fill();
      ctx.strokeStyle = t.onAccent; ctx.lineWidth = 1.5;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 2.2, cy + 0.1);
      ctx.lineTo(cx - 0.5, cy + 1.8);
      ctx.lineTo(cx + 2.4, cy - 1.8);
      ctx.stroke();
    } else {
      ctx.strokeStyle = t.strokeStrong; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = t.text3; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 2.2, cy);
      ctx.lineTo(cx + 2.2, cy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSymbolTile(ctx, t, img, x, y, size) {
    ctx.save();
    roundRect(ctx, x, y, size, size, Math.max(6, t.cardRadius - 2));
    ctx.fillStyle = t.surface; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = t.stroke; ctx.stroke();
    if (img) {
      /* 标识宽高比各不相同（Apple 偏高、Android 偏宽），按比例居中放进方块，不拉伸 */
      var inner = size * 0.64;
      var iw = img.naturalWidth || img.width || 1;
      var ih = img.naturalHeight || img.height || 1;
      var sc = Math.min(inner / iw, inner / ih);
      var dw = iw * sc, dh = ih * sc;
      ctx.drawImage(img, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
    } else {
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = t.text3; ctx.fill();
    }
    ctx.restore();
  }

  function drawSubCard(ctx, t, x, y, w, h) {
    ctx.save();
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, Math.max(4, t.cardRadius - 2));
    ctx.fillStyle = t.subtle; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = t.stroke; ctx.stroke();
    ctx.restore();
  }

  /* ---------------- 报告画布：与 Browser Info 面板展示同一份数据 ---------------- */
  /* 3:2 横版海报（逻辑 1620×1080，1.5× 导出 2430×1620）：
     页头（品牌标 + 标题 + 时间 / 主题）→ 身份卡 + 先进支持并排 → 隐私状态按组分栏面板 →
     User-Agent 通栏 → 页脚；各主题有独立的光晕与细线圆环装饰 */
  function drawDecor(ctx, t, W, H) {
    ctx.save();
    ctx.strokeStyle = t.accent;
    ctx.lineWidth = 2;
    var a1 = t.dark ? 0.16 : 0.10;
    var a2 = t.dark ? 0.09 : 0.06;
    ctx.globalAlpha = a1;
    [200, 280, 360].forEach(function (r) {
      ctx.beginPath(); ctx.arc(W - 30, 10, r, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.globalAlpha = a2;
    [200, 290].forEach(function (r) {
      ctx.beginPath(); ctx.arc(0, H, r, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.restore();
  }

  function drawReport(ctx, info, t, assets, now) {
    var W = 1620, H = 1080;
    var bi = info.bi || {};
    var PAD = 64, CW = W - PAD * 2, RIGHT = W - PAD;
    drawBackdrop(ctx, t, W, H);
    drawDecor(ctx, t, W, H);

    /* ── 页头：品牌标 + 标题 + 时间 / 主题 ── */
    var brand = assets && assets.prism;
    if (brand) {
      ctx.save();
      roundRect(ctx, PAD, 48, 48, 48, 12);
      ctx.clip();
      ctx.drawImage(brand, PAD, 48, 48, 48);
      ctx.restore();
    } else {
      ctx.save();
      roundRect(ctx, PAD, 48, 48, 48, 12);
      ctx.fillStyle = t.accent; ctx.fill();
      ctx.restore();
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = t.text; setFont(ctx, t, 40, t.headWeight);
    ctx.fillText('Browser Info', PAD + 66, 84);
    ctx.fillStyle = t.text3; setFont(ctx, t, 13, 500);
    ctx.fillText('浏览器环境报告 · 本地生成', PAD + 66, 108);

    ctx.textAlign = 'right';
    ctx.fillStyle = t.text3; setFont(ctx, t, 12, 400);
    ctx.fillText('生成于', RIGHT, 64);
    ctx.fillStyle = t.text; setFont(ctx, t, 18, t.headWeight);
    ctx.fillText(stampText(now), RIGHT, 90);
    drawPill(ctx, t, RIGHT, 102, (info.themeName || 'Fluent') + ' · ' + (info.dark ? '深色' : '浅色'), 28);

    /* ── 第一排左：身份卡（内核 / 系统 + 四行事实） ── */
    var row1Y = 152, row1H = 388;
    var idW = 680;
    drawCard(ctx, t, PAD, row1Y, idW, row1H);
    var hx = PAD + 28, innerR = PAD + idW - 28;
    var eng = bi.engine || { main: '—', sub: '' };
    var os = bi.os || { main: '—', sub: '' };

    drawSymbolTile(ctx, t, assets && assets.engine, hx, row1Y + 28, 58);
    ctx.textAlign = 'left';
    ctx.fillStyle = t.text3; setFont(ctx, t, 12.5, 400);
    ctx.fillText('内核版本', hx + 76, row1Y + 46);
    ctx.fillStyle = t.text; setFont(ctx, t, 33, t.headWeight);
    ctx.fillText(fitText(ctx, eng.main || '—', 500), hx + 76, row1Y + 84);
    ctx.fillStyle = t.text2; setFont(ctx, t, 14, 400);
    ctx.fillText(fitText(ctx, eng.sub || '', 500), hx + 76, row1Y + 108);
    ctx.strokeStyle = t.stroke; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(hx, row1Y + 128); ctx.lineTo(innerR, row1Y + 128); ctx.stroke();

    drawSymbolTile(ctx, t, assets && assets.os, hx, row1Y + 148, 58);
    ctx.fillStyle = t.text3; setFont(ctx, t, 12.5, 400);
    ctx.fillText('操作系统版本', hx + 76, row1Y + 166);
    ctx.fillStyle = t.text; setFont(ctx, t, 33, t.headWeight);
    ctx.fillText(fitText(ctx, os.main || '—', 500), hx + 76, row1Y + 204);
    ctx.fillStyle = t.text2; setFont(ctx, t, 14, 400);
    ctx.fillText(fitText(ctx, os.sub || '', 500), hx + 76, row1Y + 228);
    ctx.beginPath(); ctx.moveTo(hx, row1Y + 248); ctx.lineTo(innerR, row1Y + 248); ctx.stroke();

    var rows = bi.rows || {};
    var facts = [
      ['浏览器语言', (rows.language && rows.language.text) || '—'],
      ['硬件加速', (rows.accel && rows.accel.text) || '—'],
      ['时区', (rows.zone && rows.zone.text) || ''],
      ['网络连接', (rows.net && rows.net.text) || ''],
      ['代理状态', (rows.proxy && rows.proxy.text) || ''],
      ['浏览器账号', (rows.account && rows.account.text) || '']
    ];
    for (var fi = 0; fi < facts.length; fi++) {
      if (!facts[fi][1]) continue;
      var fcol = fi % 3, frow = Math.floor(fi / 3);
      var fx = hx + fcol * 208, fy = row1Y + 276 + frow * 54;
      ctx.textAlign = 'left';
      ctx.fillStyle = t.text3; setFont(ctx, t, 12, 400);
      ctx.fillText(facts[fi][0], fx, fy);
      ctx.fillStyle = t.text; setFont(ctx, t, 15.5, t.headWeight);
      ctx.fillText(fitText(ctx, facts[fi][1], 190), fx, fy + 24);
    }

    /* ── 第一排右：先进支持（≤12 项 3 列 × 4 行双行卡；>12 项 4 列 × 6 行紧凑卡 + 可用度分段条） ── */
    var bx = 768, bw = W - PAD - bx;
    drawCard(ctx, t, bx, row1Y, bw, row1H);
    var bIn = bx + 28, bInR = bx + bw - 28;
    ctx.textAlign = 'left'; ctx.fillStyle = t.text; setFont(ctx, t, 22, t.headWeight);
    ctx.fillText('先进支持', bIn, row1Y + 42);
    var feats = bi.features || [];
    ctx.textAlign = 'right'; ctx.fillStyle = t.text3; setFont(ctx, t, 12.5, 400);
    ctx.fillText((bi.featureCount || 0) + ' / ' + feats.length + ' 项可用', bInR, row1Y + 41);
    /* 图例：W3C 单色圆点 / Google 主导与社区草案炫彩圆点 */
    var lgX = bIn + 106, lgY = row1Y + 38;
    ctx.textAlign = 'left'; setFont(ctx, t, 11, 400);
    ctx.beginPath(); ctx.arc(lgX, lgY, 3, 0, Math.PI * 2); ctx.fillStyle = t.accent; ctx.fill();
    ctx.fillStyle = t.text3; ctx.fillText('W3C 标准', lgX + 8, row1Y + 42);
    var lgX2 = lgX + 8 + ctx.measureText('W3C 标准').width + 16;
    ctx.beginPath(); ctx.arc(lgX2, lgY, 3, 0, Math.PI * 2);
    var lgGrad;
    if (typeof ctx.createConicGradient === 'function') {
      lgGrad = ctx.createConicGradient(-Math.PI / 3, lgX2, lgY);
      lgGrad.addColorStop(0, '#4285f4'); lgGrad.addColorStop(0.25, '#9b72cb'); lgGrad.addColorStop(0.45, '#d96570');
      lgGrad.addColorStop(0.65, '#fbbc04'); lgGrad.addColorStop(0.85, '#34a853'); lgGrad.addColorStop(1, '#4285f4');
    } else {
      lgGrad = ctx.createLinearGradient(lgX2 - 3, lgY - 3, lgX2 + 3, lgY + 3);
      lgGrad.addColorStop(0, '#4285f4'); lgGrad.addColorStop(0.4, '#d96570');
      lgGrad.addColorStop(0.7, '#fbbc04'); lgGrad.addColorStop(1, '#34a853');
    }
    ctx.fillStyle = lgGrad; ctx.fill();
    ctx.fillStyle = t.text3; ctx.fillText('Google 主导 / 社区草案', lgX2 + 8, row1Y + 42);
    var compact = feats.length > 12;
    var maxShow = compact ? 28 : 12;
    var aCount = Math.min(feats.length, maxShow);
    if (aCount) {
      var segW = compact ? 10 : 16, segGap = compact ? 2 : 4, segTotal = aCount * segW + (aCount - 1) * segGap;
      for (var si = 0; si < aCount; si++) {
        roundRect(ctx, bInR - segTotal + si * (segW + segGap), row1Y + 51, segW, 5, 2.5);
        ctx.fillStyle = feats[si].on ? t.accent : t.strokeStrong;
        ctx.fill();
      }
    }
    var acols = compact ? 4 : 3;
    var acw = (bInR - bIn - (compact ? 8 : 12) * (acols - 1)) / acols;
    var dense = feats.length > 24;
    var ath = compact ? (dense ? 38 : 44) : 60, agap = compact ? (dense ? 5 : 6) : 9;
    for (var ai = 0; ai < feats.length && ai < maxShow; ai++) {
      var acol = ai % acols, arow = Math.floor(ai / acols);
      var tx = bIn + acol * (acw + (compact ? 8 : 12)), ty = row1Y + 70 + arow * (ath + agap);
      drawSubCard(ctx, t, tx, ty, acw, ath);
      ctx.textAlign = 'left';
      if (compact) {
        drawMark(ctx, t, tx + 18, ty + ath / 2, !!feats[ai].on, feats[ai].kind === 'google');
        var cTitle = feats[ai].title || '', cMax = acw - 42, cSize = dense ? 12.5 : 13;
        setFont(ctx, t, cSize, t.headWeight);
        while (cSize > 10 && ctx.measureText(cTitle).width > cMax) {
          cSize -= 0.5;
          setFont(ctx, t, cSize, t.headWeight);
        }
        ctx.fillStyle = feats[ai].on ? t.text : t.text2;
        ctx.fillText(cTitle, tx + 30, ty + ath / 2 + 4);
      } else {
        drawMark(ctx, t, tx + 20, ty + 22, !!feats[ai].on, feats[ai].kind === 'google');
        setFont(ctx, t, 15, t.headWeight);
        ctx.fillStyle = feats[ai].on ? t.text : t.text2;
        ctx.fillText(fitText(ctx, feats[ai].title || '', acw - 48), tx + 34, ty + 26);
        ctx.fillStyle = feats[ai].on ? t.text2 : t.text3;
        setFont(ctx, t, 12, 400);
        ctx.fillText(fitText(ctx, feats[ai].desc || '', acw - 48), tx + 34, ty + 46);
      }
    }

    /* ── 第二排：隐私状态（按组分栏并排 + 每项一段状态条） ── */
    var row2Y = 564, row2H = 316;
    drawCard(ctx, t, PAD, row2Y, CW, row2H);
    ctx.textAlign = 'left'; ctx.fillStyle = t.text; setFont(ctx, t, 22, t.headWeight);
    ctx.fillText('隐私状态', hx, row2Y + 42);
    /* 图例：橙 = 注意，绿 = 友好，灰 = 默认 */
    var pLgX = hx + 106, pLgY = row2Y + 38;
    setFont(ctx, t, 11, 400); ctx.fillStyle = t.text3;
    [[t.warn, '注意'], [t.ok, '友好'], [t.strokeStrong, '默认']].forEach(function (lg) {
      ctx.beginPath(); ctx.arc(pLgX, pLgY, 3, 0, Math.PI * 2); ctx.fillStyle = lg[0]; ctx.fill();
      ctx.fillStyle = t.text3; ctx.fillText(lg[1], pLgX + 8, row2Y + 42);
      pLgX += 8 + ctx.measureText(lg[1]).width + 14;
    });
    var sum = bi.privacySummary || { warn: 0, total: 0 };
    if (sum.total) {
      ctx.textAlign = 'right';
      ctx.fillStyle = sum.warn > 0 ? t.warn : t.ok;
      setFont(ctx, t, 12.5, 600);
      ctx.fillText(sum.warn > 0 ? sum.warn + ' 项需留意' : '未见宽松项', bInR, row2Y + 41);
    }
    var groups = bi.privacyGroups || [];
    var plist = bi.privacy || [];
    if (plist.length) {
      var pSegW = 14, pSegGap = 3;
      var pTotal = plist.length * pSegW + (plist.length - 1) * pSegGap;
      for (var ps = 0; ps < plist.length; ps++) {
        var pTone = plist[ps].tone === 'warn' ? t.warn : plist[ps].tone === 'ok' ? t.ok : t.strokeStrong;
        roundRect(ctx, bInR - pTotal + ps * (pSegW + pSegGap), row2Y + 51, pSegW, 5, 2.5);
        ctx.fillStyle = pTone; ctx.fill();
      }
    }
    /* 隐私状态与先进支持同一套 4 列小卡网格：每项一张卡（圆点 + 名称 + 状态），4 列 × n 行均匀留白；
       项目仍按四组顺序排列，组名在设置页的面板里呈现 */
    var pInnerR = RIGHT - 28;
    var pInner = pInnerR - hx;
    var pCols = 4, pGapX = 8, pGapY = 6;
    var pTileW = (pInner - pGapX * (pCols - 1)) / pCols;
    var pTop = row2Y + 64, pAvailH = row2H - 64 - 28;
    var pOrdered = [];
    groups.forEach(function (g) {
      plist.forEach(function (p) { if (p.group === g.id) pOrdered.push(p); });
    });
    plist.forEach(function (p) { if (pOrdered.indexOf(p) < 0) pOrdered.push(p); });
    var pRows = Math.max(1, Math.ceil(pOrdered.length / pCols));
    var pTileH = Math.max(28, (pAvailH - pGapY * (pRows - 1)) / pRows);
    for (var pi = 0; pi < pOrdered.length; pi++) {
      var p = pOrdered[pi];
      var pcol = pi % pCols, prow = Math.floor(pi / pCols);
      var px = hx + pcol * (pTileW + pGapX), py = pTop + prow * (pTileH + pGapY);
      var pcy = py + pTileH / 2;
      var toneColor = p.tone === 'warn' ? t.warn : p.tone === 'ok' ? t.ok : t.text3;
      drawSubCard(ctx, t, px, py, pTileW, pTileH);
      drawToneMark(ctx, t, px + 18, pcy, p.tone || 'neutral');
      /* 状态靠右，项目名用剩余宽度，不让状态把名称挤成省略号 */
      ctx.textAlign = 'right'; ctx.fillStyle = toneColor; setFont(ctx, t, 12.5, 600);
      var sv = fitText(ctx, p.value, 120);
      var sw = ctx.measureText(sv).width;
      ctx.fillText(sv, px + pTileW - 14, pcy + 4.5);
      ctx.textAlign = 'left'; ctx.fillStyle = t.text; setFont(ctx, t, 13.5, t.headWeight);
      ctx.fillText(fitText(ctx, p.title, pTileW - 30 - 14 - sw - 12), px + 30, pcy + 4.5);
    }

    /* ── 第三排：User-Agent 通栏（左侧标签 + 右侧等宽代码框） ── */
    var row3Y = 904, row3H = 92;
    drawCard(ctx, t, PAD, row3Y, CW, row3H);
    ctx.textAlign = 'left'; ctx.fillStyle = t.text; setFont(ctx, t, 15, t.headWeight);
    ctx.fillText('User-Agent', hx, row3Y + 38);
    ctx.fillStyle = t.text3; setFont(ctx, t, 11.5, 400);
    ctx.fillText('原始身份字符串', hx, row3Y + 58);
    var uaBoxX = hx + 172, uaBoxW = RIGHT - 28 - uaBoxX, uaBoxY = row3Y + 20, uaBoxH = 52;
    drawSubCard(ctx, t, uaBoxX, uaBoxY, uaBoxW, uaBoxH);
    ctx.font = '400 12px ' + t.mono;
    ctx.fillStyle = t.text2;
    var uaLines = wrapText(ctx, info.ua || '', uaBoxW - 36, 2);
    if (uaLines.length === 1) ctx.fillText(uaLines[0], uaBoxX + 18, uaBoxY + 32);
    else for (var li = 0; li < uaLines.length; li++) ctx.fillText(uaLines[li], uaBoxX + 18, uaBoxY + 22 + li * 18);

    /* ── 页脚 ── */
    ctx.strokeStyle = t.stroke; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(PAD, 1020); ctx.lineTo(RIGHT, 1020); ctx.stroke();
    if (brand) {
      ctx.save();
      roundRect(ctx, PAD, 1034, 28, 28, 7);
      ctx.clip();
      ctx.drawImage(brand, PAD, 1034, 28, 28);
      ctx.restore();
    } else {
      ctx.save();
      roundRect(ctx, PAD, 1034, 28, 28, 7);
      ctx.fillStyle = t.accent; ctx.fill();
      ctx.restore();
    }
    ctx.textAlign = 'left'; ctx.fillStyle = t.text; setFont(ctx, t, 14, t.headWeight);
    ctx.fillText(info.appName || 'Overseas', PAD + 40, 1054);
    var nw = ctx.measureText(info.appName || 'Overseas').width;
    if (info.version) {
      ctx.fillStyle = t.text3; setFont(ctx, t, 11.5, 400);
      ctx.fillText('v' + info.version, PAD + 40 + nw + 8, 1054);
    }
    ctx.textAlign = 'right'; ctx.fillStyle = t.text3; setFont(ctx, t, 11.5, 400);
    ctx.fillText('数据来自当前窗口的 User-Agent 与浏览器 Web API，仅代表此刻的浏览环境。', RIGHT, 1054);
    ctx.textAlign = 'left';
  }

  /* ---------------- 加载素材 / 生成 / 分享 ---------------- */
  function loadImage(src, timeout) {
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v || null); } }
      try {
        var img = new Image();
        img.onload = function () { finish(img); };
        img.onerror = function () { finish(null); };
        img.src = src;
        setTimeout(function () { finish(null); }, timeout || 800);
      } catch (e) { finish(null); }
    });
  }

  function loadLogo() {
    /* 与面板标识同一份矢量源，画到分享图 canvas 上在任意导出倍率都清晰 */
    var url = (window.chrome && chrome.runtime && chrome.runtime.getURL)
      ? chrome.runtime.getURL('prism-mark.svg') : 'prism-mark.svg';
    return loadImage(url, 800);
  }

  /* 把 Browser Info 的内联 SVG symbol 序列化成 data URL 再画到 canvas，
     与面板第一行的 Logo 是同一份图形；currentColor 替换为当前主题文字色 */
  function loadSymbol(symbolId, fallbackColor) {
    try {
      var sym = document.getElementById('bi-logo-' + (symbolId || 'globe'));
      var sprite = document.getElementById('biSprite');
      if (!sym || !sprite) return Promise.resolve(null);
      /* 沿用 symbol 自己的 viewBox 与宽高比（品牌图形有高有宽），currentColor 换成主题文字色 */
      var vb = sym.getAttribute('viewBox') || '0 0 24 24';
      var vbParts = vb.trim().split(/[\s,]+/);
      var vw = parseFloat(vbParts[2]) || 24, vh = parseFloat(vbParts[3]) || 24;
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + vw + '" height="' + vh + '" viewBox="' + vb + '">' +
        sym.innerHTML + '</svg>';
      svg = svg.replace(/currentColor/g, fallbackColor || '#333333');
      return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), 800);
    } catch (e) { return Promise.resolve(null); }
  }

  function loadAssets(t, info) {
    var bi = info.bi || {};
    var engLogo = bi.engine && bi.engine.logo;
    var osLogo = bi.os && bi.os.logo;
    return Promise.all([
      loadLogo(),
      loadSymbol(engLogo, t.text),
      loadSymbol(osLogo, t.text)
    ]).then(function (arr) {
      return { prism: arr[0], engine: arr[1], os: arr[2] };
    });
  }

  function renderCanvas(info, assets, t, now) {
    var scale = 1.5;
    var W = 1620, H = 1080;
    var canvas = document.createElement('canvas');
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    var ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    drawReport(ctx, info, t, assets, now);
    return canvas;
  }

  /* 每次分享都重新采集：面板与分享图读同一份 BrowserInfo.inspect() 结果 */
  function collectAsync() {
    var base = collect();
    if (!window.BrowserInfo || typeof window.BrowserInfo.inspect !== 'function') return Promise.resolve(base);
    return window.BrowserInfo.inspect().then(function (bi) {
      base.bi = bi;
      return base;
    }, function () { return base; });
  }

  function resolveInfo(info) {
    if (info && info.bi) return Promise.resolve(info);
    return collectAsync();
  }

  function buildBlob(info, now) {
    return resolveInfo(info).then(function (full) {
      var t = readTokens();
      return loadAssets(t, full).then(function (assets) {
        var canvas = renderCanvas(full, assets, t, now);
        return new Promise(function (resolve, reject) {
          try {
            canvas.toBlob(function (blob) {
              if (blob) resolve(blob);
              else reject(new Error('无法生成图片'));
            }, 'image/png');
          } catch (e) { reject(e); }
        });
      });
    });
  }

  function buildDataURL(info, now) {
    return resolveInfo(info).then(function (full) {
      var t = readTokens();
      return loadAssets(t, full).then(function (assets) {
        return renderCanvas(full, assets, t, now).toDataURL('image/png');
      });
    });
  }

  function reportFilename(info) {
    return 'overseas-browser-info-' + info.theme + '-' + (info.dark ? 'dark' : 'light') + '.png';
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    if (a.parentNode) a.parentNode.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function shareReport(info) {
    return resolveInfo(info).then(function (full) {
      var filename = reportFilename(full);
      return buildBlob(full).then(function (blob) {
        var canShareFiles = false;
        var file = null;
        try {
          if (navigator.share && navigator.canShare && typeof File === 'function') {
            file = new File([blob], filename, { type: 'image/png' });
            canShareFiles = navigator.canShare({ files: [file] });
          }
        } catch (e) { canShareFiles = false; }
        if (canShareFiles) {
          return navigator.share({
            files: [file],
            title: '浏览器环境报告',
            text: '我的浏览器与设备环境'
          }).then(function () {
            return { method: 'share', filename: filename };
          }, function (err) {
            if (err && err.name === 'AbortError') return { method: 'cancelled', filename: filename };
            downloadBlob(blob, filename);
            return { method: 'download', filename: filename };
          });
        }
        downloadBlob(blob, filename);
        return { method: 'download', filename: filename };
      });
    });
  }

  window.UAReport = {
    THEME_NAMES: THEME_NAMES,
    parseUA: parseUA,
    collect: collect,
    collectAsync: collectAsync,
    buildBlob: buildBlob,
    buildDataURL: buildDataURL,
    shareReport: shareReport,
    reportFilename: reportFilename
  };
})();
