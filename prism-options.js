/* Overseas — 设置页逻辑
 * 信息架构：顶级项「AI」与「Prism」平级。
 *   providerKeys    —— 密钥表，按「服务商 × 功能」分格；各功能只写自己那一格
 *   aiConfig        —— 全局模型接口（供应商/地址/模型），所有 AI 功能共用
 *   prismConfig     —— Prism 自己的开关与生成参数
 *   prismDeepConfig —— Prism 的联网抓取服务（独立第三方依赖）
 *   appearanceConfig —— 外观风格偏好（auto / fluent / chrome / acorn），由 theme.js 解析并应用到页面
 * 密钥不跟功能配置混存：aiConfig / prismDeepConfig / voiceConfig 里不再有 key 字段。 */
(function () {
  'use strict';

  var AI_DEFAULTS = {
    provider: 'deepseek',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    key: '',
    model: 'deepseek-flash'
  };
  var Prism_DEFAULTS = { enabled: false, maxPoints: 6 };
  var DEEP_DEFAULTS = {
    deepEnabled: false,
    fetchProvider: 'deepseek',
    deepCount: 3
  };

  /* 供应商预设：选 DeepSeek 填 Key 即用；框架统一，切换只是换地址。
   * 只影响 AI 页的地址与模型，不碰 Prism 的 Fetch 端点（那是 Prism 自己的依赖）。 */
  var PRESETS = {
    deepseek: { endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-flash' },
    openai: { endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
    lmstudio: { endpoint: 'http://localhost:1234/v1', model: '' },
    custom: null
  };

  var $ = function (id) { return document.getElementById(id); };
  // 原生 select 被 ui-select.js 增强为自定义下拉；选项或值改动后同步显示（组件缺失时静默跳过）
  function syncSelect(target) {
    if (!window.UISelect) return;
    if (target) window.UISelect.sync(typeof target === 'string' ? $(target) : target);
    else window.UISelect.syncAll();
  }
  var MODEL_IDS = []; // 最近一次从接口读到的模型 id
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

  /* ---------- 侧栏导航：一次只显示一个分区 ---------- */
  var links = Array.prototype.slice.call(document.querySelectorAll('#nav a'));
  var pages = Array.prototype.slice.call(document.querySelectorAll('section.page'));
  var PAGES = pages.map(function (p) { return p.getAttribute('data-page'); });
  // 兼容旧链接（#model / #deep / #general）
  // 旧链接 #general / #deep / #si 仍然指向 Prism
  var HASH_ALIAS = { model: 'ai', general: 'prism', deep: 'prism', si: 'prism',
                     ai: 'ai', prism: 'prism', extsearch: 'extsearch', quark: 'extsearch',
                     newtab: 'newtab', appearance: 'appearance', theme: 'appearance',
                     about: 'about' };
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

  function applyThemeChoice(theme, announce) {
    var T = window.OverseasTheme;
    var pref = T ? T.normalize(theme) : (theme || 'auto');
    var inputs = document.querySelectorAll('input[name="uiTheme"]');
    for (var i = 0; i < inputs.length; i++) inputs[i].checked = inputs[i].value === pref;
    var notice = $('themeNotice');
    if (!notice) return;
    if (announce) {
      // 声明只在用户选中风格后出现，显示在卡片网格下方；文案里的设计体系取当前选中风格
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
    } else {
      notice.hidden = true;
      notice.textContent = '';
    }
  }

  function show(page) {
    if (PAGES.indexOf(page) < 0) page = 'ai';
    // 分区可能因功能未开启而不存在，落回 AI
    if (page === 'prism' && $('navPrism').hidden) page = 'ai';
    links.forEach(function (x) {
      var selected = x.getAttribute('data-page') === page;
      x.classList.toggle('on', selected);
      x.setAttribute('aria-current', selected ? 'page' : 'false');
    });
    pages.forEach(function (p) { p.classList.toggle('on', p.getAttribute('data-page') === page); });
    setStatus('status', '');
    setStatus('statusSave', '');
    setStatus('statusSi', '');
  }

  function pageFromHash() {
    var h = (location.hash || '').replace(/^#/, '');
    return HASH_ALIAS[h] || 'ai';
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
    });
  });
  window.addEventListener('hashchange', function () { show(pageFromHash()); });

  /* ---------- 读取三层配置 ---------- */
  function loadDeep(res) {
    var legacy = Object.assign({}, res.siConfig || {}, res.prismConfig || {});
    return Object.assign({}, DEEP_DEFAULTS, pick(legacy, [
      'deepEnabled', 'fetchProvider', 'deepCount'
    ]), res.siDeepConfig || {}, res.prismDeepConfig || {});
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
    setStatus('fetchStatus', '');
  }

  /* 测试连接：用一次真实抓取验证端点与凭据（按成功调用计费） */
  if ($('fetchTest')) {
    $('fetchTest').addEventListener('click', function () {
      var btn = this;
      var provider = $('fetchProvider').value === 'anysearch' ? 'anysearch' : 'deepseek';
      var key = provider === 'anysearch' ? $('anysearchKey').value.trim() : $('fetchKey').value.trim();
      if (provider === 'deepseek' && !key) { setStatus('fetchStatus', '请先填写 API Key。', 'err'); return; }
      btn.disabled = true;
      setStatus('fetchStatus', '正在测试…', '');
      chrome.runtime.sendMessage({ type: 'prism:testFetch', provider: provider, key: key }, function (res) {
        btn.disabled = false;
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
  }

  /* 开关只在工具栏面板里，设置页只呈现「已开启的功能」的配置。
   * 关掉的功能整个分区不出现——不在两个地方各放一个开关。 */
  function refreshAvailability(si, deep) {
    var siOn = !!si.enabled;
    var deepOn = !!deep.deepEnabled;
    setPreviewState('cardPrism', siOn);
    $('navPrism').hidden = !siOn;
    $('pagePrism').hidden = !siOn;
    // 来源筛选规则已并入 DeepGlean 卡，只需控制这张卡
    $('cardDeep').hidden = !deepOn;
    if (!siOn && $('pagePrism').classList.contains('on')) {
      if (history.replaceState) history.replaceState(null, '', '#ai');
      show('ai');
    }
  }

  function load() {
    chrome.storage.local.get(['aiConfig', 'prismConfig', 'prismDeepConfig', 'siConfig', 'siDeepConfig',
      'voiceConfig', 'providerKeys', 'appearanceConfig', EXT_KEY], function (res) {
      // 旧版把模型字段混在 prismConfig 里：aiConfig 缺失时从这里继承一次
      var legacy = Object.assign({}, res.siConfig || {}, res.prismConfig || {});
      var ai = Object.assign({}, AI_DEFAULTS, pick(legacy, ['provider', 'endpoint', 'model']), res.aiConfig || {});
      var si = Object.assign({}, Prism_DEFAULTS, pick(legacy, ['enabled', 'maxPoints']));
      var d = loadDeep(res);
      var migrated = Keys.migrate(res);
      KEYS = migrated.table;
      ai.key = Keys.get(KEYS, 'model', ai.provider);
      if (migrated.seeded) {
        // 迁移一次性完成：密钥进表，旧字段从原配置里清掉，避免同一把 Key 存在两处
        var patch = { providerKeys: KEYS };
        if (res.aiConfig && res.aiConfig.key !== undefined) patch.aiConfig = pick(ai, ['provider', 'endpoint', 'model']);
        if (res.prismDeepConfig && (res.prismDeepConfig.fetchKey !== undefined
          || res.prismDeepConfig.anysearchKey !== undefined)) {
          patch.prismDeepConfig = pick(res.prismDeepConfig, ['deepEnabled', 'fetchProvider', 'deepCount']);
        }
        chrome.storage.local.set(patch);
      }

      $('provider').value = ['deepseek', 'openai', 'lmstudio', 'custom'].indexOf(ai.provider) >= 0 ? ai.provider : 'custom';
      $('endpoint').value = ai.endpoint || AI_DEFAULTS.endpoint;
      $('key').value = Keys.get(KEYS, 'model', $('provider').value);
      setModelOptions(ai.model || AI_DEFAULTS.model);

      $('maxPoints').value = si.maxPoints || Prism_DEFAULTS.maxPoints;

      $('fetchProvider').value = d.fetchProvider === 'anysearch' ? 'anysearch' : 'deepseek';
      $('fetchKey').value = Keys.get(KEYS, 'fetch', 'deepseek');
      $('anysearchKey').value = Keys.get(KEYS, 'fetch', 'anysearch');
      $('deepCount').value = d.deepCount || DEEP_DEFAULTS.deepCount;
      syncFetchProvider();

      loadExt(res);
      applyThemeChoice(res.appearanceConfig && res.appearanceConfig.theme, false);
      refreshAvailability(si, d);
      // 语音关闭时整个分区不出现（开关在工具栏面板）
      $('cardVoice').hidden = !!(res.voiceConfig && res.voiceConfig.enabled === false);
      setVoicePreview($('cardVoice').hidden === false);
      show(pageFromHash());
      syncSelect();
      // 已配置过就顺手拉一次模型列表，省得每次手点
      if (ai.endpoint && (ai.key || keyOptional(ai))) setTimeout(function () { loadModels(true); }, 200);
    });
  }

  // 面板里开关一变，已打开的设置页立刻跟着显隐
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'local') return;
    if (changes.voiceConfig) {
      var vc = changes.voiceConfig.newValue;
      $('cardVoice').hidden = !!(vc && vc.enabled === false);
      setVoicePreview($('cardVoice').hidden === false);
    }
    if (changes[EXT_KEY]) {
      var ext = changes[EXT_KEY].newValue || {};
      $('showShortcuts').checked = !!ext.showShortcuts;
      $('edgeStoreInject').checked = ext.edgeStoreInject !== false;
      setPreviewState('cardShortcuts', !!ext.showShortcuts);
      setPreviewState('cardEdge', ext.edgeStoreInject !== false);
    }
    if (changes[THEME_KEY]) {
      applyThemeChoice(changes[THEME_KEY].newValue && changes[THEME_KEY].newValue.theme, false);
    }
    if (!changes.prismConfig && !changes.prismDeepConfig) return;
    chrome.storage.local.get(['prismConfig', 'prismDeepConfig', 'siConfig', 'siDeepConfig'], function (res) {
      refreshAvailability(
        Object.assign({}, Prism_DEFAULTS, res.siConfig || {}, res.prismConfig || {}),
        loadDeep(res)
      );
    });
  });

  /* ---------- 供应商切换 ---------- */
  $('provider').addEventListener('change', function () {
    // 每家服务商的 Key 各占一格，切回来时原样带回
    var pid = $('provider').value;
    $('key').value = Keys.get(KEYS, 'model', pid);
    var preset = PRESETS[pid];
    if (!preset) return;
    if (preset.endpoint) $('endpoint').value = preset.endpoint;
    // 换了供应商，上一家的列表不再适用；预设模型要进选项再选中，
    // 直接给 select.value 赋值在选项不存在时会被清空
    MODEL_IDS = [];
    if (pid === 'lmstudio') {
      setModelOptions('');
      setStatus('status', '请填写 LM Studio 的 Model ID。', '');
      return;
    }
    setModelOptions(preset.model || '');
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
    if (ai.provider === 'lmstudio') return true;
    try { return localHost(new URL(ai.endpoint).hostname); } catch (e) { return false; }
  }

  // 返回错误文案；空串表示配置可用。地址协议不限制：本地与自建服务普遍用 http://
  function aiProblem(ai) {
    if (!ai.endpoint || !ai.model) return '请填写 API 地址与模型名称。';
    if (!ai.key && !keyOptional(ai)) return '请填写 API Key。';
    return '';
  }

  function collectSI() {
    return {
      maxPoints: Math.max(2, Math.min(10, parseInt($('maxPoints').value, 10) || Prism_DEFAULTS.maxPoints))
    };
  }

  function collectDeep() {
    return {
      fetchProvider: $('fetchProvider').value === 'anysearch' ? 'anysearch' : 'deepseek',
      deepCount: Math.max(1, Math.min(5, parseInt($('deepCount').value, 10) || DEEP_DEFAULTS.deepCount))
    };
  }

  // 抓取自己鉴权：用密钥表里 fetch 格，不借用模型那一格
  function deepKeyProblem(deep) {
    if (!deep.deepEnabled) return '';
    // AnySearch 允许匿名，不校验
    if (deep.fetchProvider === 'anysearch') return '';
    var fk = String($('fetchKey').value || '').trim();
    if (!fk) return '请填写 DeepSeek API Key。';
    if (!/^sk-/.test(fk)) return 'Key 通常以 sk- 开头，请确认字符完整。';
    return '';
  }

  function originOf(url) {
    try { return new URL(url).origin + '/*'; } catch (e) { return ''; }
  }

  function askOrigin(url, cb) {
    var origin = originOf(url);
    // WebSocket 不受 host 权限管辖（由 CSP 的 connect-src 放行），申请 ws:// / wss:// 只会得到一个非法参数
    if (!origin || /^wss?:\/\//i.test(origin) || !chrome.permissions || !chrome.permissions.request) { cb(null); return; }
    chrome.permissions.request({ origins: [origin] }, function (granted) {
      cb(granted ? null : '未获得访问权限，请求可能失败。');
    });
  }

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

  /* ---------- 保存：AI（全局模型） ---------- */
  $('save').addEventListener('click', function () {
    var ai = collectAI();
    var problem = aiProblem(ai);
    if (problem) {
      setStatus('statusSave', problem, 'err');
      return;
    }
    // prismConfig 一并写回只含功能字段的版本，清掉旧版混进来的模型字段。
    // 不用表单里的 Prism 值——避免「在 AI 页点保存却顺手覆盖了 Prism 未保存的编辑」
    chrome.storage.local.get(['prismConfig', 'siConfig'], function (res) {
      var si = pick(Object.assign({}, res.siConfig || {}, res.prismConfig || {}), ['enabled', 'maxPoints']);
      // Key 只写自己这家服务商的 model 格；aiConfig 不再保存密钥
      // 以页面内的表为基准改一格：连续操作（改 Key 后立刻切服务商）不会互相覆盖
      KEYS = Keys.withKey(KEYS, 'model', ai.provider, ai.key);
      chrome.storage.local.set({
        aiConfig: { provider: ai.provider, endpoint: ai.endpoint, model: ai.model },
        prismConfig: si,
        providerKeys: KEYS
      }, function () {
        if (chrome.runtime.lastError) {
          setStatus('statusSave', '保存失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        askOrigin(ai.endpoint, function (err) {
          setStatus('statusSave', err || '已保存', err ? 'err' : 'ok');
        });
      });
    });
  });

  /* ---------- 保存：Prism ----------
   * 开关由工具栏面板负责，这里只写配置。必须先读再合并，否则两个开关会被抹掉。 */
  $('saveSi').addEventListener('click', function () {
    var siFields = collectSI();
    var deepFields = collectDeep();
    chrome.storage.local.get(['prismConfig', 'prismDeepConfig', 'siConfig', 'siDeepConfig'], function (res) {
      var base = Object.assign({}, res.siConfig || {}, res.prismConfig || {});
      var deepRaw = Object.assign({}, res.siDeepConfig || {}, res.prismDeepConfig || {});
      var si = Object.assign({}, pick(base, ['enabled']), siFields);
      var deep = Object.assign({}, DEEP_DEFAULTS, pick(deepRaw, ['deepEnabled']), deepFields);
      // 保存前阻断：深度概览已开启、且选 DeepSeek 时，必须有自己那一格的 Key
      var deepProblem = deepKeyProblem(deep);
      if (deepProblem) { setStatus('statusSi', deepProblem, 'err'); return; }
      KEYS = Keys.withKey(KEYS, 'fetch', 'deepseek', $('fetchKey').value);
      KEYS = Keys.withKey(KEYS, 'fetch', 'anysearch', $('anysearchKey').value);
      chrome.storage.local.set({ prismConfig: si, prismDeepConfig: deep, providerKeys: KEYS }, function () {
        if (chrome.runtime.lastError) {
          setStatus('statusSi', '保存失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        var origin = deep.deepEnabled ? (FETCH_ORIGINS[deep.fetchProvider] || '') : '';
        var done = function (err) {
          setStatus('statusSi', err || '已保存', err ? 'err' : 'ok');
          notifyContent();
        };
        if (origin && chrome.permissions && chrome.permissions.request) {
          chrome.permissions.request({ origins: [origin] }, function (granted) {
            done(granted ? null : '未获得访问权限，深度概览可能无法使用。');
          });
        } else {
          done(null);
        }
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

  function loadModels(auto) {
    var ai = collectAI();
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
    chrome.runtime.sendMessage({
      type: 'ai:listModels',
      config: { provider: ai.provider, endpoint: ai.endpoint, key: ai.key }
    }, function (res) {
      $('loadModels').disabled = false;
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
  }

  $('model').addEventListener('change', syncCustom);
  $('fetchProvider').addEventListener('change', syncFetchProvider);
  $('loadModels').addEventListener('click', function () { loadModels(false); });

  /* ---------- 测试连接（针对全局 AI 配置） ---------- */
  $('test').addEventListener('click', function () {
    var ai = collectAI();
    var problem = aiProblem(ai);
    if (problem) {
      setStatus('status', problem, 'err');
      return;
    }
    setStatus('status', '正在测试…');
    $('test').disabled = true;
    chrome.runtime.sendMessage({ type: 'prism:test', config: ai }, function (res) {
      $('test').disabled = false;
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

  function fillSelect(id, ids, value) {
    $(id).innerHTML = ids.map(function (k) {
      return '<option value="' + k + '">' + EC.engines[k].label + '</option>';
    }).join('');
    $(id).value = ids.indexOf(value) >= 0 ? value : ids[0];
    syncSelect(id);
  }

  function pickFrom(ids, v) { return ids.indexOf(v) >= 0 ? v : ids[0]; }

  function loadExt(res) {
    var cfg = res[EXT_KEY] || {};
    applyVoiceCustom(res.voiceCustom);
    loadVoice(res.voiceConfig, KEYS);
    $('edgeStoreInject').checked = cfg.edgeStoreInject !== false;
    $('showShortcuts').checked = !!cfg.showShortcuts;   // 默认关
    setPreviewState('cardEdge', $('edgeStoreInject').checked);
    setPreviewState('cardShortcuts', $('showShortcuts').checked);
    fillSelect('newtabEngine', EC.searchIds, cfg.newtabEngine);
    fillSelect('newtabSuggest', EC.suggestIds, cfg.newtabSuggest);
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
    return (VT && VT.providers[id] && VT.providers[id].label) || id || '';
  }
  function isImported(id) {
    return !!VT && id !== CUSTOM_OPT && VT.builtinIds.indexOf(id) < 0 && !!VT.providers[id];
  }
  function applyVoiceCustom(list) {
    if (!VT) return;
    VT.resetCustom();
    if (Array.isArray(list) && list.length) VT.register(list);
  }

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
      sel.appendChild(opt);
    });
    var customOpt = document.createElement('option');
    customOpt.value = CUSTOM_OPT;
    customOpt.textContent = '自定义';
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

  function loadVoice(voice, table) {
    if (!VT || !$('voiceProvider')) return;
    rebuildVoiceOptions((voice && voice.provider) || 'deepseek');
    $('voiceKey').value = Keys.get(table, 'voice', $('voiceProvider').value);
    syncVoiceHint();
    var custom = VT.ids().filter(function (id) { return VT.builtinIds.indexOf(id) < 0; });
    if (custom.length && $('voiceCustom')) {
      try {
        $('voiceCustom').value = JSON.stringify(custom.map(function (id) { return VT.providers[id]; }), null, 2);
      } catch (e) {}
    }
  }

  /* 只说当前状态与下一步；不写实现细节、不写部署方式 */
  function syncVoiceHint() {
    var el = $('voiceKeyHint');
    if (!el || !VT) return;
    var id = $('voiceProvider').value;
    var own = $('voiceKey').value.trim();
    if (id === CUSTOM_OPT) { el.textContent = '导入的配置若已包含 API Key，此处可留空。'; return; }
    if (own) { el.textContent = '仅保存在本机。'; return; }
    var p = VT.providers[id];
    if (p && p.key) { el.textContent = '该服务使用配置内的 API Key，此处可留空。'; return; }
    el.textContent = '未填写，麦克风按钮不会显示。';
  }

  function saveVoice() {
    if (!VT || !$('voiceProvider')) return;
    var v = $('voiceProvider').value;
    if (v === CUSTOM_OPT) { syncVoiceHint(); return; }   // 还没选定具体项，不落盘
    var key = $('voiceKey').value.trim();
    // 只动这一家的 voice 格，其它服务商、其它功能各自的 Key 不受影响
    KEYS = Keys.withKey(KEYS, 'voice', v, key);
    chrome.storage.local.set({ voiceConfig: { provider: v }, providerKeys: KEYS }, function () {
      if (chrome.runtime.lastError) return;
      syncVoiceHint();
      var p = VT.providers[v];
      if (p && p.endpoint && typeof askOrigin === 'function') askOrigin(p.endpoint, function () {});
    });
  }

  /* 测试连接：multipart 发一段静音 WAV 验证端点与凭据；流式服务等握手成功即算通过。
   * 只验证连通性，不落盘、不改配置。 */
  var voiceTesting = false;
  function testVoice() {
    if (!VT || !$('voiceProvider') || voiceTesting) return;
    var id = $('voiceProvider').value;
    if (id === CUSTOM_OPT) { setStatus('voiceImportStatus', '请先导入或选择识别服务。', 'err'); return; }
    var p = VT.providers[id];
    if (!p) { setStatus('voiceImportStatus', '该服务不可用。', 'err'); return; }
    var key = $('voiceKey').value.trim();
    if (!key && !p.key) { setStatus('voiceImportStatus', '请先填写 API Key。', 'err'); return; }

    voiceTesting = true;
    $('voiceTest').disabled = true;
    setStatus('voiceImportStatus', '正在测试…', '');
    var settled = false;
    function done(err) {
      if (settled) return;
      settled = true;
      voiceTesting = false;
      $('voiceTest').disabled = false;
      if (err) { setStatus('voiceImportStatus', '连接失败：' + (err.message || '未知错误'), 'err'); return; }
      setStatus('voiceImportStatus', '已连接', 'ok');
    }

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
  }

  function importVoice() {
    var el = $('voiceImportStatus');
    var arr;
    try { arr = JSON.parse($('voiceCustom').value.trim()); } catch (e) {
      el.textContent = 'JSON 格式有误'; el.className = 'status err'; return;
    }
    if (!Array.isArray(arr)) { el.textContent = '需要一个数组'; el.className = 'status err'; return; }
    var good = [], bad = 0;
    arr.forEach(function (it) { if (VT.sanitize(it)) good.push(it); else bad++; });
    if (!good.length) { el.textContent = '没有可导入的条目'; el.className = 'status err'; return; }
    chrome.storage.local.get(['voiceCustom'], function (r) {
      var merged = (r.voiceCustom || []).filter(function (x) {
        return !good.some(function (g) { return g.id === x.id; });
      }).concat(good);
      chrome.storage.local.set({ voiceCustom: merged }, function () {
        if (chrome.runtime.lastError) {
          el.textContent = '保存失败：' + chrome.runtime.lastError.message; el.className = 'status err'; return;
        }
        applyVoiceCustom(merged);
        rebuildVoiceOptions(good[good.length - 1].id);
        saveVoice();
        el.textContent = '已导入' + (bad ? '，跳过 ' + bad + ' 项' : '');
        el.className = 'status ok';
      });
    });
  }

  /* 只删当前这一条，不动其它导入项 */
  function deleteVoiceImport() {
    var el = $('voiceImportStatus');
    var id = $('voiceProvider').value;
    if (!isImported(id)) { el.textContent = '当前项不是导入的配置'; el.className = 'status err'; return; }
    chrome.storage.local.get(['voiceCustom', 'voiceConfig', 'providerKeys'], function (r) {
      var list = (r.voiceCustom || []).filter(function (x) { return x.id !== id; });
      // 配置删除后，它那一格密钥一并清掉，避免留下再也用不到的值
      KEYS = Keys.withKey(KEYS, 'voice', id, '');
      chrome.storage.local.set({ voiceCustom: list, providerKeys: KEYS }, function () {
        applyVoiceCustom(list);
        var vc = r.voiceConfig || {};
        var next = vc.provider === id ? 'deepseek' : (vc.provider || 'deepseek');
        if (vc.provider === id) chrome.storage.local.set({ voiceConfig: { provider: next } });
        rebuildVoiceOptions(next);
        $('voiceKey').value = Keys.get(KEYS, 'voice', next);
        $('voiceCustom').value = '';
        el.textContent = '已删除';
        el.className = 'status';
      });
    });
  }

  if ($('voiceImport')) $('voiceImport').addEventListener('click', importVoice);
  if ($('voiceDelete')) $('voiceDelete').addEventListener('click', deleteVoiceImport);
  if ($('voiceTest')) $('voiceTest').addEventListener('click', testVoice);

  if ($('voiceProvider')) {
    $('voiceProvider').addEventListener('change', function () {
      var id = $('voiceProvider').value;
      syncVoiceMode(id);
      $('voiceKey').value = id === CUSTOM_OPT ? '' : Keys.get(KEYS, 'voice', id);
      saveVoice();
    });
    $('voiceKey').addEventListener('blur', saveVoice);
    $('voiceKey').addEventListener('input', syncVoiceHint);
  }

  function saveNettab() {
    updateExt({
      newtabEngine: pickFrom(EC.searchIds, $('newtabEngine').value),
      newtabSuggest: pickFrom(EC.suggestIds, $('newtabSuggest').value)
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
  $('newtabEngine').addEventListener('change', saveNettab);
  $('newtabSuggest').addEventListener('change', saveNettab);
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
          applyThemeChoice(id, true);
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

  renderBrowserInfo();
  bindUAActions();

  load();

  // 版本号：便于确认浏览器里加载的到底是哪一版（改完必须刷新扩展才生效）
  try {
    var ver = chrome.runtime.getManifest().version;
    var el = $('extVersion');
    if (el) el.textContent = 'v' + ver;
  } catch (e) {}
})();
