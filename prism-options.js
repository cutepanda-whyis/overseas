/* Overseas — 设置页逻辑
 * 信息架构：顶级项「AI」与「Prism」平级。
 *   providerKeys    —— 密钥表，按「服务商 × 功能」分格；各功能只写自己那一格
 *   aiConfig / aiDecisionConfig / asrConfig / webFetchConfig
 *                   —— AI 板块统一管理的服务配置（通用模型 / Decision 模型 / ASR 服务 / Web Fetch 服务），
 *                      功能只引用这些服务，不在自己的配置里保存服务选择
 *   prismConfig / prismDeepConfig / voiceConfig
 *                   —— 各功能自己的开关与参数（深度概览只保留 deepEnabled / deepCount，语音输入只保留 enabled）
 *   appearanceConfig —— 外观风格偏好（auto / fluent / chrome / acorn），由 theme.js 解析并应用到页面
 * 密钥不跟功能配置混存：服务配置与功能配置里都不存 key 字段。 */
(function () {
  'use strict';

  var AI_DEFAULTS = {
    provider: 'deepseek',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    key: '',
    model: 'deepseek-flash'
  };
  // Prism 是模块名，不设总开关；prismConfig.enabled 即 AI 概览的启用状态
  var Prism_DEFAULTS = { enabled: false, maxPoints: 6, qvEnabled: true, dedupeEnabled: true };
  var DECISION_DEFAULTS = { provider: 'typesafe', endpoint: '', model: '' };
  var DECISION_PROVIDERS = {
    typesafe: { endpoint: 'https://api.typesafe.ai/v1/systemone', model: 'jev-latest', models: ['jev-latest', 'jev-preview', 'jev-1.13.0'] },
    startlux: { endpoint: 'https://decision.startlux.com/v1/systemone', model: 'startlux-decision-27b-autothink', models: ['startlux-decision-27b-autothink'] }
  };
  var DEEP_DEFAULTS = { deepEnabled: false, deepCount: 3 };
  var Services = window.OverseasServices;
  var ASR_DEFAULT = (Services && Services.DEFAULTS.asr) || 'deepseek';
  var WEBFETCH_DEFAULT = (Services && Services.DEFAULTS.webFetch) || 'anysearch';

  /* 供应商预设：选 DeepSeek 填 Key 即用；框架统一，切换只是换地址。
   * 只影响通用模型的地址与模型；Web Fetch 服务由 AI 页的独立卡片管理。 */
  var PRESETS = {
    deepseek: { endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-flash' },
    openai: { endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
    lmstudio: { endpoint: 'http://localhost:1234/v1', model: '' },
    ollama: { endpoint: 'http://localhost:11434/v1', model: '' },
    custom: null
  };
  // 本地模型服务没有预设模型列表：切换后由常驻的模型提示位说明下一步，不写入操作状态区
  var MODEL_HINT_DEFAULT = '填写地址和 API Key 后可自动获取模型列表，也可手动输入模型名称；本地服务无需 Key。';
  var LOCAL_MODEL_HINTS = {
    lmstudio: '本地服务没有预设模型：填写 LM Studio 的 Model ID，或点「获取模型」读取本机模型。',
    ollama: '本地服务没有预设模型：填写 Ollama 的 Model ID，或点「获取模型」读取本机模型。'
  };
  var DEC_MODEL_HINT_DEFAULT = '填写 API Key 后可获取模型列表，也可手动输入模型名称；本地服务无需 Key。';

  var $ = function (id) { return document.getElementById(id); };
  // 原生 select 被 ui-select.js 增强为自定义下拉；选项或值改动后同步显示（组件缺失时静默跳过）
  function syncSelect(target) {
    if (!window.UISelect) return;
    if (target) window.UISelect.sync(typeof target === 'string' ? $(target) : target);
    else window.UISelect.syncAll();
  }
  /* 自定义下拉的 Logo 写在 option 的 data-logo 上；mono / dark 由 ui-select.css 在深色模式处理 */
  function setOptionLogo(opt, logo) {
    if (!opt || !logo || !logo.src) return;
    opt.setAttribute('data-logo', logo.src);
    if (logo.mono) opt.setAttribute('data-logo-mono', 'true');
    if (logo.dark) opt.setAttribute('data-logo-dark', 'true');
  }
  var MODEL_IDS = []; // 最近一次从接口读到的模型 id
  var DEC_MODEL_IDS = []; // Decision 模型（TypeSafe / StartLux）可选模型
  var Keys = window.OverseasKeys;
  var KEYS = {};      // 当前密钥表（providerKeys），页面内改一格就整体写回
  var EXT_KEY = 'extSearchConfig';

  function pick(src, keys) {
    var out = {};
    keys.forEach(function (k) { if (src[k] !== undefined) out[k] = src[k]; });
    return out;
  }

  function setStatus(id, text, kind) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }

  function syncModelHint(pid) {
    var el = $('modelHint');
    if (el) el.textContent = LOCAL_MODEL_HINTS[pid] || MODEL_HINT_DEFAULT;
  }

  /* 状态提示只反映最近一次主动操作（保存 / 测试连接 / 获取模型 / 导入）的结果；
     用户改动了对应板块的配置，旧反馈随之清空，切换选项也不会自动写入新提示 */
  var STATUS_BY_FIELD = {
    provider: 'status', endpoint: 'status', key: 'status', model: 'status', modelCustom: 'status',
    decProvider: 'decStatus', decEndpoint: 'decStatus', decKey: 'decStatus', decModel: 'decStatus', decModelCustom: 'decStatus',
    maxPoints: 'overviewStatus',
    deepEnabled: 'deepStatus', deepCount: 'deepStatus',
    fetchProvider: 'fetchStatus', fetchKey: 'fetchStatus', anysearchKey: 'fetchStatus',
    voiceProvider: 'voiceImportStatus', voiceKey: 'voiceImportStatus', voiceCustom: 'voiceImportStatus'
  };
  function clearStatusFor(target) {
    var sid = target && target.id && STATUS_BY_FIELD[target.id];
    if (sid) setStatus(sid, '');
  }
  document.addEventListener('input', function (e) { clearStatusFor(e.target); });
  document.addEventListener('change', function (e) { clearStatusFor(e.target); });

  /* 功能预览图跟随开关状态：卡片上的图只在 data-on="true" 时呈现开启形态 */
  function setPreviewState(id, on) {
    var el = $(id);
    if (el) el.setAttribute('data-on', on ? 'true' : 'false');
  }
  function setVoicePreview(on) {
    setPreviewState('cardVoice', on);
    var page = $('pageNewtab');
    if (page) page.setAttribute('data-voice', on ? 'on' : 'off');
  }
  function refreshVoiceState(voice) {
    // 语音输入功能配置只保留 enabled；供应商选择在 AI 板块的 asrConfig
    var on = !(voice && voice.enabled === false);
    voiceState = { enabled: on };
    setVoicePreview(on);
    if ($('voiceEnabled')) $('voiceEnabled').checked = on;
  }

  /* ---------- 侧栏导航：一次只显示一个分区 ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll('#nav a'));
  var pages = Array.prototype.slice.call(document.querySelectorAll('section.page'));
  var PAGES = pages.map(function (p) { return p.getAttribute('data-page'); });
  var THEME_KEY = 'appearanceConfig';

  /* 风格卡片由 theme.js 的注册表生成：新增风格只改 theme.js 与 themes.css，本文件不动。 */
  function renderThemeOptions() {
    var T = window.OverseasTheme;
    var grid = $('themeGrid');
    if (!T || !grid || grid.children.length) return;
    T.OPTIONS.forEach(function (item) {
      var label = document.createElement('label');
      label.className = 'theme-option';

      var input = document.createElement('input');
      input.type = 'radio';
      input.name = 'uiTheme';
      input.value = item.id;
      label.appendChild(input);

      var card = document.createElement('span');
      card.className = 'theme-card';
      var preview = document.createElement('span');
      preview.className = 'theme-preview theme-preview-' + item.id;
      preview.setAttribute('aria-hidden', 'true');
      var bar = document.createElement('span');
      bar.className = 'tp-bar';
      for (var i = 0; i < 3; i++) bar.appendChild(document.createElement('i'));
      preview.appendChild(bar);
      var field = document.createElement('span');
      field.className = 'tp-search';
      preview.appendChild(field);
      card.appendChild(preview);

      var meta = document.createElement('span');
      meta.className = 'theme-meta';
      var name = document.createElement('span');
      name.className = 'theme-name';
      name.textContent = item.name;
      var desc = document.createElement('span');
      desc.className = 'theme-desc';
      desc.textContent = item.desc;
      meta.appendChild(name);
      meta.appendChild(desc);
      card.appendChild(meta);

      if (item.design) {
        var base = document.createElement('span');
        base.className = 'theme-base';
        var logo = document.createElement('span');
        logo.className = 'theme-logo';
        logo.setAttribute('aria-hidden', 'true');
        logo.innerHTML = item.logo || '';
        base.appendChild(logo);
        var baseText = document.createElement('span');
        baseText.className = 'theme-base-text';
        baseText.appendChild(document.createTextNode('依据 '));
        var brand = document.createElement('b');
        brand.className = 'theme-base-name';
        brand.textContent = item.design;
        if (item.brand) {
          if (/gradient/i.test(item.brand)) {
            // 与搜索页翻译来源的渐变品牌字同一做法：background-clip: text
            brand.classList.add('is-gradient');
            brand.style.backgroundImage = item.brand;
          } else {
            brand.style.color = item.brand;   // 与搜索署名一致：品牌名用品牌色
          }
        }
        baseText.appendChild(brand);
        baseText.appendChild(document.createTextNode(T.designSuffix ? T.designSuffix(item.design) : ''));
        base.appendChild(baseText);
        card.appendChild(base);
      } else {
        // Auto：当前匹配到的具体风格写在卡片内部底行（与其它卡片的署名行同位置）
        var matchId = T.resolve(item.id);
        var matched = null;
        for (var m = 0; m < T.THEMES.length; m++) {
          if (T.THEMES[m].id === matchId) { matched = T.THEMES[m]; break; }
        }
        var autoBase = document.createElement('span');
        autoBase.className = 'theme-base theme-auto';
        autoBase.id = 'themeAutoMatch';
        var autoDot = document.createElement('span');
        autoDot.className = 'theme-auto-dot';
        autoDot.setAttribute('aria-hidden', 'true');
        if (matched && matched.brand) {
          if (/gradient/i.test(matched.brand)) autoDot.style.backgroundImage = matched.brand;
          else autoDot.style.backgroundColor = matched.brand;
        }
        autoBase.appendChild(autoDot);
        var autoText = document.createElement('span');
        autoText.className = 'theme-base-text';
        autoText.appendChild(document.createTextNode('当前匹配 '));
        var autoName = document.createElement('b');
        autoName.className = 'theme-base-name';
        autoName.textContent = matched ? matched.name : '';
        if (matched && matched.brand) {
          if (/gradient/i.test(matched.brand)) {
            autoName.classList.add('is-gradient');
            autoName.style.backgroundImage = matched.brand;
          } else {
            autoName.style.color = matched.brand;
          }
        }
        autoText.appendChild(autoName);
        autoBase.appendChild(autoText);
        card.appendChild(autoBase);
      }

      var check = document.createElement('span');
      check.className = 'theme-check';
      check.setAttribute('aria-hidden', 'true');
      card.appendChild(check);
      label.appendChild(card);
      grid.appendChild(label);
    });
  }

  function applyThemeChoice(theme) {
    var T = window.OverseasTheme;
    var pref = T ? T.normalize(theme) : (theme || 'auto');
    var inputs = document.querySelectorAll('input[name="uiTheme"]');
    for (var i = 0; i < inputs.length; i++) inputs[i].checked = inputs[i].value === pref;
    var notice = $('themeNotice');
    if (!notice) return;
    // 声明跟随当前选中的风格常驻显示（载入、切换、其它页面同步时都刷新），
    // 文案里的设计体系取选中风格；Auto 取实际匹配到的风格
    var shown = pref === 'auto' && T ? T.resolve(pref) : pref;
    var item = null;
    if (T && T.OPTIONS) {
      for (var k = 0; k < T.OPTIONS.length; k++) {
        if (T.OPTIONS[k].id === shown) { item = T.OPTIONS[k]; break; }
      }
    }
    var design = item && item.design;
    notice.textContent = design
      ? '「依据 ' + design + (T.designSuffix ? T.designSuffix(design) : '') + '」仅说明界面参考了对应的公开设计体系；风格名称与标识归各自权利人所有，不代表授权、认证、合作或背书。'
      : '风格名称与标识归各自权利人所有，不代表授权、认证、合作或背书。';
    notice.hidden = false;
    // 切风格会改变字体与控件尺寸，卡片流的整宽 / 并排判定随之重算
    if (window.CardFlow) setTimeout(function () { window.CardFlow.refresh(); }, 0);
    setTimeout(syncNavTop, 0);
  }

  function show(page) {
    if (PAGES.indexOf(page) < 0) page = 'ai';
    links.forEach(function (x) {
      var selected = x.getAttribute('data-page') === page;
      x.classList.toggle('on', selected);
      x.setAttribute('aria-current', selected ? 'page' : 'false');
    });
    pages.forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-page') === page); });
    // Browser Info 只在真正打开「关于」分区时检测（含本机 WebRTC 候选探测），其它分区加载时不做
    if (page === 'about') renderBrowserInfo();
    ['status', 'decStatus', 'deepStatus', 'overviewStatus', 'fetchStatus', 'voiceImportStatus'].forEach(function (id) {
      setStatus(id, '');
    });
    if (window.CardFlow) window.CardFlow.refresh();
    syncNavTop();
  }

  function pageFromHash() {
    var h = (location.hash || '').replace(/^#/, '');
    return PAGES.indexOf(h) >= 0 ? h : 'ai';
  }

  links.forEach(function (a) {
    var page = a.getAttribute('data-page');
    // 带 href 才能进入 Tab 序列；点击仍由统一 show() 处理
    a.setAttribute('href', '#' + page);
    a.addEventListener('click', function (e) {
      e.preventDefault();
      if (history.replaceState) history.replaceState(null, '', '#' + page);
      show(page);
      window.scrollTo(0, 0);
      syncNavRail();
    });
  });
  window.addEventListener('hashchange', function () { show(pageFromHash()); });

  /* ---------- 导航：顶部单行可横向滑动（点击置顶，同搜索类别条）；滚出视野后收起为左上角圆形按钮，点击弹出竖向列表 ---------- */
  var navEl = $('nav');
  var navDock = $('navDock');
  var navFab = $('navFab');
  var navSep = navEl ? navEl.querySelector('.sep') : null;
  var navOriginal = navEl ? Array.prototype.slice.call(navEl.children) : [];
  var navRail = false;
  var navOpen = false;
  var navTopOverflow = false;
  var navFlowH = navEl ? navEl.offsetHeight : 0;

  // 顶部导航溢出（放到不下了）时，把当前分区移到最前并回到开头；能完整放下时恢复原始顺序。
  // 与搜索类别条（newtab.js 的 syncCatLayout）一致；收起为悬浮列表后沿用进入时的顶部溢出状态，
  // 列表顺序始终与顶部一致（滚动中切页 / 刷新恢复滚动位置也能对应当前分区）。
  // 置顶时分隔线排到末尾并只隐藏视觉（保留占位），内容总宽前后一致，临界宽度下判定不来回摆动。
  function syncNavTop() {
    if (!navEl) return;
    var active = navEl.querySelector('a.on');
    var overflow = navRail ? navTopOverflow : (navEl.scrollWidth > navEl.clientWidth + 1);
    var pinned = !!active && navOriginal.indexOf(active) > 0 && overflow;
    var desired = [];
    if (pinned) {
      desired.push(active);
      navOriginal.forEach(function (node) {
        if (node !== active && node !== navSep) desired.push(node);
      });
      if (navSep) desired.push(navSep);
    } else {
      desired = navOriginal.slice();
    }
    var cur = Array.prototype.slice.call(navEl.children);
    var same = cur.length === desired.length && cur.every(function (node, i) { return node === desired[i]; });
    var focused = document.activeElement;
    if (!same) {
      desired.forEach(function (node) { navEl.appendChild(node); });
      if (focused && navEl.contains(focused) && focused.focus) {
        try { focused.focus({ preventScroll: true }); } catch (e) { focused.focus(); }
      }
    }
    if (navSep) navSep.style.visibility = pinned ? 'hidden' : '';
    if (!navRail && (pinned || !same)) navEl.scrollLeft = 0;
  }

  function setNavOpen(open) {
    navOpen = !!open && navRail;
    document.body.classList.toggle('nav-open', navOpen);
    if (navFab) navFab.setAttribute('aria-expanded', navOpen ? 'true' : 'false');
  }
  function syncNavRail() {
    if (!navEl || !navDock) return;
    var top = navDock.getBoundingClientRect().top;
    if (!navRail && top <= 0) {
      // 进入收起态前记下顶部单行导航是否溢出，供悬浮列表内切页时判断置顶
      navTopOverflow = navEl.scrollWidth > navEl.clientWidth + 1;
      navDock.style.height = navFlowH + 'px';
      navRail = true;
      document.body.classList.add('nav-rail');
      // 滚动后先收起：由左下角按钮展开
      setNavOpen(false);
    } else if (navRail && top >= 12) {
      navRail = false;
      document.body.classList.remove('nav-rail');
      navDock.style.height = '';
      setNavOpen(false);
      // 回到顶部后按单行顶部导航重新判断是否溢出 / 置顶
      syncNavTop();
    }
  }
  if (navFab) {
    navFab.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!navRail) return;
      setNavOpen(!navOpen);
      if (navOpen) {
        var on = navEl.querySelector('a.on');
        if (on) { try { on.focus({ preventScroll: true }); } catch (err) { on.focus(); } }
      } else {
        navFab.focus();
      }
    });
  }
  document.addEventListener('click', function (e) {
    if (!navOpen) return;
    if (navEl && navEl.contains(e.target)) return;
    if (navFab && navFab.contains(e.target)) return;
    setNavOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && navOpen) {
      setNavOpen(false);
      if (navFab) navFab.focus();
    }
  });
  window.addEventListener('scroll', syncNavRail, { passive: true });
  var navTopTimer = 0;
  window.addEventListener('resize', function () {
    if (!navRail && navEl) navFlowH = navEl.offsetHeight;
    syncNavRail();
    clearTimeout(navTopTimer);
    navTopTimer = setTimeout(syncNavTop, 120);
  });
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
    document.fonts.ready.then(function () { syncNavTop(); });
  }
  // 先按顶部单行导航判断溢出 / 置顶，再进入收起态：刷新后浏览器恢复滚动位置时
  // 弹出列表的顺序也能对应当前分区
  syncNavTop();
  syncNavRail();

  /* ---------- 读取三层配置 ---------- */
  function loadDeep(res) {
    // 深度概览只持有功能开关与网页数量；抓取服务由 AI 页的 Web Fetch 服务统一提供
    return Object.assign({}, DEEP_DEFAULTS, pick((res && res.prismDeepConfig) || {}, [
      'deepEnabled', 'deepCount'
    ]));
  }

  // 抓取服务的字段随供应商变化：两家的鉴权与计费不一样
  var FETCH_HINTS = {
    deepseek: '按成功调用计费，$0.75 / 1000 次，费用计入 DeepSeek 账户。',
    anysearch: '支持匿名调用，每日 1000 次；填写 Key 后按 $3 / 1000 次计费，失败与超时不计费。'
  };
  var FETCH_ORIGINS = {
    deepseek: 'https://api.deepseek.com/*',
    anysearch: 'https://api.anysearch.com/*'
  };

  function syncFetchProvider() {
    var v = $('fetchProvider').value === 'anysearch' ? 'anysearch' : 'deepseek';
    $('rowFetchKey').hidden = v !== 'deepseek';
    $('rowAnyKey').hidden = v !== 'anysearch';
    $('fetchProviderHint').textContent = FETCH_HINTS[v];
  }

  /* Web Fetch 服务属于 AI 板块的全局服务：切换供应商即写 webFetchConfig，与深度概览功能配置解耦 */
  function setFetchProvider() {
    syncFetchProvider();
    setStatus('fetchStatus', '');
    var v = $('fetchProvider').value === 'anysearch' ? 'anysearch' : 'deepseek';
    webFetchState = { provider: v };
    syncSaveButtons();
    chrome.storage.local.set({ webFetchConfig: webFetchState }, function () {
      if (chrome.runtime.lastError) return;
      notifyContent();
    });
  }

  /* 测试连接：用一次真实抓取验证端点与凭据（按成功调用计费） */
  if ($('fetchTest')) {
    $('fetchTest').addEventListener('click', function () {
      var btn = this;
      var provider = $('fetchProvider').value === 'anysearch' ? 'anysearch' : 'deepseek';
      var key = provider === 'anysearch' ? $('anysearchKey').value.trim() : $('fetchKey').value.trim();
      if (provider === 'deepseek' && !key) { setStatus('fetchStatus', '请先填写 API Key。', 'err'); return; }
      // 测试期间改了供应商或 Key：结果不再适用于当前表单，返回时按当前值丢弃
      var stale = function () {
        var curP = $('fetchProvider').value === 'anysearch' ? 'anysearch' : 'deepseek';
        var curK = curP === 'anysearch' ? $('anysearchKey').value.trim() : $('fetchKey').value.trim();
        return curP !== provider || curK !== key;
      };
      btn.disabled = true;
      setStatus('fetchStatus', '正在测试…', '');
      requestOrigins([FETCH_ORIGINS[provider]], function (permErr) {
        if (permErr) {
          btn.disabled = false;
          if (!stale()) setStatus('fetchStatus', permErr, 'err');
          return;
        }
        if (stale()) { btn.disabled = false; return; }
        chrome.runtime.sendMessage({ type: 'prism:testFetch', provider: provider, key: key }, function (res) {
          btn.disabled = false;
          if (stale()) return;
          if (chrome.runtime.lastError) {
            setStatus('fetchStatus', '连接失败：' + chrome.runtime.lastError.message, 'err');
            return;
          }
          if (!res || !res.ok) {
            setStatus('fetchStatus', '连接失败：' + ((res && res.error) || '未知错误'), 'err');
            return;
          }
          setStatus('fetchStatus', '已连接', 'ok');
        });
      });
    });
  }

  /* 设置页各功能分区常驻，配置不随开关状态收起；开关点击即生效。 */
  var deepOn = false;   // 当前深度概览开关状态：保存校验时据此决定要不要申请抓取端点权限
  var siState = Object.assign({}, Prism_DEFAULTS);
  var deepState = Object.assign({}, DEEP_DEFAULTS);
  var webFetchState = { provider: WEBFETCH_DEFAULT };
  var asrState = { provider: ASR_DEFAULT };
  var voiceState = {};
  /* 已落盘 / 已即时生效的基线：保存按钮只在表单与基线不一致时出现 */
  var aiSaved = null;
  var decSaved = null;
  var siSaved = null;
  var deepSaved = null;

  /* 深度概览关闭时，下属设置（网页数量与保存）置灰禁用，样式与快速切换关闭时一致 */
  function syncDeepEnabled() {
    var on = $('deepEnabled') ? $('deepEnabled').checked : false;
    var card = $('cardDeep');
    if (card) card.classList.toggle('is-disabled', !on);
    if ($('deepCount')) $('deepCount').disabled = !on;
    if ($('saveDeep')) $('saveDeep').disabled = !on;
    if (!on) setStatus('deepStatus', '');
    syncSaveButtons();
  }

  function refreshFeatureState(si, deep) {
    var siOn = !!si.enabled;
    var qvOn = si.qvEnabled !== false;
    var ddOn = si.dedupeEnabled !== false;
    deepOn = !!deep.deepEnabled;
    siState = Object.assign({}, Prism_DEFAULTS, pick(si, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled']));
    deepState = Object.assign({}, DEEP_DEFAULTS, pick(deep, ['deepEnabled', 'deepCount']));
    setPreviewState('cardPrism', siOn);
    setPreviewState('cardQuickVerify', qvOn);
    setPreviewState('cardDedupe', ddOn);
    if ($('overviewEnabled')) $('overviewEnabled').checked = siOn;
    if ($('deepEnabled')) $('deepEnabled').checked = deepOn;
    syncDeepEnabled();
    if ($('qvEnabled')) $('qvEnabled').checked = qvOn;
    if ($('dedupeEnabled')) $('dedupeEnabled').checked = ddOn;
  }

  function load() {
    chrome.storage.local.get(['aiConfig', 'aiDecisionConfig', 'asrConfig', 'webFetchConfig', 'prismConfig', 'prismDeepConfig',
      'voiceConfig', 'voiceCustom', 'providerKeys', 'appearanceConfig', EXT_KEY], function (res) {
      var ai = Object.assign({}, AI_DEFAULTS, pick(res.aiConfig || {}, ['provider', 'endpoint', 'model']));
      var si = Object.assign({}, Prism_DEFAULTS, pick(res.prismConfig || {}, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled']));
      var d = loadDeep(res);
      // AI 服务配置：asrConfig / webFetchConfig 是唯一真源
      asrState = { provider: Services ? Services.asrOf(res) : ((res.asrConfig && res.asrConfig.provider) || ASR_DEFAULT) };
      webFetchState = { provider: Services ? Services.fetchOf(res) : ((res.webFetchConfig && res.webFetchConfig.provider) || WEBFETCH_DEFAULT) };
      KEYS = Keys.normalize(res.providerKeys);
      ai.key = Keys.get(KEYS, 'model', ai.provider);

      $('provider').value = ['deepseek', 'openai', 'lmstudio', 'ollama', 'custom'].indexOf(ai.provider) >= 0 ? ai.provider : 'custom';
      $('endpoint').value = ai.endpoint || AI_DEFAULTS.endpoint;
      $('key').value = Keys.get(KEYS, 'model', $('provider').value);
      // 本地服务预设模型为空：没有保存过的模型时显示「自定义」空输入，不借用其它供应商的默认模型
      var aiPreset = PRESETS[$('provider').value] || null;
      setModelOptions(ai.model || (aiPreset && aiPreset.model) || '');
      syncModelHint($('provider').value);

      $('maxPoints').value = si.maxPoints || Prism_DEFAULTS.maxPoints;

      // Decision 模型：默认展示对应供应商的预设端点与常用模型；未填 Key 时不启用
      var dec = Object.assign({}, DECISION_DEFAULTS, res.aiDecisionConfig || {});
      var decPid = DECISION_PROVIDERS[dec.provider] ? dec.provider : 'typesafe';
      var decPreset = DECISION_PROVIDERS[decPid];
      $('decProvider').value = decPid;
      $('decEndpoint').value = dec.endpoint || decPreset.endpoint;
      $('decKey').value = Keys.get(KEYS, 'decision', decPid);
      DEC_MODEL_IDS = decPreset.models.slice();
      setDecModelOptions(dec.model || decPreset.model);
      $('decModelHint').textContent = DEC_MODEL_HINT_DEFAULT;

      // Web Fetch 服务属于 AI 板块；深度概览只读取它的当前选择并展示引用
      $('fetchProvider').value = webFetchState.provider === 'anysearch' ? 'anysearch' : 'deepseek';
      $('fetchKey').value = Keys.get(KEYS, 'fetch', 'deepseek');
      $('anysearchKey').value = Keys.get(KEYS, 'fetch', 'anysearch');
      $('deepCount').value = d.deepCount || DEEP_DEFAULTS.deepCount;
      syncFetchProvider();

      loadExt(res);
      applyThemeChoice(res.appearanceConfig && res.appearanceConfig.theme);
      refreshFeatureState(si, d);
      refreshVoiceState(res.voiceConfig);
      show(pageFromHash());
      syncSelect();
      // 记录已落盘基线：首次打开时所有保存按钮都应隐藏，只有改了内容才出现
      aiSaved = { provider: $('provider').value, endpoint: $('endpoint').value.trim(), model: modelValue() };
      decSaved = { provider: $('decProvider').value, endpoint: $('decEndpoint').value.trim(), model: decModelValue() };
      siSaved = collectSI();
      deepSaved = collectDeep();
      syncSaveButtons();
      // 已配置过就顺手拉一次模型列表，省得每次手点
      if (ai.endpoint && (ai.key || keyOptional(ai))) setTimeout(function () { loadModels(true); }, 200);
    });
  }

  // 面板里开关一变，同步已打开设置页的预览与保存状态
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'local') return;
    if (changes.voiceConfig) {
      refreshVoiceState(changes.voiceConfig.newValue);
    }
    if (changes.webFetchConfig) {
      webFetchState = { provider: Services ? Services.fetchOf({ webFetchConfig: changes.webFetchConfig.newValue }) : WEBFETCH_DEFAULT };
      if ($('fetchProvider')) {
        $('fetchProvider').value = webFetchState.provider === 'anysearch' ? 'anysearch' : 'deepseek';
        syncFetchProvider();
      }
    }
    if (changes[EXT_KEY]) {
      var ext = changes[EXT_KEY].newValue || {};
      $('showShortcuts').checked = !!ext.showShortcuts;
      $('edgeStoreInject').checked = ext.edgeStoreInject !== false;
      setPreviewState('cardShortcuts', !!ext.showShortcuts);
      setPreviewState('cardEdge', ext.edgeStoreInject !== false);
      $('quickSwitchEnabled').checked = ext.quickSwitchEnabled !== false;
      // 另一个窗口 / 弹窗改了搜索引擎、联想来源或快速切换时，本页下拉与禁用态同步更新
      var nextEng = pickFrom(EC.searchIds, ext.newtabEngine);
      var nextSug = pickFrom(EC.suggestIds, ext.newtabSuggest);
      if ($('newtabEngine') && $('newtabEngine').value !== nextEng) fillSelect('newtabEngine', EC.searchIds, ext.newtabEngine);
      if ($('newtabSuggest') && $('newtabSuggest').value !== nextSug) fillSelect('newtabSuggest', EC.suggestIds, ext.newtabSuggest);
      var qs = quickSwitchList(ext);
      QUICK_SELECTS.forEach(function (id, i) {
        var el = $(id);
        if (el && el.value !== qs[i]) { el.value = qs[i]; syncSelect(id); }
      });
      syncQuickSwitchEnabled();
    }
    if (changes[THEME_KEY]) {
      applyThemeChoice(changes[THEME_KEY].newValue && changes[THEME_KEY].newValue.theme);
    }
    if (!changes.prismConfig && !changes.prismDeepConfig) return;
    chrome.storage.local.get(['prismConfig', 'prismDeepConfig'], function (res) {
      refreshFeatureState(
        Object.assign({}, Prism_DEFAULTS, pick(res.prismConfig || {}, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled'])),
        loadDeep(res)
      );
    });
  });

  /* ---------- 供应商切换：选项即选即生效 ---------- */
  $('provider').addEventListener('change', function () {
    // 每家服务商的 Key 各占一格，切回来时原样带回
    var pid = $('provider').value;
    $('key').value = Keys.get(KEYS, 'model', pid);
    var preset = PRESETS[pid];
    if (!preset) { syncModelHint(pid); applyAIConfig(); return; }
    if (preset.endpoint) $('endpoint').value = preset.endpoint;
    // 换了供应商，上一家的列表不再适用；预设模型要进选项再选中，
    // 直接给 select.value 赋值在选项不存在时会被清空
    MODEL_IDS = [];
    syncModelHint(pid);
    if (LOCAL_MODEL_HINTS[pid]) {
      setModelOptions('');
      applyAIConfig();
      return;
    }
    setModelOptions(preset.model || '');
    applyAIConfig();
  });

  /* ---------- 收集 ---------- */
  function collectAI() {
    return {
      provider: $('provider').value,
      endpoint: $('endpoint').value.trim(),
      key: $('key').value.trim(),
      model: modelValue()
    };
  }

  function collectDecision() {
    return {
      provider: DECISION_PROVIDERS[$('decProvider').value] ? $('decProvider').value : 'typesafe',
      endpoint: $('decEndpoint').value.trim(),
      key: $('decKey').value.trim(),
      model: decModelValue()
    };
  }

  // 本地或内网部署的模型服务（LM Studio / Ollama 等）通常不设 Key。规则与后台 keyOptionalEndpoint 一致：
  // 环回地址、私网 IP、Tailscale 网段、mDNS 域名与容器 / 局域网短名都按本地处理；选「自定义」也适用。
  function localHost(host) {
    if (!host) return false;
    var h = String(host).toLowerCase().replace(/^\[|\]$/g, '');
    if (h === 'localhost' || /\.localhost$/.test(h)) return true;
    if (h === '::1' || h === '0.0.0.0') return true;
    if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
    if (/^169\.254\./.test(h) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h)) return true;
    if (/^f[cd][0-9a-f]{2}:/.test(h) || /^fe80:/.test(h)) return true;
    if (/\.local$/.test(h)) return true;
    if (h === 'host.docker.internal' || h === 'gateway.docker.internal') return true;
    return h.indexOf('.') < 0 && h.indexOf(':') < 0;
  }

  function keyOptional(ai) {
    if (ai.provider === 'lmstudio' || ai.provider === 'ollama') return true;
    try { return localHost(new URL(ai.endpoint).hostname); } catch (e) { return false; }
  }

  // 返回错误文案；空串表示配置可用。地址协议不限制：本地与自建服务普遍用 http://
  function aiProblem(ai) {
    if (!ai.endpoint || !ai.model) return '请填写 API 地址与模型名称。';
    if (!ai.key && !keyOptional(ai)) return '请填写 API Key。';
    return '';
  }

  // Decision 模型是可选的：未填 API Key（且非本地服务）时视为未配置，极速验证改用通用模型
  function decActive(dec) { return !!(dec.key || keyOptional(dec)); }
  function decisionProblem(dec) {
    if (!decActive(dec)) return '';
    if (!dec.endpoint || !dec.model) return '请填写 API 地址与模型名称。';
    return '';
  }

  /* 选项类修改即时生效：只写这一块配置，不碰其它板块。
     主机权限在 change / click 的同步栈里申请，保证用户手势不丢失。 */
  function applyAIConfig(cb) {
    var ai = collectAI();
    askOrigin(ai.endpoint, function (permErr) {
      chrome.storage.local.set({
        aiConfig: { provider: ai.provider, endpoint: ai.endpoint, model: ai.model }
      }, function () {
        var err = chrome.runtime.lastError && chrome.runtime.lastError.message;
        if (!err) {
          aiSaved = { provider: ai.provider, endpoint: ai.endpoint, model: ai.model };
          syncSaveButtons();
        }
        if (cb) cb(permErr, err);
      });
    });
  }

  function applyDecisionConfig(cb) {
    var dec = collectDecision();
    askOrigins(decActive(dec) ? [dec.endpoint] : [], function (permErr) {
      chrome.storage.local.set({
        aiDecisionConfig: { provider: dec.provider, endpoint: dec.endpoint, model: dec.model }
      }, function () {
        var err = chrome.runtime.lastError && chrome.runtime.lastError.message;
        if (!err) {
          decSaved = { provider: dec.provider, endpoint: dec.endpoint, model: dec.model };
          syncSaveButtons();
        }
        if (cb) cb(permErr, err);
      });
    });
  }

  function collectSI() {
    return {
      maxPoints: Math.max(2, Math.min(10, parseInt($('maxPoints').value, 10) || Prism_DEFAULTS.maxPoints))
    };
  }

  /* 深度概览自己的配置只有网页数量；抓取服务选择与凭据在 AI 页的 Web Fetch 服务卡片 */
  function collectDeep() {
    return {
      deepCount: Math.max(1, Math.min(5, parseInt($('deepCount').value, 10) || DEEP_DEFAULTS.deepCount))
    };
  }

  function collectFetch() {
    return {
      provider: $('fetchProvider').value === 'anysearch' ? 'anysearch' : 'deepseek',
      deepseekKey: String($('fetchKey').value || '').trim(),
      anysearchKey: String($('anysearchKey').value || '').trim()
    };
  }

  // Web Fetch 自己鉴权：用密钥表里 fetch 格，不借用模型那一格；AnySearch 允许匿名
  function fetchKeyProblem(f) {
    if (f.provider === 'anysearch') return '';
    if (!f.deepseekKey) return '请填写 DeepSeek API Key。';
    if (!/^sk-/.test(f.deepseekKey)) return 'Key 通常以 sk- 开头，请确认字符完整。';
    return '';
  }

  function originOf(url) {
    try {
      var u = new URL(String(url || '').trim());
      // WebSocket 不受 host 权限管辖（由 CSP 的 connect-src 放行），只有 http(s) 需要申请
      if (!/^https?:$/i.test(u.protocol)) return '';
      return u.origin + '/*';
    } catch (e) { return ''; }
  }

  /* 主机权限必须在点击事件的同步调用栈里申请：拖到 storage / 定时器回调里再申请，
     用户手势已经丢失，Chrome 会直接报 must be called during a user gesture，
     地址永远拿不到权限，之后的 fetch 只能得到 Failed to fetch。 */
  function requestOrigins(origins, cb) {
    var list = [];
    (origins || []).forEach(function (o) { if (o && list.indexOf(o) < 0) list.push(o); });
    if (!list.length || !chrome.permissions || !chrome.permissions.request) { cb(null); return; }
    try {
      chrome.permissions.request({ origins: list }, function (granted) {
        void chrome.runtime.lastError;
        cb(granted ? null : '未获得访问权限，请求可能失败。');
      });
    } catch (e) {
      cb('未获得访问权限，请求可能失败。');
    }
  }

  function askOrigins(urls, cb) {
    requestOrigins((urls || []).map(originOf).filter(function (o) { return !!o; }), cb);
  }

  function askOrigin(url, cb) { askOrigins([url], cb); }

  // 开关变动即时通知搜索页重渲染
  function notifyContent() {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      var t = tabs[0];
      if (!t || t.id == null) return;
      chrome.tabs.sendMessage(t.id, { type: 'prism:configChanged' }, function () {
        void chrome.runtime.lastError;
      });
    });
  }

  /* ---------- 设置页的功能开关：与工具栏面板共用同一份存储，点击即生效 ---------- */
  /* 以页面内的最新配置为基准同步写入：连续快速切换多个开关时不会互相覆盖 */
  function updatePrismConfig(field, value) {
    siState = Object.assign({}, Prism_DEFAULTS, pick(siState || {}, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled']));
    siState[field] = value;
    chrome.storage.local.set({ prismConfig: siState }, function () {
      if (chrome.runtime.lastError) return;
      notifyContent();
    });
  }

  function setOverviewEnabled(on) {
    setPreviewState('cardPrism', on);
    updatePrismConfig('enabled', on);
  }

  function setQuickVerifyEnabled(on) {
    setPreviewState('cardQuickVerify', on);
    updatePrismConfig('qvEnabled', on);
  }

  function setDedupeEnabled(on) {
    setPreviewState('cardDedupe', on);
    updatePrismConfig('dedupeEnabled', on);
  }

  function setDeepEnabled(on) {
    deepOn = on;
    syncDeepEnabled();
    deepState = Object.assign({}, DEEP_DEFAULTS, pick(deepState || {}, ['deepEnabled', 'deepCount']), { deepEnabled: on });
    chrome.storage.local.set({ prismDeepConfig: pick(deepState, ['deepEnabled', 'deepCount']) }, function () {
      if (chrome.runtime.lastError) return;
      notifyContent();
    });
  }

  function setVoiceEnabled(on) {
    setVoicePreview(on);
    voiceState = Object.assign({}, voiceState || {}, { enabled: on });
    chrome.storage.local.set({ voiceConfig: voiceState }, function () {
      void chrome.runtime.lastError;
    });
  }

  /* ---------- 保存按钮按「有改动才出现」控制 ---------- */
  function setSaveBtn(id, show) {
    var el = $(id);
    if (el) el.hidden = !show;
  }
  function aiDirty() {
    if (!aiSaved) return false;
    var ai = collectAI();
    return ai.provider !== aiSaved.provider || ai.endpoint !== aiSaved.endpoint || ai.model !== aiSaved.model
      || ai.key !== Keys.get(KEYS, 'model', ai.provider);
  }
  function decDirty() {
    if (!decSaved) return false;
    var dec = collectDecision();
    return dec.provider !== decSaved.provider || dec.endpoint !== decSaved.endpoint || dec.model !== decSaved.model
      || dec.key !== Keys.get(KEYS, 'decision', dec.provider);
  }
  function fetchDirty() {
    if (!webFetchState || !$('fetchProvider')) return false;
    var f = collectFetch();
    return f.provider !== webFetchState.provider
      || f.deepseekKey !== Keys.get(KEYS, 'fetch', 'deepseek')
      || f.anysearchKey !== Keys.get(KEYS, 'fetch', 'anysearch');
  }
  function voiceDirty() {
    if (!VT || !$('voiceProvider')) return false;
    var id = $('voiceProvider').value;
    if (id === CUSTOM_OPT) return false;
    return $('voiceKey').value.trim() !== Keys.get(KEYS, 'voice', id);
  }
  function siDirty() {
    return !!siSaved && collectSI().maxPoints !== siSaved.maxPoints;
  }
  function deepDirty() {
    return deepOn && !!deepSaved && collectDeep().deepCount !== deepSaved.deepCount;
  }
  function syncSaveButtons() {
    setSaveBtn('saveAI', aiDirty());
    setSaveBtn('saveDecision', decDirty());
    setSaveBtn('saveVoice', voiceDirty());
    setSaveBtn('saveWebFetch', fetchDirty());
    setSaveBtn('saveOverview', siDirty());
    var deepEl = $('saveDeep');
    if (deepEl) {
      deepEl.disabled = !deepOn;
      deepEl.hidden = !deepOn || !deepDirty();
    }
  }
  // 任一输入 / 选项变化后即时判断；保存与即时生效的回调里也会主动调用
  document.addEventListener('input', syncSaveButtons);
  document.addEventListener('change', syncSaveButtons);

  /* ---------- 保存：每个板块只管自己那部分 ---------- */
  $('saveAI').addEventListener('click', function () {
    var ai = collectAI();
    var problem = aiProblem(ai);
    if (problem) {
      setStatus('status', problem, 'err');
      return;
    }
    askOrigin(ai.endpoint, function (permErr) {
      // Key 只写当前供应商的 model 格，其它功能格不受影响
      KEYS = Keys.withKey(KEYS, 'model', ai.provider, ai.key);
      chrome.storage.local.set({
        aiConfig: { provider: ai.provider, endpoint: ai.endpoint, model: ai.model },
        providerKeys: KEYS
      }, function () {
        if (chrome.runtime.lastError) {
          setStatus('status', '保存失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        aiSaved = { provider: ai.provider, endpoint: ai.endpoint, model: ai.model };
        if (!aiDirty()) setStatus('status', permErr || '已保存', permErr ? 'err' : 'ok');
        syncSaveButtons();
      });
    });
  });

  $('saveDecision').addEventListener('click', function () {
    var dec = collectDecision();
    var problem = decisionProblem(dec);
    if (problem) {
      setStatus('decStatus', problem, 'err');
      return;
    }
    askOrigins(decActive(dec) ? [dec.endpoint] : [], function (permErr) {
      KEYS = Keys.withKey(KEYS, 'decision', dec.provider, dec.key);
      chrome.storage.local.set({
        aiDecisionConfig: { provider: dec.provider, endpoint: dec.endpoint, model: dec.model },
        providerKeys: KEYS
      }, function () {
        if (chrome.runtime.lastError) {
          setStatus('decStatus', '保存失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        decSaved = { provider: dec.provider, endpoint: dec.endpoint, model: dec.model };
        if (!decDirty()) setStatus('decStatus', permErr || '已保存', permErr ? 'err' : 'ok');
        syncSaveButtons();
      });
    });
  });

  $('saveOverview').addEventListener('click', function () {
    var fields = collectSI();
    siState = Object.assign({}, Prism_DEFAULTS,
      pick(siState || {}, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled']), fields);
    chrome.storage.local.set({ prismConfig: pick(siState, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled']) }, function () {
      if (chrome.runtime.lastError) {
        setStatus('overviewStatus', '保存失败：' + chrome.runtime.lastError.message, 'err');
        return;
      }
      siSaved = { maxPoints: fields.maxPoints };
      if (!siDirty()) setStatus('overviewStatus', '已保存', 'ok');
      syncSaveButtons();
      notifyContent();
    });
  });

  /* 深度概览保存：只写自己的开关与网页数量，不触碰 Web Fetch 服务的配置与凭据 */
  $('saveDeep').addEventListener('click', function () {
    var deepFields = collectDeep();
    deepState = Object.assign({}, DEEP_DEFAULTS, pick(deepState || {}, ['deepEnabled', 'deepCount']), deepFields, { deepEnabled: deepOn });
    var deep = pick(deepState, ['deepEnabled', 'deepCount']);
    chrome.storage.local.set({ prismDeepConfig: deep }, function () {
      if (chrome.runtime.lastError) {
        setStatus('deepStatus', '保存失败：' + chrome.runtime.lastError.message, 'err');
        return;
      }
      deepSaved = { deepCount: deepFields.deepCount };
      if (!deepDirty()) setStatus('deepStatus', '已保存', 'ok');
      syncSaveButtons();
      notifyContent();
    });
  });

  /* Web Fetch 服务保存：属于 AI 板块的全局服务配置，写 webFetchConfig 与 fetch 密钥格 */
  $('saveWebFetch').addEventListener('click', function () {
    var f = collectFetch();
    var problem = fetchKeyProblem(f);
    if (problem) { setStatus('fetchStatus', problem, 'err'); return; }
    var provider = f.provider;
    requestOrigins([FETCH_ORIGINS[provider]], function (permErr) {
      KEYS = Keys.withKey(KEYS, 'fetch', 'deepseek', f.deepseekKey);
      KEYS = Keys.withKey(KEYS, 'fetch', 'anysearch', f.anysearchKey);
      webFetchState = { provider: provider };
      chrome.storage.local.set({ webFetchConfig: webFetchState, providerKeys: KEYS }, function () {
        if (chrome.runtime.lastError) {
          setStatus('fetchStatus', '保存失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        if (!fetchDirty()) setStatus('fetchStatus', permErr ? '未获得访问权限，网页抓取可能无法使用。' : '已保存', permErr ? 'err' : 'ok');
        syncSaveButtons();
        notifyContent();
      });
    });
  });

  /* ---------- 模型下拉 ----------
   * 不用 datalist：Chrome 会按输入框现值过滤候选，长模型名会把列表滤到只剩一条，
   * 看着像"没拉全"；箭头也是浏览器原生的，和本页 select 的 chevron 不是一套。 */
  function modelValue() {
    var custom = $('modelCustom');
    return custom.hidden ? $('model').value : custom.value.trim();
  }

  function syncCustom() {
    var custom = $('modelCustom');
    var isCustom = $('model').value === '__custom__';
    custom.hidden = !isCustom;
    if (isCustom) { custom.value = ''; custom.focus(); }
  }

  function setModelOptions(current) {
    var sel = $('model');
    var keep = String(current || '').trim();
    var ids = MODEL_IDS.slice();
    // 保存过的模型不在列表里（例如中转站自定义名）也要能选到
    if (keep && ids.indexOf(keep) < 0) ids.unshift(keep);

    sel.innerHTML = '';
    ids.forEach(function (id) {
      var o = document.createElement('option');
      o.value = id;
      o.textContent = id;
      sel.appendChild(o);
    });
    var c = document.createElement('option');
    c.value = '__custom__';
    c.textContent = '自定义';
    sel.appendChild(c);

    if (keep && ids.indexOf(keep) >= 0) sel.value = keep;
    else if (ids.length) sel.value = ids[0];
    else sel.value = '__custom__';

    var custom = $('modelCustom');
    custom.hidden = sel.value !== '__custom__';
    custom.value = sel.value === '__custom__' ? keep : '';
    syncSelect(sel);
  }

  function decModelValue() {
    var custom = $('decModelCustom');
    return custom.hidden ? $('decModel').value : custom.value.trim();
  }

  function syncDecCustom() {
    var custom = $('decModelCustom');
    var isCustom = $('decModel').value === '__custom__';
    custom.hidden = !isCustom;
    if (isCustom) { custom.value = ''; custom.focus(); }
  }

  function setDecModelOptions(current) {
    var sel = $('decModel');
    var keep = String(current || '').trim();
    var ids = DEC_MODEL_IDS.slice();
    if (keep && ids.indexOf(keep) < 0) ids.unshift(keep);

    sel.innerHTML = '';
    ids.forEach(function (id) {
      var o = document.createElement('option');
      o.value = id;
      o.textContent = id;
      sel.appendChild(o);
    });
    var c = document.createElement('option');
    c.value = '__custom__';
    c.textContent = '自定义';
    sel.appendChild(c);

    if (keep && ids.indexOf(keep) >= 0) sel.value = keep;
    else if (ids.length) sel.value = ids[0];
    else sel.value = '__custom__';

    var custom = $('decModelCustom');
    custom.hidden = sel.value !== '__custom__';
    custom.value = sel.value === '__custom__' ? keep : '';
    syncSelect(sel);
  }

  function loadDecModels(auto) {
    var dec = collectDecision();
    var sent = { provider: dec.provider, endpoint: dec.endpoint, key: dec.key };
    var stale = function () {
      var cur = collectDecision();
      return cur.provider !== sent.provider || cur.endpoint !== sent.endpoint || cur.key !== sent.key;
    };
    var needKey = !dec.endpoint || (!dec.key && !keyOptional(dec));
    if (auto && needKey) return;
    if (!auto && !dec.endpoint) {
      setStatus('decStatus', '请先填写 API 地址。', 'err');
      return;
    }
    if (!auto && !dec.key && !keyOptional(dec)) {
      setStatus('decStatus', '请先填写 API Key。', 'err');
      return;
    }
    $('decLoadModels').disabled = true;
    if (!auto) setStatus('decStatus', '正在获取模型列表');
    var runDec = function () {
      chrome.runtime.sendMessage({
        type: 'ai:listModels',
        config: { provider: dec.provider, endpoint: dec.endpoint, key: dec.key }
      }, function (res) {
        $('decLoadModels').disabled = false;
        // 请求期间改了供应商 / 地址 / Key：旧结果作废，不覆盖当前选项与提示
        if (stale()) return;
        if (chrome.runtime.lastError) {
          if (!auto) setStatus('decStatus', '获取失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        if (!res || !res.ok) {
          if (!auto) setStatus('decStatus', '获取失败：' + ((res && res.error) || '未知错误'), 'err');
          return;
        }
        var ids = res.models || [];
        if (ids.length) DEC_MODEL_IDS = ids;
        setDecModelOptions(decModelValue());
        $('decModelHint').textContent = DEC_MODEL_IDS.length
          ? '已获取 ' + DEC_MODEL_IDS.length + ' 个可用模型。'
          : '接口未返回模型，可选择「自定义」手动填写。';
        if (!auto) setStatus('decStatus', DEC_MODEL_IDS.length ? '已获取 ' + DEC_MODEL_IDS.length + ' 个可用模型' : '接口未返回模型', DEC_MODEL_IDS.length ? 'ok' : 'err');
      });
    };
    if (auto) { runDec(); return; }
    askOrigin(dec.endpoint, function (permErr) {
      if (permErr) {
        $('decLoadModels').disabled = false;
        if (!stale()) setStatus('decStatus', permErr, 'err');
        return;
      }
      if (stale()) { $('decLoadModels').disabled = false; return; }
      runDec();
    });
  }

  function loadModels(auto) {
    var ai = collectAI();
    var sent = { provider: ai.provider, endpoint: ai.endpoint, key: ai.key };
    var stale = function () {
      var cur = collectAI();
      return cur.provider !== sent.provider || cur.endpoint !== sent.endpoint || cur.key !== sent.key;
    };
    var needKey = !ai.endpoint || (!ai.key && !keyOptional(ai));
    if (auto && needKey) return;
    if (!auto && !ai.endpoint) {
      setStatus('status', '请先填写 API 地址。', 'err');
      return;
    }
    if (!auto && !ai.key && !keyOptional(ai)) {
      setStatus('status', '请先填写 API 地址与 API Key。', 'err');
      return;
    }
    $('loadModels').disabled = true;
    if (!auto) setStatus('status', '正在获取模型列表');
    var runModels = function () {
      chrome.runtime.sendMessage({
        type: 'ai:listModels',
        config: { provider: ai.provider, endpoint: ai.endpoint, key: ai.key }
      }, function (res) {
        $('loadModels').disabled = false;
        // 请求期间改了供应商 / 地址 / Key：旧结果作废，不覆盖当前选项与提示
        if (stale()) return;
        if (chrome.runtime.lastError) {
          if (!auto) setStatus('status', '获取失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        if (!res || !res.ok) {
          // 自动读取失败不打扰，手动点才报错
          if (!auto) setStatus('status', '获取失败：' + ((res && res.error) || '未知错误'), 'err');
          return;
        }
        MODEL_IDS = res.models || [];
        setModelOptions(modelValue());
        $('modelHint').textContent = MODEL_IDS.length
          ? '已获取 ' + MODEL_IDS.length + ' 个可用模型。'
          : '接口未返回模型，可选择「自定义」手动填写。';
        if (!auto) setStatus('status', '已获取 ' + MODEL_IDS.length + ' 个可用模型', 'ok');
      });
    };
    if (auto) { runModels(); return; }
    askOrigin(ai.endpoint, function (permErr) {
      if (permErr) {
        $('loadModels').disabled = false;
        if (!stale()) setStatus('status', permErr, 'err');
        return;
      }
      if (stale()) { $('loadModels').disabled = false; return; }
      runModels();
    });
  }

  $('model').addEventListener('change', function () {
    syncCustom();
    // 选到具体模型即生效；自定义模型要等点保存
    if ($('model').value !== '__custom__') applyAIConfig();
  });
  $('fetchProvider').addEventListener('change', setFetchProvider);
  $('loadModels').addEventListener('click', function () { loadModels(false); });

  /* ---------- Decision 模型（TypeSafe / StartLux）交互 ---------- */
  $('decProvider').addEventListener('change', function () {
    var pid = $('decProvider').value;
    var preset = DECISION_PROVIDERS[pid] || DECISION_PROVIDERS.typesafe;
    $('decKey').value = Keys.get(KEYS, 'decision', pid);
    $('decEndpoint').value = preset.endpoint;
    DEC_MODEL_IDS = preset.models.slice();
    setDecModelOptions(preset.model);
    // 换了供应商，上一家获取到的模型数量说明不再适用，恢复常驻提示
    $('decModelHint').textContent = DEC_MODEL_HINT_DEFAULT;
    setStatus('decStatus', '');
    applyDecisionConfig();
  });
  $('decModel').addEventListener('change', function () {
    syncDecCustom();
    if ($('decModel').value !== '__custom__') applyDecisionConfig();
  });
  $('decLoadModels').addEventListener('click', function () { loadDecModels(false); });
  $('decTest').addEventListener('click', function () {
    var dec = collectDecision();
    if (!decActive(dec)) {
      setStatus('decStatus', '请先填写 Decision 模型的 API Key。', 'err');
      return;
    }
    var problem = decisionProblem(dec);
    if (problem) {
      setStatus('decStatus', problem, 'err');
      return;
    }
    // 测试期间改了供应商 / 地址 / Key / 模型：结果不再适用于当前表单，返回时按当前值丢弃
    var stale = function () {
      var cur = collectDecision();
      return cur.provider !== dec.provider || cur.endpoint !== dec.endpoint || cur.key !== dec.key || cur.model !== dec.model;
    };
    setStatus('decStatus', '正在测试…');
    $('decTest').disabled = true;
    askOrigin(dec.endpoint, function (permErr) {
      if (permErr) {
        $('decTest').disabled = false;
        if (!stale()) setStatus('decStatus', permErr, 'err');
        return;
      }
      if (stale()) { $('decTest').disabled = false; return; }
      chrome.runtime.sendMessage({ type: 'decision:test', config: dec }, function (res) {
        $('decTest').disabled = false;
        if (stale()) return;
        if (chrome.runtime.lastError) {
          setStatus('decStatus', '连接失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        if (!res || !res.ok) {
          setStatus('decStatus', '连接失败：' + ((res && res.error) || '未知错误'), 'err');
          return;
        }
        setStatus('decStatus', '已连接：' + (res.sample || '决策模型已响应'), 'ok');
      });
    });
  });

  /* ---------- 测试连接（针对全局 AI 配置） ---------- */
  $('test').addEventListener('click', function () {
    var ai = collectAI();
    var problem = aiProblem(ai);
    if (problem) {
      setStatus('status', problem, 'err');
      return;
    }
    // 测试期间改了供应商 / 地址 / Key / 模型：结果不再适用于当前表单，返回时按当前值丢弃
    var stale = function () {
      var cur = collectAI();
      return cur.provider !== ai.provider || cur.endpoint !== ai.endpoint || cur.key !== ai.key || cur.model !== ai.model;
    };
    setStatus('status', '正在测试…');
    $('test').disabled = true;
    askOrigin(ai.endpoint, function (permErr) {
      if (permErr) {
        $('test').disabled = false;
        if (!stale()) setStatus('status', permErr, 'err');
        return;
      }
      if (stale()) { $('test').disabled = false; return; }
      chrome.runtime.sendMessage({ type: 'prism:test', config: ai }, function (res) {
        $('test').disabled = false;
        if (stale()) return;
        if (chrome.runtime.lastError) {
          setStatus('status', '连接失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        if (!res || !res.ok) {
          setStatus('status', '连接失败：' + ((res && res.error) || '未知错误'), 'err');
          return;
        }
        setStatus('status', '已连接：' + (res.sample || '模型已响应'), 'ok');
      });
    });
  });

  /* ---------- 增强功能：Edge 商店（官方称加载项）直链 ---------- */
  (function () {
    var idEl = $('edgeId'), outEl = $('edgeOut'), outRow = $('edgeOutRow');
    if (!idEl || !outEl) return;

    // Edge 商店的 CRX 直链模板，prodversion 只影响商店给的产物版本，取当前内核版本即可
    var TPL = 'https://edge.microsoft.com/extensionwebstorebase/v1/crx'
      + '?response=redirect&prodversion={PV}&acceptformat=crx2,crx3'
      + '&x=id%3D{ID}%26installsource%3Dondemand%26uc';

    function prodVersion() {
      var m = navigator.userAgent.match(/(?:Chrome|Edg)\/([\d.]+)/);
      return m ? m[1] : '120.0.0.0';
    }
    function pickId(text) {
      var found = String(text || '').match(/[a-p]{32}/g) || [];
      return found.length ? found[0] : '';
    }
    var errEl = $('edgeErr');
    var boxEl = idEl.closest('.edge-input');
    function setEdgeInvalid(on) {
      if (on) idEl.setAttribute('aria-invalid', 'true');
      else idEl.removeAttribute('aria-invalid');
      if (boxEl) boxEl.classList.toggle('is-invalid', !!on);
      if (errEl) {
        errEl.hidden = !on;
        errEl.textContent = on ? '未识别到有效的加载项 ID。' : '';
      }
    }
    idEl.addEventListener('input', function () {
      outRow.hidden = true;
      setEdgeInvalid(false);
    });

    var switchEl = $('edgeSwitch');
    var noteEl = $('edgeNote');
    var curUrl = '';
    var showingCmd = false;

    function isWindows() { return /Windows/i.test(navigator.userAgent || ''); }
    function cmdLabel() { return isWindows() ? '切换为 PowerShell' : '切换为 curl'; }
    // 单引号在 PowerShell 中不插值；POSIX shell 用标准转义拼接，避免文件名里的 $/` 被执行
    function psQuote(v) { return "'" + String(v).replace(/'/g, "''") + "'"; }
    function shQuote(v) { return "'" + String(v).replace(/'/g, "'\"'\"'") + "'"; }
    function dlCommand(url, file) {
      return isWindows()
        ? 'Invoke-WebRequest -Uri ' + psQuote(url) + ' -OutFile ' + psQuote(file)
        : 'curl -L -o ' + shQuote(file) + ' ' + shQuote(url);
    }
    // 文件名要扩展名和版本，取不到就退化成 ID.crx
    function fileNameFor(id) {
      return fetch('https://microsoftedge.microsoft.com/addons/getproductdetailsbycrxid/' + id + '?hl=zh-CN', { credentials: 'omit' })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          var n = String(j.name || '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
          var v = String(j.version || '').replace(/[\\/:*?"<>|]/g, '').slice(0, 20);
          return n ? (v ? n + '-' + v : n) + '_' + id + '.crx' : id + '.crx';
        })
        .catch(function () { return id + '.crx'; });
    }

    function render() {
      if (!curUrl) return;
      outEl.value = showingCmd ? dlCommand(curUrl, curFile) : curUrl;
      switchEl.textContent = showingCmd ? '切换回直链' : cmdLabel();
      if (noteEl) {
        // 这里不会自动写剪贴板，文案不能写「已复制」
        noteEl.textContent = showingCmd
          ? '下载命令，复制后可在终端执行'
          : '复制直链，或切换为命令行下载。';
      }
    }

    var curFile = '';
    var buildSeq = 0;
    function build() {
      var id = pickId(idEl.value);
      if (!id) {
        outRow.hidden = true;
        setEdgeInvalid(true);
        return;
      }
      setEdgeInvalid(false);
      var seq = ++buildSeq;
      curUrl = TPL.replace('{PV}', prodVersion()).replace('{ID}', id);
      showingCmd = false;
      curFile = id + '.crx';
      render();
      outRow.hidden = false;
      fileNameFor(id).then(function (f) {
        // 连续生成时旧响应不得覆盖当前加载项的文件名
        if (seq !== buildSeq) return;
        curFile = f;
        if (showingCmd) render();
      });
    }

    switchEl.addEventListener('click', function () {
      if (!curUrl) return;
      showingCmd = !showingCmd;
      render();
      outEl.focus();
      outEl.select();
    });
    // 只认「生成」按钮：输入过程中不预生成，避免链接在没点之前就出现
    idEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); build(); }
    });
    $('edgeBuild').addEventListener('click', build);
    $('edgeCopy').addEventListener('click', function () {
      var text = outEl.value || '';
      if (!text) return;
      var btn = this;
      var done = function () {
        btn.classList.add('is-done');
        setTimeout(function () { btn.classList.remove('is-done'); }, 1200);
      };
      function legacy() {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) {}
        document.body.removeChild(ta);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, legacy);
      } else {
        legacy();
      }
    });
  })();

  /* ---------- 增强功能：搜索/联想服务 ---------- */
  var EC = window.OverseasEngines;
  if (!EC) throw new Error('engines.js 未加载');

  // 快速切换的三个常用搜索引擎：默认 Bing / Google / 百度，用户可在设置里更换或关闭
  var DEFAULT_QUICK_SWITCH = ['bing', 'google', 'baidu'];
  var QUICK_SELECTS = ['quickSwitch1', 'quickSwitch2', 'quickSwitch3'];

  function quickSwitchList(cfg) {
    var src = (cfg && Array.isArray(cfg.quickSwitch) && cfg.quickSwitch.length) ? cfg.quickSwitch : DEFAULT_QUICK_SWITCH;
    return QUICK_SELECTS.map(function (_, i) {
      var v = src[i];
      return EC.searchIds.indexOf(v) >= 0 ? v : DEFAULT_QUICK_SWITCH[i];
    });
  }

  function syncQuickSwitchEnabled() {
    var on = $('quickSwitchEnabled').checked;
    QUICK_SELECTS.forEach(function (id) {
      var el = $(id);
      if (el) el.disabled = !on;
      syncSelect(id);
    });
  }

  function engineLogo(id) {
    var e = EC.engines[id] || {};
    var src = e.logo || (id === 'bing' ? 'icons/bing.svg' : '');
    return src ? { src: src, dark: !!e.darkLogo } : null;
  }

  function fillSelect(id, ids, value) {
    var sel = $(id);
    sel.innerHTML = '';
    ids.forEach(function (k) {
      var o = document.createElement('option');
      o.value = k;
      o.textContent = (EC.engines[k] && EC.engines[k].label) || k;
      setOptionLogo(o, engineLogo(k));
      sel.appendChild(o);
    });
    sel.value = ids.indexOf(value) >= 0 ? value : ids[0];
    syncSelect(id);
  }

  function pickFrom(ids, v) { return ids.indexOf(v) >= 0 ? v : ids[0]; }

  function loadExt(res) {
    var cfg = res[EXT_KEY] || {};
    applyVoiceCustom(res.voiceCustom);
    loadVoice(KEYS);
    $('edgeStoreInject').checked = cfg.edgeStoreInject !== false;
    $('showShortcuts').checked = !!cfg.showShortcuts;   // 默认关
    setPreviewState('cardEdge', $('edgeStoreInject').checked);
    setPreviewState('cardShortcuts', $('showShortcuts').checked);
    fillSelect('newtabEngine', EC.searchIds, cfg.newtabEngine);
    fillSelect('newtabSuggest', EC.suggestIds, cfg.newtabSuggest);
    $('quickSwitchEnabled').checked = cfg.quickSwitchEnabled !== false;
    var qs = quickSwitchList(cfg);
    QUICK_SELECTS.forEach(function (id, i) { fillSelect(id, EC.searchIds, qs[i]); });
    syncQuickSwitchEnabled();
  }

  // 各控件只写自己的字段，避免覆盖另一个窗口刚保存的值或未来新增字段
  function updateExt(fields, done) {
    chrome.storage.local.get([EXT_KEY], function (res) {
      if (chrome.runtime.lastError) { if (done) done(chrome.runtime.lastError.message); return; }
      var payload = {};
      payload[EXT_KEY] = Object.assign({}, res[EXT_KEY] || {}, fields);
      chrome.storage.local.set(payload, function () {
        if (done) done(chrome.runtime.lastError && chrome.runtime.lastError.message);
      });
    });
  }

  /* ---------- 语音输入 ---------- */
  var VT = window.OverseasVoice;
  var CUSTOM_OPT = '__custom__';

  function voiceLabel(id) {
    if (!VT) return id || '';
    if (typeof VT.displayLabel === 'function') return VT.displayLabel(id);
    return (VT.providers[id] && VT.providers[id].label) || id || '';
  }
  function isImported(id) {
    return !!VT && id !== CUSTOM_OPT && VT.builtinIds.indexOf(id) < 0 && !!VT.providers[id];
  }
  /* 非本机 / 内网的明文 http:// / ws:// 端点：不拒绝（自建服务可能如此），但明确提示 Key 会明文传输 */
  function plaintextRemoteEndpoint(ep) {
    try {
      var u = new URL(String(ep || '').trim());
      if (u.protocol !== 'http:' && u.protocol !== 'ws:') return false;
      return !localHost(u.hostname);
    } catch (e) { return false; }
  }
  function applyVoiceCustom(list) {
    if (!VT) return;
    VT.resetCustom();
    if (Array.isArray(list) && list.length) VT.register(list);
  }

  var VOICE_LOGOS = {
    deepseek: { src: 'icons/providers/deepseek.svg' },
    openai: { src: 'icons/providers/openai.svg', mono: true }
  };

  /* 下拉 = 内置 + 已导入 + 「自定义」入口 */
  function rebuildVoiceOptions(keep) {
    if (!VT || !$('voiceProvider')) return;
    var sel = $('voiceProvider');
    sel.textContent = '';
    var ids = VT.ids();
    ids.forEach(function (id) {
      var opt = document.createElement('option');
      opt.value = id;
      opt.textContent = voiceLabel(id);
      setOptionLogo(opt, VOICE_LOGOS[id] || (isImported(id) ? { src: 'icons/providers/server.svg' } : null));
      sel.appendChild(opt);
    });
    var customOpt = document.createElement('option');
    customOpt.value = CUSTOM_OPT;
    customOpt.textContent = '自定义';
    setOptionLogo(customOpt, { src: 'icons/providers/custom.svg' });
    sel.appendChild(customOpt);
    var want = keep;
    if (want !== CUSTOM_OPT && ids.indexOf(want) < 0) want = ids[0];
    $('voiceProvider').value = want;
    syncSelect('voiceProvider');
    syncVoiceMode(want);
  }

  function syncVoiceMode(id) {
    var custom = id === CUSTOM_OPT;
    if ($('voiceCustomRow')) $('voiceCustomRow').hidden = !custom;
    // 导入只在「自定义」入口有意义；删除只对导入项开放，自定义入口保留禁用态
    if ($('voiceImport')) $('voiceImport').hidden = !custom;
    if ($('voiceDelete')) {
      $('voiceDelete').hidden = !custom && !isImported(id);
      $('voiceDelete').disabled = !isImported(id);
    }
    syncVoiceHint();
  }

  function loadVoice(table) {
    if (!VT || !$('voiceProvider')) return;
    rebuildVoiceOptions((asrState && asrState.provider) || ASR_DEFAULT);
    var chosen = $('voiceProvider').value;
    // 导入项已被删除等情况下回落到有效服务，并把 asrConfig 校正为当前实际选择
    if (chosen && chosen !== (asrState && asrState.provider)) {
      asrState = { provider: chosen };
      chrome.storage.local.set({ asrConfig: asrState }, function () { void chrome.runtime.lastError; });
    }
    $('voiceKey').value = Keys.get(table, 'voice', chosen);
    syncVoiceHint();
    // 自定义配置文本框不预填上次内容：每次打开都是空白 + 格式化占位示例
  }

  /* 只说当前状态与下一步；不写实现细节、不写部署方式 */
  function syncVoiceHint() {
    var el = $('voiceKeyHint');
    if (!el || !VT) return;
    var id = $('voiceProvider').value;
    var own = $('voiceKey').value.trim();
    if (id === CUSTOM_OPT) { el.textContent = '选择导入的服务后，在此填写它的 API Key。'; return; }
    var p = VT.providers[id];
    if (p && plaintextRemoteEndpoint(p.endpoint)) {
      el.textContent = '该服务使用明文地址，API Key 会以明文传输；仅在你信任该服务时使用。';
      return;
    }
    if (own) { el.textContent = '仅保存在本机。'; return; }
    el.textContent = '未填写，麦克风按钮不会显示。';
  }

  /* 供应商属于 AI 板块的 ASR 服务配置；语音输入功能只引用它，自己的 voiceConfig 只存开关 */
  function saveVoiceProvider(id) {
    asrState = { provider: id };
    chrome.storage.local.set({ asrConfig: asrState }, function () {
      void chrome.runtime.lastError;
    });
  }

  function saveVoice(showStatus) {
    if (!VT || !$('voiceProvider')) return;
    var v = $('voiceProvider').value;
    if (v === CUSTOM_OPT) {
      syncVoiceHint();
      if (showStatus) setStatus('voiceImportStatus', '请先导入或选择供应商。', 'err');
      return;   // 还没选定具体项，不落盘
    }
    var key = $('voiceKey').value.trim();
    var p = VT.providers[v];
    var write = function (permErr) {
      // 只动这一家的 voice 格，其它服务商、其它功能各自的 Key 不受影响
      KEYS = Keys.withKey(KEYS, 'voice', v, key);
      // 服务选择写 AI 板块的 asrConfig；语音输入的 voiceConfig 只存 enabled，不被换服务操作改动
      asrState = { provider: v };
      chrome.storage.local.set({ asrConfig: asrState, providerKeys: KEYS }, function () {
        if (chrome.runtime.lastError) {
          if (showStatus) setStatus('voiceImportStatus', '保存失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        syncVoiceHint();
        syncSaveButtons();
        if (showStatus && !voiceDirty()) setStatus('voiceImportStatus', permErr || '已保存', permErr ? 'err' : 'ok');
      });
    };
    if (p && p.endpoint) askOrigin(p.endpoint, function (permErr) { write(permErr); });
    else write('');
  }

  /* 测试连接：multipart 发一段静音 WAV 验证端点与凭据；流式服务等握手成功即算通过。
   * 只验证连通性，不落盘、不改配置。 */
  var voiceTesting = false;
  function testVoice() {
    if (!VT || !$('voiceProvider') || voiceTesting) return;
    var id = $('voiceProvider').value;
    if (id === CUSTOM_OPT) { setStatus('voiceImportStatus', '请先导入或选择供应商。', 'err'); return; }
    var p = VT.providers[id];
    if (!p) { setStatus('voiceImportStatus', '该服务不可用。', 'err'); return; }
    var key = $('voiceKey').value.trim();
    if (!key) { setStatus('voiceImportStatus', '请先填写 API Key。', 'err'); return; }

    voiceTesting = true;
    $('voiceTest').disabled = true;
    setStatus('voiceImportStatus', '正在测试…', '');
    var settled = false;
    function done(err) {
      if (settled) return;
      settled = true;
      voiceTesting = false;
      $('voiceTest').disabled = false;
      // 测试期间换了供应商或改了 Key：旧结果不再适用于当前表单，不写状态
      if ($('voiceProvider').value !== id || $('voiceKey').value.trim() !== key) return;
      if (err) { setStatus('voiceImportStatus', '连接失败：' + (err.message || '未知错误'), 'err'); return; }
      setStatus('voiceImportStatus', '已连接', 'ok');
    }
    var start = function () {
      if (VT.isStreaming(id)) {
        var timer = setTimeout(function () { done(new Error('连接超时')); }, 8000);
        var sock = VT.stream(id, { key: key }, {
          onOpen: function () { clearTimeout(timer); done(null); if (sock) sock.close(); },
          onText: function () {},
          onDone: function () { clearTimeout(timer); done(new Error('服务已断开')); },
          onError: function (e) { clearTimeout(timer); done(e); }
        });
        if (!sock) clearTimeout(timer);
        return;
      }

      // 0.3 秒静音：足以走完鉴权与请求格式校验，识别结果为空属正常
      var pcm = new Uint8Array(Math.round(16000 * 0.3) * 2);
      VT.transcribe(id, { key: key }, [pcm], 16000, function (err) { done(err); });
    };
    if (p.endpoint) {
      askOrigin(p.endpoint, function (permErr) {
        if (permErr) { done(new Error(permErr)); return; }
        start();
      });
    } else {
      start();
    }
  }

  function importVoice() {
    var el = $('voiceImportStatus');
    var arr;
    try { arr = JSON.parse($('voiceCustom').value.trim()); } catch (e) {
      el.textContent = 'JSON 格式有误'; el.className = 'status err'; return;
    }
    if (!Array.isArray(arr)) { el.textContent = '需要一个数组'; el.className = 'status err'; return; }
    var good = [], bad = 0, keyDropped = false;
    arr.forEach(function (it) {
      if (it && typeof it === 'object' && Object.prototype.hasOwnProperty.call(it, 'key')) keyDropped = true;
      var clean = VT.sanitize(it);
      if (clean) good.push(clean); else bad++;
    });
    if (!good.length) { el.textContent = '没有可导入的条目'; el.className = 'status err'; return; }
    chrome.storage.local.get(['voiceCustom', 'providerKeys'], function (r) {
      var prevList = Array.isArray(r.voiceCustom) ? r.voiceCustom : [];
      var prevById = {};
      prevList.forEach(function (x) { if (x && x.id) prevById[x.id] = x; });
      var table = Keys.normalize(r.providerKeys);
      var rebound = [];
      good.forEach(function (g) {
        var prev = prevById[g.id];
        // 同 id 重新导入且端点 / 传输 / 鉴权位置变化：旧 Key 不再适用于新去向，清掉并要求重填
        if (prev && VT.bindingOf(prev) !== VT.bindingOf(g) && Keys.get(table, 'voice', g.id)) {
          table = Keys.withKey(table, 'voice', g.id, '');
          rebound.push(g.id);
        }
      });
      KEYS = table;
      var merged = prevList.filter(function (x) {
        return !good.some(function (g) { return g.id === x.id; });
      }).concat(good);
      chrome.storage.local.set({ voiceCustom: merged, providerKeys: KEYS }, function () {
        if (chrome.runtime.lastError) {
          el.textContent = '保存失败：' + chrome.runtime.lastError.message; el.className = 'status err'; return;
        }
        var last = good[good.length - 1].id;
        applyVoiceCustom(merged);
        rebuildVoiceOptions(last);
        // 切到刚导入的服务后，Key 输入框同步为该服务自己的凭据；去向变化时已被清空，不沿用旧值
        $('voiceKey').value = Keys.get(KEYS, 'voice', last);
        syncVoiceHint();
        saveVoice();
        // 导入成功后清空文本框，下次打开只剩占位示例
        $('voiceCustom').value = '';
        var plainRemote = good.some(function (g) { return plaintextRemoteEndpoint(g.endpoint); });
        el.textContent = '已导入' + (bad ? '，跳过 ' + bad + ' 项' : '')
          + (keyDropped ? '；配置不保存 API Key，请在上方输入框填写' : '')
          + (rebound.length ? '；服务配置已变化，原 API Key 已清除，请重新填写' : '')
          + (plainRemote ? '；部分服务使用明文地址，API Key 会明文传输' : '');
        el.className = 'status ok';
      });
    });
  }

  /* 只删当前这一条，不动其它导入项 */
  function deleteVoiceImport() {
    var el = $('voiceImportStatus');
    var id = $('voiceProvider').value;
    if (!isImported(id)) { el.textContent = '当前项不是导入的配置'; el.className = 'status err'; return; }
    chrome.storage.local.get(['voiceCustom', 'asrConfig', 'voiceConfig', 'providerKeys'], function (r) {
      var list = (r.voiceCustom || []).filter(function (x) { return x.id !== id; });
      // 配置删除后，它那一格密钥一并清掉，避免留下再也用不到的值
      KEYS = Keys.withKey(KEYS, 'voice', id, '');
      var cur = (r.asrConfig && r.asrConfig.provider) || ASR_DEFAULT;
      var next = cur === id ? ASR_DEFAULT : cur;
      asrState = { provider: next };
      chrome.storage.local.set({ voiceCustom: list, providerKeys: KEYS, asrConfig: asrState }, function () {
        applyVoiceCustom(list);
        rebuildVoiceOptions(next);
        $('voiceKey').value = Keys.get(KEYS, 'voice', next);
        $('voiceCustom').value = '';
        syncVoiceHint();
        syncSaveButtons();
        el.textContent = '已删除';
        el.className = 'status';
      });
    });
  }

  if ($('voiceImport')) $('voiceImport').addEventListener('click', importVoice);
  if ($('voiceDelete')) $('voiceDelete').addEventListener('click', deleteVoiceImport);
  if ($('voiceTest')) $('voiceTest').addEventListener('click', testVoice);

  /* 复制给 AI 的 Markdown 说明：面向模型生成 / 修改自定义 ASR JSON，与弹窗里的人类阅读版独立维护 */
  var VOICE_AI_DOC = [
    '# 自定义 ASR 服务配置',
    '',
    '为一款浏览器扩展编写自定义语音识别（ASR）服务的 JSON 配置。只输出一个 JSON 数组，每个元素是一个服务对象；不要输出注释、Markdown 代码块或额外说明。',
    '',
    '## 顶层结构',
    '- 必须是数组 `[ ... ]`，至少包含一个对象。',
    '- 未知字段会被忽略；不合法的条目导入时会被跳过；相同 `id` 再次导入会覆盖旧配置，若端点或鉴权位置变化，已保存的 API Key 会被清除，需要重新填写。',
    '- 凭据用变量占位：需要在地址或参数里引用 API Key 时写 `{{key}}`，真实值由用户在界面的 API Key 输入框填写；不要写真实 Key，也不要生成 `key` 字段（会被丢弃）。',
    '- 变量：`{{key}}` 可用于 `endpoint` 与 `azure-ws` 的 `params` 值（出现在地址里会做 URL 编码）；`{{conn}}`（连接 ID，同自动追加的 `X-ConnectionId`）与 `{{rand}}`（随机 32 位十六进制）仅用于 `params` 值。',
    '',
    '## 通用字段',
    '必填：',
    '- `id`：字符串，2–32 位，以字母或数字开头，只能包含字母、数字、`_`、`-`；不可使用内置标识 `deepseek`、`openai`。',
    '- `kind`：`"multipart"`（录完整段音频后一次 POST）或 `"azure-ws"`（WebSocket 流式，Azure Speech 协议）。',
    '- `endpoint`：完整 API 地址。`kind` 为 `multipart` 时必须是 `http://` 或 `https://`；`kind` 为 `azure-ws` 时必须是 `ws://` 或 `wss://`。本机或内网地址可用明文协议；其它地址建议使用 `https://` / `wss://`，明文地址会以明文发送 API Key。',
    '选填：',
    '- `label`：下拉显示名，最长 40 字符，省略时使用 `id`。',
    '',
    '## kind = "multipart"（整段上传）',
    '附加字段：',
    '- `model`：随表单提交的模型名。',
    '- `maxBytes`：音频大小上限（字节），默认 8388608，最小 1024。',
    '请求：',
    '- `POST endpoint`',
    '- 请求头：`Authorization: Bearer <API Key>`（自动注入；即使 Key 写进了查询参数，这个头也仍会带）',
    '- 若服务要求把 Key 放在查询参数，把 `{{key}}` 写进 endpoint，例如 `"endpoint": "https://asr.example.com/v1/audio/transcriptions?api_key={{key}}"`。',
    '- 请求体：`multipart/form-data`，包含 `file`（16 kHz 单声道 WAV）与可选的 `model`。',
    '响应：',
    '- 必须返回 JSON 对象，且 `text` 为字符串（识别结果）；其它字段忽略。',
    '',
    '示例：',
    '[',
    '  {',
    '    "id": "my-asr",',
    '    "label": "我的语音识别",',
    '    "kind": "multipart",',
    '    "endpoint": "https://asr.example.com/v1/audio/transcriptions",',
    '    "model": "whisper-1",',
    '    "maxBytes": 8388608',
    '  }',
    ']',
    '',
    '## kind = "azure-ws"（流式识别）',
    '附加字段：',
    '- `language`：识别语言，默认 `zh-CN`。',
    '- `format`：结果详略，默认 `simple`。',
    '- `auth`：`{"mode":"query","param":"参数名"}`（`mode` 仅支持 `"query"`），把凭据作为查询参数加入连接地址；值取自界面的 API Key 输入框（也可不写 `auth`，直接在 `params` 里用 `{{key}}`）。',
    '- `params`：附加查询参数对象；`X-ConnectionId` 已自动追加，无需重复填写；值支持 `{{conn}}`（与自动追加的 `X-ConnectionId` 同一个值）、`{{rand}}`（随机 32 位十六进制）与 `{{key}}`（API Key）。',
    '协议：',
    '- 连接地址自动追加 `language`、`format` 与 `X-ConnectionId`；按 Azure Speech WebSocket 协议连接并发送 16 kHz 单声道 PCM 音频，从 `speech.phrase` 的 `DisplayText` 取识别结果；端点需兼容该协议。',
    '',
    '示例：',
    '[',
    '  {',
    '    "id": "my-azure",',
    '    "label": "我的流式语音",',
    '    "kind": "azure-ws",',
    '    "endpoint": "wss://speech.example.com/stt",',
    '    "auth": { "mode": "query", "param": "Ocp-Apim-Subscription-Key" },',
    '    "params": { "X-Request-Id": "{{rand}}", "X-Session": "{{conn}}" }',
    '  }',
    ']'
  ].join('\n');

  /* ---------- 自定义 ASR 配置说明弹窗 ---------- */
  var voiceDocsModal = $('voiceDocsModal');
  var voiceDocsReturn = null;
  // 弹窗打开时把背景内容设为 inert：Tab 与读屏焦点留在弹窗内，关闭后恢复。
  // 弹窗嵌在 .wrap 内，不能直接给 .wrap 设 inert；沿祖先链把弹窗之外的兄弟元素逐个设为 inert
  function setBackgroundInert(on) {
    var node = voiceDocsModal;
    if (!node) return;
    while (node && node !== document.body) {
      var parent = node.parentElement;
      if (!parent) break;
      var sib = parent.firstElementChild;
      while (sib) {
        if (sib !== node && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(sib.tagName)) {
          if (on) sib.setAttribute('inert', '');
          else sib.removeAttribute('inert');
        }
        sib = sib.nextElementSibling;
      }
      node = parent;
    }
  }
  function openVoiceDocs() {
    if (!voiceDocsModal) return;
    voiceDocsReturn = $('voiceDocs') || document.activeElement;
    voiceDocsModal.hidden = false;
    setBackgroundInert(true);
    var closeBtn = $('voiceDocsClose');
    if (closeBtn) closeBtn.focus();
  }
  function closeVoiceDocs() {
    if (!voiceDocsModal || voiceDocsModal.hidden) return;
    voiceDocsModal.hidden = true;
    setBackgroundInert(false);
    if (voiceDocsReturn && voiceDocsReturn.focus) voiceDocsReturn.focus();
    voiceDocsReturn = null;
  }
  var voiceCopyTimer = null;
  function copyDone(btn, ok) {
    if (!btn) return;
    if (!btn.__label) btn.__label = btn.textContent;
    btn.textContent = ok ? '已复制' : '复制失败';
    clearTimeout(voiceCopyTimer);
    voiceCopyTimer = setTimeout(function () { btn.textContent = btn.__label; }, 1600);
  }
  function fallbackCopy(text, btn) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (voiceDocsModal && !voiceDocsModal.hidden && btn) btn.focus();
    copyDone(btn, ok);
  }
  function copyVoiceAiDoc() {
    var btn = $('voiceDocsCopy');
    if (!btn) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(VOICE_AI_DOC).then(function () { copyDone(btn, true); }, function () { fallbackCopy(VOICE_AI_DOC, btn); });
    } else {
      fallbackCopy(VOICE_AI_DOC, btn);
    }
  }
  if ($('voiceDocs')) $('voiceDocs').addEventListener('click', openVoiceDocs);
  if ($('voiceDocsCopy')) $('voiceDocsCopy').addEventListener('click', copyVoiceAiDoc);
  if ($('voiceDocsClose')) $('voiceDocsClose').addEventListener('click', closeVoiceDocs);
  if (voiceDocsModal) {
    voiceDocsModal.addEventListener('click', function (e) {
      if (e.target === voiceDocsModal) closeVoiceDocs();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && voiceDocsModal && !voiceDocsModal.hidden) {
      e.preventDefault();
      closeVoiceDocs();
    }
  });

  if ($('voiceProvider')) {
    $('voiceProvider').addEventListener('change', function () {
      var id = $('voiceProvider').value;
      // 切走 / 切回自定义入口都清掉上次遗留的 JSON 草稿，避免误把旧内容再导入一次
      if ($('voiceCustom')) $('voiceCustom').value = '';
      // 先把 Key 输入框切到该服务自己的凭据，再刷新提示与禁用态，避免提示读到上一家的输入
      $('voiceKey').value = id === CUSTOM_OPT ? '' : Keys.get(KEYS, 'voice', id);
      syncVoiceMode(id);
      // 供应商属于选项：切换即生效；Key 输入由本板块的保存按钮落盘
      if (id !== CUSTOM_OPT) saveVoiceProvider(id);
    });
    $('voiceKey').addEventListener('input', syncVoiceHint);
  }
  if ($('voiceCustom')) {
    $('voiceCustom').addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
      var ta = this;
      var start = ta.selectionStart, end = ta.selectionEnd;
      if (!e.shiftKey) {
        e.preventDefault();
        ta.value = ta.value.slice(0, start) + '  ' + ta.value.slice(end);
        ta.selectionStart = ta.selectionEnd = start + 2;
        return;
      }
      var lineStart = ta.value.lastIndexOf('\n', start - 1) + 1;
      var lead = ta.value.slice(lineStart, start);
      var m = lead.match(/ {1,2}$/);
      if (m) {
        e.preventDefault();
        var cut = m[0].length;
        ta.value = ta.value.slice(0, start - cut) + ta.value.slice(end);
        ta.selectionStart = ta.selectionEnd = start - cut;
      }
    });
  }
  if ($('saveVoice')) $('saveVoice').addEventListener('click', function () { saveVoice(true); });

  function saveNettab() {
    updateExt({
      newtabEngine: pickFrom(EC.searchIds, $('newtabEngine').value),
      newtabSuggest: pickFrom(EC.suggestIds, $('newtabSuggest').value)
    });
  }

  // 三个常用引擎只写搜索服务（EC.searchIds），不涉及联想来源
  function saveQuickSwitch() {
    updateExt({
      quickSwitch: QUICK_SELECTS.map(function (id) { return pickFrom(EC.searchIds, $(id).value); })
    });
  }

  $('edgeStoreInject').addEventListener('change', function () {
    setPreviewState('cardEdge', $('edgeStoreInject').checked);
    updateExt({ edgeStoreInject: $('edgeStoreInject').checked });
  });
  $('showShortcuts').addEventListener('change', function () {
    setPreviewState('cardShortcuts', $('showShortcuts').checked);
    updateExt({ showShortcuts: $('showShortcuts').checked });
  });
  if ($('overviewEnabled')) $('overviewEnabled').addEventListener('change', function () { setOverviewEnabled(this.checked); });
  if ($('deepEnabled')) $('deepEnabled').addEventListener('change', function () { setDeepEnabled(this.checked); });
  if ($('qvEnabled')) $('qvEnabled').addEventListener('change', function () { setQuickVerifyEnabled(this.checked); });
  if ($('dedupeEnabled')) $('dedupeEnabled').addEventListener('change', function () { setDedupeEnabled(this.checked); });
  if ($('voiceEnabled')) $('voiceEnabled').addEventListener('change', function () { setVoiceEnabled(this.checked); });
  $('newtabEngine').addEventListener('change', saveNettab);
  $('newtabSuggest').addEventListener('change', saveNettab);
  $('quickSwitchEnabled').addEventListener('change', function () {
    syncQuickSwitchEnabled();
    updateExt({ quickSwitchEnabled: this.checked });
  });
  QUICK_SELECTS.forEach(function (id) {
    $(id).addEventListener('change', saveQuickSwitch);
  });
  renderThemeOptions();
  (function () {
    var inputs = document.querySelectorAll('input[name="uiTheme"]');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener('change', function () {
        if (!this.checked) return;
        var id = this.value;
        // 先应用再落盘：点击即看到效果，存储只留最终选择
        if (window.OverseasTheme) window.OverseasTheme.apply(id);
        chrome.storage.local.set({ appearanceConfig: { theme: id } }, function () {
          if (chrome.runtime.lastError) {
            setUaStatus('保存失败，请重试。', true);
            return;
          }
          applyThemeChoice(id);
        });
      });
    }
  })();
  /* ---------- 关于 · Browser Info 与分享 ---------- */
  var uaStatusTimer = 0;
  function setUaStatus(text, isError) {
    var el = $('uaStatus');
    if (!el) return;
    clearTimeout(uaStatusTimer);
    el.textContent = text || '';
    el.className = 'bi-toast' + (text ? ' on' : '') + (isError ? ' err' : '');
    if (text) {
      uaStatusTimer = setTimeout(function () {
        el.className = 'bi-toast' + (isError ? ' err' : '');
        el.textContent = '';
      }, 3200);
    }
  }

  function setBiText(id, text, title) {
    var el = $(id);
    if (!el) return;
    el.textContent = (text == null || text === '') ? '—' : String(text);
    if (title != null) el.setAttribute('title', String(title));
  }

  function setBiLogo(id, logo) {
    var el = $(id);
    if (el) el.setAttribute('href', '#bi-logo-' + (logo || 'globe'));
  }

  function createNode(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }

  function advMark() {
    var mark = createNode('span', 'adv-mark');
    mark.setAttribute('aria-hidden', 'true');
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 12 12');
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M2.4 6.3 5 8.8l4.6-5.6');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    mark.appendChild(svg);
    return mark;
  }

  /* 隐私状态标记：与 advMark 同一套圆点；ok = 白勾（SVG），warn = 白竖线、neutral = 灰横线（CSS ::after 几何条） */
  function pvMark(tone) {
    var mark = createNode('span', 'pv-mark');
    mark.setAttribute('aria-hidden', 'true');
    if (tone !== 'ok') return mark;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 12 12');
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M2.4 6.3 5 8.8l4.6-5.6');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    mark.appendChild(svg);
    return mark;
  }

  function applyBrowserInfo(info) {
    setBiText('biEngineVal', info.engine.main);
    setBiText('biEngineSub', info.engine.sub, info.engine.sub);
    setBiLogo('biEngineLogo', info.engine.logo);
    setBiText('biOSVal', info.os.main);
    setBiText('biOSSub', info.os.sub, info.os.sub);
    setBiLogo('biOSLogo', info.os.logo);

    function fillRow(rowId, valId, data) {
      var row = $(rowId), val = $(valId);
      if (!row || !val) return;
      if (!data || !data.text) { row.hidden = true; return; }
      row.hidden = false;
      val.textContent = data.text;
      if (data.title) val.setAttribute('title', data.title);
      else val.removeAttribute('title');
    }
    fillRow('biRowLang', 'biLang', info.rows.language);
    fillRow('biRowAccel', 'biAccel', info.rows.accel);
    fillRow('biRowZone', 'biZone', info.rows.zone);
    fillRow('biRowNet', 'biNet', info.rows.net);
    fillRow('biRowProxy', 'biProxy', info.rows.proxy);
    fillRow('biRowAccount', 'biAccount', info.rows.account);

    var advGrid = $('biAdvGrid');
    var advKids = $('biAdvChildren');
    if (advGrid) {
      advGrid.textContent = '';
      if (advKids) { advKids.textContent = ''; advKids.hidden = true; }
      var allFeats = info.features || [];
      function advItem(f) {
        var item = createNode('div', 'adv-item');
        item.setAttribute('data-on', f.on ? 'true' : 'false');
        item.setAttribute('data-kind', f.kind || 'w3c');
        item.appendChild(advMark());
        var text = createNode('div', 'adv-text');
        text.appendChild(createNode('div', 'adv-title', f.title));
        text.appendChild(createNode('p', 'adv-desc', f.desc));
        item.appendChild(text);
        return item;
      }
      allFeats.filter(function (f) { return !f.group; }).forEach(function (f) {
        advGrid.appendChild(advItem(f));
      });
      (info.featureFolders || []).forEach(function (folder) {
        var kids = allFeats.filter(function (f) { return f.group === folder.id; });
        if (!kids.length) return;
        var onCount = kids.filter(function (k) { return k.on; }).length;
        var tile = createNode('div', 'adv-item adv-folder');
        tile.setAttribute('role', 'button');
        tile.setAttribute('tabindex', '0');
        tile.setAttribute('aria-expanded', 'false');
        tile.setAttribute('aria-controls', 'biAdvChildren');
        tile.setAttribute('data-kind', folder.kind || 'google');
        tile.setAttribute('data-on', onCount > 0 ? 'true' : 'false');
        tile.appendChild(advMark());
        var text = createNode('div', 'adv-text');
        text.appendChild(createNode('div', 'adv-title', folder.title));
        text.appendChild(createNode('p', 'adv-desc', folder.desc));
        tile.appendChild(text);
        var meta = createNode('span', 'adv-folder-meta');
        meta.appendChild(createNode('span', 'adv-folder-count', onCount + ' / ' + kids.length));
        var chev = createNode('span', 'adv-chevron');
        chev.setAttribute('aria-hidden', 'true');
        meta.appendChild(chev);
        tile.appendChild(meta);
        advGrid.appendChild(tile);
        if (advKids) {
          kids.forEach(function (k) { advKids.appendChild(advItem(k)); });
          var toggle = function () {
            var open = tile.getAttribute('aria-expanded') === 'true';
            tile.setAttribute('aria-expanded', open ? 'false' : 'true');
            advKids.hidden = open;
          };
          tile.addEventListener('click', toggle);
          tile.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
          });
        }
      });
      var advMeta = $('biAdvMeta');
      if (advMeta) advMeta.textContent = info.featureCount + ' / ' + allFeats.length + ' 项可用';
    }

    var pvWrap = $('biPrivacyGrid');
    if (pvWrap) {
      pvWrap.textContent = '';
      var list = info.privacy || [];
      function pvItem(p) {
        var tone = p.tone || 'neutral';
        var item = createNode('div', 'pv-item');
        item.setAttribute('data-tone', tone);
        item.appendChild(pvMark(tone));
        var body = createNode('div', 'pv-text');
        var head = createNode('div', 'pv-head');
        head.appendChild(createNode('span', 'pv-name', p.title));
        head.appendChild(createNode('span', 'pv-state', p.value));
        body.appendChild(head);
        body.appendChild(createNode('p', 'pv-desc', p.desc));
        item.appendChild(body);
        return item;
      }
      var placed = {};
      (info.privacyGroups || []).forEach(function (g) {
        var items = list.filter(function (p) { return p.group === g.id; });
        if (!items.length) return;
        var group = createNode('div', 'pv-group');
        group.appendChild(createNode('div', 'pv-group-title', g.title));
        var grid = createNode('div', 'pv-grid');
        items.forEach(function (p) { grid.appendChild(pvItem(p)); placed[p.id] = true; });
        group.appendChild(grid);
        pvWrap.appendChild(group);
      });
      var rest = list.filter(function (p) { return !placed[p.id]; });
      if (rest.length) {
        var restGrid = createNode('div', 'pv-grid');
        rest.forEach(function (p) { restGrid.appendChild(pvItem(p)); });
        pvWrap.appendChild(restGrid);
      }
      var meta = $('biPrivMeta');
      if (meta) {
        var sum = info.privacySummary || { warn: 0, total: 0 };
        if (!sum.total) {
          meta.textContent = '—';
          meta.removeAttribute('data-tone');
        } else {
          meta.textContent = sum.warn > 0 ? sum.warn + ' 项需留意' : '未见宽松项';
          meta.setAttribute('data-tone', sum.warn > 0 ? 'warn' : 'ok');
        }
      }
    }

    setBiText('uaRaw', info.ua);
  }

  var biSeq = 0;
  function renderBrowserInfo() {
    if (!window.BrowserInfo) return;
    var seq = ++biSeq;
    window.BrowserInfo.inspect().then(function (info) {
      if (seq === biSeq) applyBrowserInfo(info);
    }, function () {});
  }

  function bindUAActions() {
    var copyBtn = $('uaCopy');
    var shareBtn = $('uaShare');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = (navigator.userAgent || '');
        function done() {
          copyBtn.textContent = '已复制';
          setUaStatus('已复制 User-Agent');
          setTimeout(function () { copyBtn.textContent = '复制 UA'; }, 1600);
        }
        function legacy() {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); } catch (e) {}
          if (ta.parentNode) ta.parentNode.removeChild(ta);
          done();
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, legacy);
        } else {
          legacy();
        }
      });
    }
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        if (!window.UAReport) return;
        var label = shareBtn.textContent;
        shareBtn.disabled = true;
        shareBtn.textContent = '生成中…';
        setUaStatus('');
        window.UAReport.shareReport().then(function (res) {
          shareBtn.disabled = false;
          shareBtn.textContent = label;
          if (res.method === 'share') setUaStatus('已打开分享');
          else if (res.method === 'download') setUaStatus('已保存 ' + res.filename);
          else setUaStatus('已取消分享');
        }, function () {
          shareBtn.disabled = false;
          shareBtn.textContent = label;
          setUaStatus('无法生成分享图片', true);
        });
      });
    }
  }

  bindUAActions();

  load();

  // 版本号：便于确认浏览器里加载的到底是哪一版（改完必须刷新扩展才生效）
  try {
    var ver = chrome.runtime.getManifest().version;
    var el = $('extVersion');
    if (el) el.textContent = 'v' + ver;
  } catch (e) {}
})();
