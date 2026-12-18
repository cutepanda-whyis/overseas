/* Edge 商店：把「获取」按钮改成「复制链接」，点一下拿官方 CRX 直链。
 * 移植自 edge-addons-crx-fetcher.user.js（v2.6.2），去掉 GM_* 接口，改用扩展 API。
 * 不下载文件、不改 UA，只复制直链。
 */
(function () {
  'use strict';

  var ID_RE = /^[a-p]{32}$/;
  var CRX_TPL = 'https://edge.microsoft.com/extensionwebstorebase/v1/crx'
    + '?response=redirect&prodversion={PV}&acceptformat=crx2,crx3'
    + '&x=id%3D{ID}%26installsource%3Dondemand%26uc';
  var OWNED = 'crxHooked';
  var TEXT_IDLE = '复制链接';
  var TEXT_DONE = '查看链接';

  function log() {
    try { console.log.apply(console, ['[EdgeCRX]'].concat([].slice.call(arguments))); } catch (e) {}
  }

  function prodVersion() {
    var m = navigator.userAgent.match(/(?:Chrome|Edg)\/([\d.]+)/);
    return m ? m[1] : '120.0.0.0';
  }

  function crxUrl(id) {
    return CRX_TPL.replace('{PV}', prodVersion()).replace('{ID}', id);
  }

  function isWindows() {
    return /Windows/i.test(navigator.userAgent || '');
  }

  // 下载命令按系统走：Windows 给 PowerShell，其余给 curl
  function psQuote(v) { return "'" + String(v).replace(/'/g, "''") + "'"; }
  function shQuote(v) { return "'" + String(v).replace(/'/g, "'\"'\"'") + "'"; }
  function dlCommand(url, file) {
    if (isWindows()) {
      return 'Invoke-WebRequest -Uri ' + psQuote(url) + ' -OutFile ' + psQuote(file);
    }
    return 'curl -L -o ' + shQuote(file) + ' ' + shQuote(url);
  }

  function cmdLabel() {
    return isWindows() ? '切换为 PowerShell' : '切换为 curl';
  }

  function extractId(text) {
    var found = String(text || '').match(/[a-p]{32}/g) || [];
    return found.length ? found[0] : null;
  }

  function detailId() {
    var parts = location.pathname.split('/').filter(Boolean);
    var last = parts.length ? parts[parts.length - 1] : '';
    if (last && ID_RE.test(last)) return last;
    return extractId(location.pathname);
  }

  function idFromButton(btn) {
    if (!btn) return null;
    var m = String(btn.id || '').match(/^installButton-([a-p]{32})/);
    if (m) return m[1];
    var scope = btn.closest('[data-role="productcard-installButton"]') || btn.parentElement;
    var link = scope && scope.querySelector('a[href*="/addons/detail/"]');
    if (link) {
      var id = extractId(link.getAttribute('href') || '');
      if (id) return id;
    }
    var attr = btn.getAttribute('data-crx-id');
    if (attr && ID_RE.test(attr)) return attr;
    return detailId();
  }

  // ---------- 视觉规格：沿用商店原生「获取」按钮的取值 ----------
  var BTN_RULES = [
    ['background-color', '#2669EA'], ['background-image', 'none'],
    ['color', '#fff'], ['border', '0'], ['border-radius', '4px'],
    ['font-weight', '600'], ['min-width', '100px'], ['box-shadow', 'none'],
    ['opacity', '1'], ['pointer-events', 'auto'], ['cursor', 'pointer']
  ];
  var VIEW_RULES = [
    ['background-color', '#ffffff'], ['background-image', 'none'],
    ['color', '#2669EA'], ['border', '1px solid #2669EA'], ['border-radius', '4px'],
    ['font-weight', '600'], ['min-width', '100px'], ['box-shadow', 'none'],
    ['opacity', '1'], ['pointer-events', 'auto'], ['cursor', 'pointer']
  ];

  function applyButtonStyle(btn) {
    var rules = btn.getAttribute('data-crx-state') === 'copied' ? VIEW_RULES : BTN_RULES;
    for (var i = 0; i < rules.length; i++) {
      btn.style.setProperty(rules[i][0], rules[i][1], 'important');
    }
  }

  // ---------- 划掉「与你的浏览器不兼容」，旁边补「通过Overseas取得支持」 ----------
  var NOTE_TAG = 'data-crx-note';
  function patchIncompatible() {
    var nodes = document.querySelectorAll('.incompatible[slot="label"], .incompatible');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!/不兼容|incompatib/i.test(el.textContent || '')) continue;
      el.setAttribute('data-crx-struck', '1');
      el.style.setProperty('text-decoration', 'line-through', 'important');
      el.style.setProperty('text-decoration-color', 'rgba(191, 23, 34, 1)', 'important');
      el.style.setProperty('opacity', '0.7', 'important');
      var host = el.parentNode;
      if (!host) continue;
      if (host.querySelector('[' + NOTE_TAG + ']')) continue;
      var note = document.createElement('span');
      note.setAttribute(NOTE_TAG, '1');
      note.textContent = ' 通过Overseas取得支持';
      note.style.cssText = 'color:#107c10;font-size:10px;line-height:14px;'
        + 'margin-inline-start:6px;white-space:normal;';
      host.appendChild(note);
    }
  }

  function writableLabel(btn) {
    return btn.querySelector('[aria-label]') || btn.firstElementChild || btn;
  }

  function setButtonText(btn, text, state) {
    var label = writableLabel(btn);
    if (label.textContent !== text) label.textContent = text;
    label.setAttribute('aria-label', text);
    btn.setAttribute('title', text + '\nID: ' + (btn.getAttribute('data-crx-id') || ''));
    if (state) btn.setAttribute('data-crx-state', state);
  }

  function claim(btn, id) {
    if (!btn || btn.nodeType !== 1 || !id) return;
    btn.setAttribute('data-crx-id', id);
    btn.setAttribute(OWNED, '1');
    // 解除「与你的浏览器不兼容」造成的禁用
    btn.removeAttribute('disabled');
    btn.disabled = false;
    btn.setAttribute('aria-disabled', 'false');
    var state = btn.getAttribute('data-crx-state');
    if (!state) setButtonText(btn, TEXT_IDLE, 'idle');
    else if (state === 'copied') setButtonText(btn, TEXT_DONE, 'copied');
    applyButtonStyle(btn);
    log('claimed', id, btn.id || '(no id)', state || 'idle');
  }

  function claimAll() {
    var did = detailId();
    patchIncompatible();
    var btns = document.querySelectorAll('button[id^="installButton-"]');
    for (var i = 0; i < btns.length; i++) {
      var id = idFromButton(btns[i]);
      if (id) claim(btns[i], id);
    }
    var cards = document.querySelectorAll('[data-role="productcard-installButton"]');
    for (var j = 0; j < cards.length; j++) {
      var card = cards[j];
      if (card.querySelector('button[id^="installButton-"]')) continue;
      if (card.querySelector('button[data-crx-id]')) continue;
      var link = card.querySelector('a[href*="/addons/detail/"]')
        || (card.closest ? card.closest('a[href*="/addons/detail/"]') : null);
      var cid = link ? extractId(link.getAttribute('href') || '') : null;
      if (!cid) continue;
      var proxy = document.createElement('button');
      proxy.type = 'button';
      proxy.textContent = TEXT_IDLE;
      proxy.style.cssText = 'position:absolute;top:6px;right:6px;z-index:9999;'
        + 'padding:4px 9px;border:0;border-radius:4px;background:#2669EA;color:#fff;'
        + 'font:600 11px "Segoe UI",system-ui,sans-serif;cursor:pointer;min-width:100px';
      if (window.getComputedStyle(card).position === 'static') card.style.position = 'relative';
      card.appendChild(proxy);
      claim(proxy, cid);
    }
    if (did && !document.querySelector('button[data-crx-id="' + did + '"]')) {
      var h1 = document.querySelector('h1');
      if (h1 && !document.getElementById('edgecrx-detail-proxy')) {
        var p = document.createElement('button');
        p.type = 'button';
        p.id = 'edgecrx-detail-proxy';
        p.textContent = TEXT_IDLE;
        p.style.cssText = 'margin:10px 0;padding:8px 14px;border:0;border-radius:4px;'
          + 'background:#2669EA;color:#fff;font:600 12px "Segoe UI",system-ui,sans-serif;cursor:pointer';
        h1.parentNode.insertBefore(p, h1.nextSibling);
        claim(p, did);
      }
    }
  }

  // ---------- 复制：navigator.clipboard 优先，execCommand 兜底 ----------
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(
          function () { return true; },
          function () { return legacyCopy(text); }
        );
      }
    } catch (e) {}
    return Promise.resolve(legacyCopy(text));
  }

  // 剪贴板可能因权限挂住，超时也要给出反馈，不能卡着不动
  function withTimeout(p, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var finish = function (v) { if (!done) { done = true; resolve(v); } };
      setTimeout(function () { finish(false); }, ms);
      p.then(finish, function () { finish(false); });
    });
  }

  // ---------- 扩展名称与版本（只读 JSON，不下载文件） ----------
  var META_URL = 'https://microsoftedge.microsoft.com/addons/getproductdetailsbycrxid/';
  var metaCache = {};

  function fetchMeta(id) {
    if (metaCache[id]) return Promise.resolve(metaCache[id]);
    var fallback = { name: '', version: '' };
    return withTimeout(
      fetch(META_URL + id + '?hl=zh-CN', { credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .then(function (j) { return { name: j.name || '', version: j.version || '' }; })
        .catch(function () { return fallback; }),
      1500
    ).then(function (m) {
      var v = m || fallback;
      metaCache[id] = v;
      return v;
    });
  }

  // 文件名：名称-版本_ID.crx，取不到名称就退化为 ID.crx
  function fileName(meta, id) {
    var n = String((meta && meta.name) || '').trim();
    var v = String((meta && meta.version) || '').trim();
    n = n.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').slice(0, 80);
    v = v.replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '').slice(0, 40);
    if (!n) return id + '.crx';
    return (v ? n + '-' + v : n) + '_' + id + '.crx';
  }

  // ---------- 链接详情弹窗 ----------
  var MODAL_ID = 'edgecrx-link-modal';
  var STYLE_ID = 'edgecrx-style';

  // 商店页没有扩展的样式作用域，这里自备一套，取值对齐设置页的 token，
  // 深浅两套都写全，跟随系统主题
  var CSS = ''
    + '#edgecrx-link-modal{position:fixed;inset:0;z-index:2147483647;display:flex;'
    + 'align-items:center;justify-content:center;background:rgba(0,0,0,.4);'
    + 'font:14px/20px "Segoe UI Variable Text","Segoe UI","Microsoft YaHei UI",system-ui,sans-serif}'
    + '#edgecrx-link-modal .ec-card{position:relative;width:min(520px,90vw);box-sizing:border-box;'
    + 'padding:24px;background:#ffffff;color:rgba(0,0,0,.8956);border-radius:8px;'
    + 'box-shadow:0 12px 40px rgba(0,0,0,.28)}'
    + '#edgecrx-link-modal .ec-title{margin:0 0 4px;font-size:20px;line-height:28px;font-weight:600}'
    + '#edgecrx-link-modal .ec-hint{margin:0 0 16px;font-size:12px;line-height:16px;color:rgba(0,0,0,.6)}'
    + '#edgecrx-link-modal .ec-hint.is-err{color:#c42b1c}'
    + '#edgecrx-link-modal .ec-url{display:block;width:100%;box-sizing:border-box;height:32px;'
    + 'padding:0 12px;border:1px solid rgba(0,0,0,.12);border-bottom-color:rgba(0,0,0,.45);'
    + 'border-radius:4px;background:#fbfbfb;color:inherit;'
    + 'font:12px/30px ui-monospace,"Cascadia Code",Consolas,monospace;outline:0}'
    + '#edgecrx-link-modal .ec-url:focus{border-color:#0078d4;border-bottom-color:#0078d4;'
    + 'box-shadow:0 0 0 1px #0078d4}'
    + '#edgecrx-link-modal .ec-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:20px}'
    + '#edgecrx-link-modal .ec-btn{height:32px;padding:0 16px;border:1px solid rgba(0,0,0,.12);'
    + 'border-radius:4px;background:#fbfbfb;color:inherit;font-family:inherit;font-size:14px;'
    + 'cursor:pointer;transition:background-color .1s ease,border-color .1s ease}'
    + '#edgecrx-link-modal .ec-btn:hover{background:#f0f0f0;border-color:rgba(0,0,0,.2)}'
    + '#edgecrx-link-modal .ec-btn:focus-visible{outline:2px solid #0078d4;outline-offset:2px}'
    + '#edgecrx-link-modal .ec-btn.ec-primary{background:#0078d4;border-color:#0078d4;color:#fff;font-weight:600}'
    + '#edgecrx-link-modal .ec-btn.ec-primary:hover{background:#106ebe;border-color:#106ebe}'
    + '#edgecrx-link-modal .ec-close{position:absolute;top:10px;right:10px;width:28px;height:28px;'
    + 'padding:0;display:flex;align-items:center;justify-content:center;border:0;border-radius:4px;'
    + 'background:transparent;color:rgba(0,0,0,.6);cursor:pointer}'
    + '#edgecrx-link-modal .ec-close:hover{background:rgba(0,0,0,.06);color:rgba(0,0,0,.9)}'
    + '#edgecrx-link-modal .ec-close svg{width:12px;height:12px;fill:none;stroke:currentColor;'
    + 'stroke-width:1.4;stroke-linecap:round}'
    + '@media (prefers-color-scheme:dark){'
    + '#edgecrx-link-modal{background:rgba(0,0,0,.55)}'
    + '#edgecrx-link-modal .ec-card{background:#2b2b2b;color:#ffffff;'
    + 'box-shadow:0 12px 40px rgba(0,0,0,.5)}'
    + '#edgecrx-link-modal .ec-hint{color:rgba(255,255,255,.6)}'
    + '#edgecrx-link-modal .ec-hint.is-err{color:#ff99a4}'
    + '#edgecrx-link-modal .ec-url{border-color:rgba(255,255,255,.12);'
    + 'border-bottom-color:rgba(255,255,255,.45);background:#1f1f1f}'
    + '#edgecrx-link-modal .ec-url:focus{border-color:#60cdff;border-bottom-color:#60cdff;'
    + 'box-shadow:0 0 0 1px #60cdff}'
    + '#edgecrx-link-modal .ec-btn{border-color:rgba(255,255,255,.12);background:#323232}'
    + '#edgecrx-link-modal .ec-btn:hover{background:#3a3a3a;border-color:rgba(255,255,255,.2)}'
    + '#edgecrx-link-modal .ec-btn:focus-visible{outline-color:#60cdff}'
    + '#edgecrx-link-modal .ec-btn.ec-primary{background:#60cdff;border-color:#60cdff;color:#000}'
    + '#edgecrx-link-modal .ec-btn.ec-primary:hover{background:#7ad3ff;border-color:#7ad3ff}'
    + '#edgecrx-link-modal .ec-close{color:rgba(255,255,255,.6)}'
    + '#edgecrx-link-modal .ec-close:hover{background:rgba(255,255,255,.08);color:#fff}'
    + '}';

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  var modalReturnFocus = null;
  function closeModal() {
    var m = document.getElementById(MODAL_ID);
    if (m) m.remove();
    document.removeEventListener('keydown', onModalKey, true);
    if (modalReturnFocus && modalReturnFocus.isConnected) modalReturnFocus.focus();
    modalReturnFocus = null;
  }

  function onModalKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeModal();
      return;
    }
    if (e.key !== 'Tab') return;
    var modal = document.getElementById(MODAL_ID);
    if (!modal) return;
    var focusable = Array.prototype.filter.call(
      modal.querySelectorAll('input,button'),
      function (n) { return !n.disabled && n.offsetParent !== null; }
    );
    if (!focusable.length) { e.preventDefault(); return; }
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function showLinkModal(url, autoCopied, id, meta) {
    // 先记住触发元素，再关掉可能已存在的弹窗；closeModal 会消费并清空该字段
    var trigger = document.activeElement;
    closeModal();
    modalReturnFocus = trigger;
    ensureStyle();

    var wrap = el('div');
    wrap.id = MODAL_ID;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'edgecrx-link-title');
    var card = el('div', 'ec-card');

    var closeBtn = el('button', 'ec-close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭');
    closeBtn.title = '关闭';
    closeBtn.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true">'
      + '<path d="M2 2l8 8M10 2l-8 8"/></svg>';
    closeBtn.onclick = function (e) { e.stopPropagation(); closeModal(); };

    var title = el('h2', 'ec-title', '链接详情');
    title.id = 'edgecrx-link-title';
    var hint = el('p', 'ec-hint', autoCopied
      ? '已复制到剪贴板。'
      : '复制失败，请手动复制。');
    if (!autoCopied) hint.classList.add('is-err');

    var input = el('input', 'ec-url');
    input.type = 'text';
    input.readOnly = true;
    input.setAttribute('aria-label', '加载项下载地址或命令');
    input.value = url;

    var altCmd = dlCommand(url, fileName(meta, id));
    var showingAlt = false;

    var actions = el('div', 'ec-actions');
    var switchBtn = el('button', 'ec-btn', cmdLabel());
    switchBtn.type = 'button';
    var copyBtn = el('button', 'ec-btn ec-primary', '复制链接');
    copyBtn.type = 'button';

    switchBtn.onclick = function (e) {
      e.stopPropagation();
      showingAlt = !showingAlt;
      input.value = showingAlt ? altCmd : url;
      switchBtn.textContent = showingAlt ? '切换为直链' : cmdLabel();
      copyBtn.textContent = showingAlt ? '复制命令' : '复制链接';
      input.focus();
      input.select();
    };
    copyBtn.onclick = function (e) {
      e.stopPropagation();
      withTimeout(copyText(input.value), 1200).then(function (ok) {
        copyBtn.textContent = ok ? '已复制' : '请手动复制';
      });
    };

    actions.appendChild(switchBtn);
    actions.appendChild(copyBtn);
    card.appendChild(closeBtn);
    card.appendChild(title);
    card.appendChild(hint);
    card.appendChild(input);
    card.appendChild(actions);
    wrap.appendChild(card);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) closeModal(); });
    document.body.appendChild(wrap);
    document.addEventListener('keydown', onModalKey, true);
    input.focus();
    input.select();
  }

  // ---------- 点击接管：捕获阶段抢在 React 之前 ----------
  function onClickCapture(e) {
    // 弹窗内部的点击不参与劫持
    if (document.getElementById(MODAL_ID) && e.target && e.target.closest
        && e.target.closest('#' + MODAL_ID)) return;

    var btn = e.target && e.target.closest ? e.target.closest('button[data-crx-id]') : null;
    if (!btn) return;
    var id = btn.getAttribute('data-crx-id');
    if (!id || !ID_RE.test(id)) return;
    e.preventDefault();
    e.stopImmediatePropagation();

    var url = crxUrl(id);
    // 已经复制过：按真实复制结果打开详情，失败不能在下次打开时变成“已复制”
    if (btn.getAttribute('data-crx-state') === 'copied') {
      var copied = btn.getAttribute('data-crx-copied') === '1';
      fetchMeta(id).then(function (meta) { showLinkModal(url, copied, id, meta); });
      return;
    }
    // 剪贴板与元数据并行，curl 命令要用到名称和版本
    Promise.all([withTimeout(copyText(url), 1200), fetchMeta(id)]).then(function (r) {
      btn.setAttribute('data-crx-copied', r[0] ? '1' : '0');
      setButtonText(btn, TEXT_DONE, 'copied');
      applyButtonStyle(btn);
      showLinkModal(url, r[0], id, r[1]);
    });
  }

  // ---------- 开关：关闭时整段不启动，页面保持原样 ----------
  function boot() {
    document.addEventListener('click', onClickCapture, true);
    var pending = false;
    function schedule() {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; try { claimAll(); } catch (e) {} }, 120);
    }
    var mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, { childList: true, subtree: true });
    setInterval(function () { try { claimAll(); } catch (e) {} }, 2000);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', claimAll);
    } else {
      claimAll();
    }
  }

  function stop() {
    // 从开到关：把接管过的按钮还原，再刷新一次拿回 React 自己的状态
    var style = document.getElementById(STYLE_ID);
    if (style) style.remove();
    var m = document.getElementById(MODAL_ID);
    if (m) m.remove();
    var btns = document.querySelectorAll('button[data-crx-id]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].removeAttribute('data-crx-id');
      btns[i].removeAttribute('data-crx-state');
      btns[i].removeAttribute('data-crx-copied');
      btns[i].removeAttribute(OWNED);
    }
    location.reload();
  }

  var started = false;
  function apply(on) {
    if (on && !started) { started = true; boot(); }
    else if (!on && started) { started = false; stop(); }
  }

  try {
    chrome.storage.local.get(['extSearchConfig'], function (res) {
      var cfg = (res && res.extSearchConfig) || {};
      apply(cfg.edgeStoreInject !== false);   // 未配置时按开启处理
    });
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'local' || !changes.extSearchConfig) return;
      var next = changes.extSearchConfig.newValue || {};
      apply(next.edgeStoreInject !== false);
    });
  } catch (e) {
    apply(true);   // 拿不到配置时保持旧行为
  }

})();
