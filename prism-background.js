/* Prism — 后台请求层（BYOK）
 * 职责：读取本地配置、构造 prompt、调用 OpenAI 兼容接口、解析结果。
 * 密钥只在后台读取，content script 不接触。 */
(function () {
  'use strict';

  // 密钥表与服务商定义（providerKeys）在 keys.js；读取侧只通过它取 Key
  try {
    if (typeof OverseasKeys === 'undefined' && typeof importScripts === 'function') importScripts('keys.js');
  } catch (e) { /* 存储/脚本不可用时读取侧会按未配置处理 */ }
  // AI 服务配置归一（asrConfig / webFetchConfig 为唯一真源）
  try {
    if (typeof OverseasServices === 'undefined' && typeof importScripts === 'function') importScripts('services.js');
  } catch (e) { /* 脚本缺失时读取侧仍有本地回退 */ }
  // 去重公共模块：差异选源与搜索去重共用同一套归一化 / 3-gram / Jaccard
  try {
    if (typeof OverseasDedupe === 'undefined' && typeof importScripts === 'function') importScripts('dedupe.js');
  } catch (e) { /* 脚本缺失时选源会按空结果降级 */ }

  // 配置分层：AI 板块统一持有服务，功能只引用服务、自己只存开关与参数。
  //   providerKeys     —— 密钥表，按「服务商 × 功能」分格；功能之间不共用、不借用。
  //   aiConfig         —— 通用模型（供应商/地址/模型），供各功能按需引用；优先级由引用它的功能决定。
  //   aiDecisionConfig —— Decision 模型。
  //   asrConfig        —— ASR 服务：{ provider }，供语音输入等功能引用。
  //   webFetchConfig   —— Web Fetch 服务：{ provider }，供深度概览等需要读取网页的功能引用。
  //   prismConfig      —— Prism 功能的开关与生成参数。
  //   prismDeepConfig  —— 深度概览功能自己的开关与参数（deepEnabled / deepCount），不含抓取服务配置。
  var AI_DEFAULTS = {
    // 默认供应商 DeepSeek：用户填 Key 即可用
    provider: 'deepseek',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    key: '',
    model: 'deepseek-flash'
  };
  var BASE_DEFAULTS = {
    // Prism 不设总开关：enabled 为 AI 概览开关，极速验证 / 搜索去重各自独立
    enabled: false,
    maxPoints: 6,
    qvEnabled: true,
    dedupeEnabled: true
  };
  // 抓取服务的接口不统一（路径、鉴权、返回结构、超时都不同），
  // 所以按供应商各自适配，不开放自定义端点。
  var FETCH_PROVIDERS = {
    deepseek: {
      label: 'DeepSeek',
      endpoint: 'https://api.deepseek.com/v1/tools/fetch',
      reach: 15000,
      origin: 'https://api.deepseek.com/*'
    },
    anysearch: {
      label: 'AnySearch',
      endpoint: 'https://api.anysearch.com/v1/extract',
      reach: 60000,
      origin: 'https://api.anysearch.com/*'
    }
  };
  var DEEP_DEFAULTS = {
    deepEnabled: false,
    deepCount: 3
  };
  // Decision 模型：TypeSafe 主导的 System One 接口规范；极速验证优先使用它，不可用时退回通用模型
  var DECISION_DEFAULTS = { provider: 'typesafe', endpoint: '', model: '' };
  var DECISION_PROVIDERS = {
    typesafe: { label: 'TypeSafe', endpoint: 'https://api.typesafe.ai/v1/systemone', models: ['jev-latest', 'jev-preview', 'jev-1.13.0'] },
    startlux: { label: 'StartLux', endpoint: 'https://decision.startlux.com/v1/systemone', models: ['startlux-decision-27b-autothink'] }
  };
  var BASE_KEYS = ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled'];
  // 请求时限（毫秒）：没有上限时，按钮禁用态与卡片的加载态会无限等待
  var TIMEOUTS = { model: 45000, models: 15000, verifyDecision: 8000, verifyModel: 15000 };

  // 本地或内网部署的模型服务（LM Studio / Ollama 等）通常不设 Key：环回地址、私网 IP、
  // Tailscale 网段、mDNS 域名与容器 / 局域网短名都按本地处理，不强制要求 Key。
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

  function keyOptionalEndpoint(endpoint, provider) {
    if (provider === 'lmstudio' || provider === 'ollama') return true;
    try { return localHost(new URL(String(endpoint || '').trim()).hostname); } catch (e) { return false; }
  }

  function modelConfigProblem(cfg) {
    if (!cfg.endpoint) return '未填 API 地址';
    if (!cfg.model) return '未填模型名称';
    if (!cfg.key && !keyOptionalEndpoint(cfg.endpoint, cfg.provider)) return '未填 API Key';
    return '';
  }

  function pick(src, keys) {
    var out = {};
    keys.forEach(function (k) { if (src[k] !== undefined) out[k] = src[k]; });
    return out;
  }

  // 归一化：把分层存储读成调用方使用的扁平视图
  // （AI 模型字段 + 功能开关 / 参数 + 服务选择引用 + 密钥表）。
  // 只读当前结构：aiConfig / aiDecisionConfig / asrConfig / webFetchConfig /
  // prismConfig / prismDeepConfig / providerKeys。
  function normalizeConfig(snapshot) {
    var snap = snapshot || {};
    var table = OverseasKeys.normalize(snap.providerKeys);

    var ai = Object.assign({}, AI_DEFAULTS, pick(snap.aiConfig || {}, ['provider', 'endpoint', 'model']));
    // 模型 Key 只从密钥表的 model 格取，不落回 aiConfig.key
    ai.key = OverseasKeys.get(table, 'model', ai.provider);
    var decision = Object.assign({}, DECISION_DEFAULTS, pick(snap.aiDecisionConfig || {}, ['provider', 'endpoint', 'model']));
    decision.key = OverseasKeys.get(table, 'decision', decision.provider);
    var base = Object.assign({}, BASE_DEFAULTS, pick(snap.prismConfig || {}, BASE_KEYS));
    var deep = Object.assign({}, DEEP_DEFAULTS, pick(snap.prismDeepConfig || {}, ['deepEnabled', 'deepCount']));

    var fetchProvider = typeof OverseasServices !== 'undefined'
      ? OverseasServices.fetchOf(snap)
      : (FETCH_PROVIDERS[(snap.webFetchConfig || {}).provider] ? snap.webFetchConfig.provider : 'anysearch');
    var asrProvider = typeof OverseasServices !== 'undefined'
      ? OverseasServices.asrOf(snap)
      : ((snap.asrConfig && snap.asrConfig.provider) || 'deepseek');

    // 合并返回：调用方仍按扁平字段读（cfg.model / cfg.deepEnabled / cfg.fetchProvider …）
    return Object.assign({}, ai, base, deep, {
      fetchProvider: fetchProvider,
      asrProvider: asrProvider,
      decision: decision,
      keys: table
    });
  }

  var READ_KEYS = ['aiConfig', 'aiDecisionConfig', 'asrConfig', 'webFetchConfig', 'prismConfig', 'prismDeepConfig', 'voiceConfig', 'providerKeys'];

  function getConfig(cb) {
    chrome.storage.local.get(READ_KEYS, function (res) {
      cb(normalizeConfig(res || {}));
    });
  }

  // 用户语言指令：来自 Bing 搜索设置（content 端检测，经 prism:generate 传入）。
  // 措辞原则（用户明确要求慎重，避免误杀/强行转换）：
  //  - 默认用用户语言，但明确「不是强行翻译」；
  //  - 专有名词/术语/代码/命令/URL/引用保留原文；
  //  - 内容本身更适合其他语言时允许切换；
  //  - 清晰准确 > 语言一致。
  // 语言来自页面地址（Bing setlang）等外部输入，提示词里的语言名只由后台按标签推导：
  // 标签必须是 BCP-47 形状（与 prism-content.js 的 LANG_NAMES / normalizeLangTag 保持一致，测试锁同步），
  // 消息里的 name 字段不参与提示词，任何非语言文本都进不了系统提示。
  var LANG_TAG_RE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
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
  function normalizeLangTag(raw) {
    var t = String(raw == null ? '' : raw).trim().replace(/_/g, '-');
    if (!t || t.length > 35 || !LANG_TAG_RE.test(t)) return '';
    return t;
  }
  function langNameOf(tag) {
    var t = normalizeLangTag(tag);
    if (!t) return '';
    var key = t.toLowerCase();
    return LANG_NAMES[key] || LANG_NAMES[key.split('-')[0]] || ('语言代码 ' + t);
  }
  function normalizeLang(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var tag = normalizeLangTag(raw.tag);
    if (!tag) return null;
    return { tag: tag, name: langNameOf(tag) };
  }
  function languageRule(lang) {
    var name = lang ? langNameOf(lang.tag) : '';
    if (!name) {
      // 兜底：未拿到语言信息时维持旧行为（跟随查询语言）
      return '5. CRITICAL: 输出语言必须与查询语言完全一致。英文查询必须全英文输出，中文查询必须全中文输出。绝不要在英文查询下输出中文。';
    }
    return [
      '5. 输出语言（重要）：用户的搜索语言设置为「' + name + '」（来自 Bing 设置，比查询词的语言更可靠——查询词可能是任何语言的）。默认用「' + name + '」输出 intro、term、text 的全部文字。但这不是强行翻译：',
      '   - 专有名词（公司/产品/人名）、技术术语、代码、命令、URL 和直接引用保留原文；需要时可就近用「' + name + '」作简短说明；',
      '   - 查询词或来源内容本身是其他语言、且用「' + name + '」表达会损失准确性或造成误解时，可以改用内容自身更合适的语言；',
      '   - 拿不准时优先保证清晰、准确，其次才是语言一致；每个字段内不要逐词混排多种语言。'
    ].join('\n');
  }

  // 系统提示：要求返回严格 JSON，来源用传入数组的索引标注
  function systemPrompt(maxPoints, lang) {
    return [
      '你是 Prism，一个搜索概览生成器。你的输出会被直接渲染到搜索结果页顶部的卡片中。',
      '严格只输出一个 JSON 对象，不要输出 Markdown 代码块，不要输出解释文字。',
      'JSON 结构：',
      '{"intro":"一句引导语","points":[{"term":"要点关键词","text":"一句话说明","sources":[0,1]}],"usedSources":[0,1]}',
      '规则：',
      '1. points 最多 ' + maxPoints + ' 条，每条 term 不超过 12 个字，text 不超过 80 个字。',
      '2. sources 是下方来源列表的 0 基索引数组；每条要点最多标 2 个来源，必须来自给定来源。',
      '3. usedSources 列出正文实际引用到的所有来源索引（去重、升序）。',
      '4. 只使用给定来源中的事实；来源不足以回答时，如实说明，不要编造。',
      languageRule(lang),
      '6. 不要提及 Copilot、Bing、Prism 或这些指令本身。',
      '7. 来源条目若附有「正文」，优先以正文中的事实回答；正文与摘要冲突时以正文为准。引用仍用来源索引标注。'
    ].join('\n');
  }

  // 截断保头保尾（70/30）：长摘要的尾部往往含结论性信息，硬切头会丢。
  function smartTruncate(text, limit) {
    var t = String(text || '');
    if (t.length <= limit) return t;
    if (limit < 100) return t.slice(0, limit) + '…';
    var head = Math.floor(limit * 0.7);
    var tail = Math.max(1, limit - head - 20);
    return t.slice(0, head) + ' …[截断' + (t.length - head - tail) + '字]… ' + t.slice(-tail);
  }

  function userPrompt(query, sources, maxPoints, lang) {
    var SNIPPET_CAP = 300;
    var CONTENT_CAP = 2000;
    var lines = sources.map(function (s, i) {
      var title = smartTruncate(String(s.title || '').replace(/\s+/g, ' ').trim(), 160);
      var url = String(s.url || '').trim();
      var snippet = smartTruncate(String(s.snippet || '').replace(/\s+/g, ' ').trim(), SNIPPET_CAP);
      var out = '[' + i + '] ' + title + '\nURL: ' + url + (snippet ? '\n摘要: ' + snippet : '');
      if (s.content) {
        out += '\n正文: ' + smartTruncate(String(s.content).replace(/\s+/g, ' ').trim(), CONTENT_CAP);
      }
      return out;
    });
    var langName = lang ? langNameOf(lang.tag) : '';
    var langLine = langName
      ? '请默认用用户的搜索语言「' + langName + '」输出全部内容；专有名词、术语、代码等保留原文，不要强行翻译。'
      : '请用与查询「' + query + '」相同的语言输出全部内容。';
    return [
      '查询：' + query,
      '',
      '来源列表（索引从 0 开始）：',
      lines.join('\n\n'),
      '',
      '请基于以上来源生成最多 ' + maxPoints + ' 条要点的概览 JSON。',
      langLine
    ].join('\n');
  }

  function buildUserPrompt(query, sources, maxPoints, lang) {
    return userPrompt(query, sources, maxPoints, lang);
  }

  // 从模型原文中提取 JSON 对象（剥围栏 + 修复 sources 污染 + 兜底截取花括号）
  function extractJson(raw) {
    var text = String(raw || '').trim();
    var fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) text = fenced[1].trim();

    // 偶发故障：把 "sources":[0,1] 误写进 text 值 →
    // "text":"……。sources":[0,1]，JSON 语法非法。解析前先修复这种污染。
    var repaired = text.replace(/([\u3002\uff1b\uff0c.,;])sources["']?\s*[:：]\s*\[/g, '$1","sources":[');
    var obj = null;
    try { obj = JSON.parse(repaired); } catch (e) {}
    if (!obj && repaired.charAt(0) === '{') {
      var start = repaired.indexOf('{');
      var end = repaired.lastIndexOf('}');
      if (end > start) { try { obj = JSON.parse(repaired.slice(start, end + 1)); } catch (e2) {} }
    }
    return obj;
  }

  // 解析模型输出为卡片数据；非 JSON 时降级为纯文本要点
  function parseAnswer(raw, maxPoints, sourceCount) {
    var text = String(raw || '').trim();
    var obj = extractJson(raw);

    if (obj && Array.isArray(obj.points)) {
      var pts = obj.points.slice(0, maxPoints).map(function (p) {
        var src = Array.isArray(p.sources) ? p.sources.filter(function (n) {
          return Number.isInteger(n) && n >= 0 && n < sourceCount;
        }).slice(0, 2) : [];
        return {
          term: String(p.term || '').replace(/[*_`]/g, '').trim().slice(0, 40),
          text: String(p.text || '').replace(/[*_`]/g, '').trim().slice(0, 240),
          sources: src
        };
      }).filter(function (p) { return p.term || p.text; });
      var used = Array.isArray(obj.usedSources) ? obj.usedSources.filter(function (n) {
        return Number.isInteger(n) && n >= 0 && n < sourceCount;
      }) : [];
      pts.forEach(function (p) { p.sources.forEach(function (n) { if (used.indexOf(n) < 0) used.push(n); }); });
      used.sort(function (a, b) { return a - b; });
      return {
        intro: String(obj.intro || '').replace(/[*_`]/g, '').trim().slice(0, 200),
        points: pts,
        usedSources: used
      };
    }

    // 降级：按行拆成要点；首行以冒号结尾时视为引导语
    var lines = text.split(/\r?\n/).map(function (l) {
      return l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*/g, '').trim();
    }).filter(function (l) { return l && l.length > 1; });
    var intro = '';
    if (lines.length && /[:：]$/.test(lines[0])) intro = lines.shift().slice(0, 200);
    var fallback = lines.slice(0, maxPoints);
    return {
      intro: intro,
      points: fallback.map(function (l) { return { term: '', text: l.slice(0, 240), sources: [] }; }),
      usedSources: []
    };
  }

  // 确定性校验（MiniAgent harness 思路）：
  // 返回问题数组作为重试反馈，null 表示通过。对任何模型都是零成本的保险——
  // 输出合格时一次调用即过，不会触发任何额外请求。
  function validateAnswer(raw, maxPoints, sourceCount, query, lang) {
    var obj = extractJson(raw);
    if (!obj || !Array.isArray(obj.points) || !obj.points.length) {
      return ['输出不是合法的概览 JSON（缺少非空 points 数组）'];
    }
    var problems = [];
    var badSrc = obj.points.some(function (p) {
      return Array.isArray(p.sources) && p.sources.some(function (n) {
        return !(typeof n === 'number' && n >= 0 && n < sourceCount);
      });
    });
    if (badSrc) problems.push('存在越界或非法的来源索引，sources 只能取 0 到 ' + (sourceCount - 1) + ' 的整数');
    if (obj.points.every(function (p) { return !String(p.text || '').trim(); })) {
      problems.push('所有要点的 text 都为空，必须每条要点给出一句话说明');
    }
    // 语言一致性：按解析后的正文内容判，排除 JSON 结构本身的拉丁字符干扰。
    // 优先用用户语言设置（Bing 搜索设置）；只有中/英两种能可靠判定，
    // 其余语言跳过校验防误杀。无语言信息时退回按查询词判（旧行为）。
    var body = (obj.intro || '') + obj.points.map(function (p) {
      return (p.term || '') + (p.text || '');
    }).join('');
    var cjk = (body.match(/[\u4e00-\u9fff]/g) || []).length;
    var tag = lang && String(lang.tag || '').toLowerCase();
    if (lang && tag) {
      if (/^zh\b|^zh-/.test(tag) && cjk < 2) {
        problems.push('用户的语言设置为中文，但输出几乎不含中文。若内容确实需要保留其他语言（代码、命令、英文原文更准确等），可保留必要部分；其余文字必须用中文重写');
      } else if (/^en\b|^en-/.test(tag) && cjk > 5) {
        problems.push('用户的语言设置为英文，但输出包含大量中文，必须全部用英文重写');
      }
    } else {
      var queryEn = !/[\u4e00-\u9fff]/.test(String(query || ''));
      if (queryEn && cjk > 5) problems.push('查询是英文，但输出包含中文，必须全部用英文重写');
      if (!queryEn && cjk < 2) problems.push('查询是中文，但输出不是中文，必须全部用中文重写');
    }
    return problems.length ? problems : null;
  }

  function retryFeedback(problems) {
    return '你上一次的输出存在以下问题，必须修正：\n- ' + problems.join('\n- ') +
      '\n请重新输出完整 JSON（只输出 JSON 本体，不要解释、不要代码块），并严格遵守系统提示中的全部规则。';
  }

  // 兼容用户只填 base URL（如 http://host:1234/v1）的情况。
  // 注意该服务对 POST /v1 会返回 200 + error body，不自动补全会产生误导性报错。
  function normalizeEndpoint(url) {
    var s = String(url || '').trim().replace(/\/+$/, '');
    if (/\/chat\/completions$/i.test(s) || /\/responses$/i.test(s)) return s;
    if (/\/v1$/i.test(s)) return s + '/chat/completions';
    return s;
  }

  // 接口形态按端点判定：以 /responses 结尾走 Responses API，其余按 Chat Completions
  function apiKind(url) {
    var s = String(url || '').trim().replace(/\/+$/, '');
    return /\/responses$/i.test(s) ? 'responses' : 'chat';
  }

  // GET {base}/models：把 chat/completions 或 responses 去掉，拼 /models
  function modelsUrl(url) {
    var s = String(url || '').trim().replace(/\/+$/, '');
    s = s.replace(/\/(chat\/completions|responses|systemone|decisions)$/i, '');
    return s + '/models';
  }

  // Chat Completions：choices[0].message.content（可能是分段数组）
  function chatText(data) {
    var choice = data && data.choices && data.choices[0];
    var content = choice && choice.message && choice.message.content;
    if (Array.isArray(content)) {
      content = content.map(function (x) { return x.text || ''; }).join('');
    }
    return content ? String(content) : '';
  }

  // Responses：output 数组里取 type=message 的 output_text 片段
  function responsesText(data) {
    if (!data) return '';
    if (typeof data.output_text === 'string' && data.output_text.trim()) return data.output_text;
    var out = Array.isArray(data.output) ? data.output : [];
    var parts = [];
    out.forEach(function (item) {
      if (!item || item.type !== 'message' || !Array.isArray(item.content)) return;
      item.content.forEach(function (c) {
        if (c && (c.type === 'output_text' || c.type === 'text') && c.text) parts.push(c.text);
      });
    });
    return parts.join('');
  }

  // system 转 instructions，其余转 input；不带 temperature（部分模型不接受自定义值）
  function responsesPayload(config, messages) {
    var sys = [];
    var input = [];
    (messages || []).forEach(function (m) {
      if (!m) return;
      if (m.role === 'system') {
        if (typeof m.content === 'string') sys.push(m.content);
        return;
      }
      input.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
    });
    var payload = { model: config.model, input: input, stream: false };
    if (sys.length) payload.instructions = sys.join('\n\n');
    return payload;
  }

  // ---------- 极速差异选源 ----------
  // 实现统一在 dedupe.js（OverseasDedupe.selectDiverse），与搜索去重共用同一套 shingle/Jaccard：
  // 域名去重 → 近似重复剔除（Jaccard > 0.5）→ 贪心最大-最小差异，纯内存计算、无网络请求。
  var selectDiverse = OverseasDedupe.selectDiverse;

  // ---------- Fetch API：抓取单页正文 ----------
  // DeepSeek /v1/tools/fetch：服务端抓网页返回 Markdown，计费按成功调用次数。
  // 抓取供应商：未知值回落默认服务（AnySearch），避免旧配置炸掉
  function fetchProviderOf(cfg) {
    var k = String((cfg && cfg.fetchProvider) || '');
    return FETCH_PROVIDERS[k] ? k : ((typeof OverseasServices !== 'undefined' && OverseasServices.DEFAULTS && OverseasServices.DEFAULTS.webFetch) || 'anysearch');
  }

  // 鉴权：AnySearch 允许匿名（不发送 Authorization）；DeepSeek 用抓取格里的 Key
  function fetchKeyOf(cfg) {
    return OverseasKeys.get(cfg && cfg.keys, 'fetch', fetchProviderOf(cfg));
  }

  // 正文位置不统一：DeepSeek 在顶层 content，AnySearch 包在 data 里
  function fetchContent(data) {
    if (!data) return '';
    var inner = (data.data && typeof data.data === 'object') ? data.data : data;
    return inner.content || inner.markdown || inner.text || data.content || data.markdown || '';
  }

  function callFetch(cfg, url, cb) {
    var kind = fetchProviderOf(cfg);
    var p = FETCH_PROVIDERS[kind];
    var key = fetchKeyOf(cfg);
    var headers = { 'Content-Type': 'application/json' };
    if (key) headers['Authorization'] = 'Bearer ' + key;

    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, p.reach) : null;

    fetch(p.endpoint, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ url: url }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          throw new Error('HTTP ' + res.status + '：' + String(t || '').slice(0, 180));
        });
      }
      return res.json();
    }).then(function (data) {
      if (timer) clearTimeout(timer);
      var content = fetchContent(data);
      if (!content) throw new Error(p.label + ' 未返回正文');
      cb(null, String(content));
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      // 匿名额度用尽时给一句能照着做的话
      var msg = netErrorText(err);
      if (kind === 'anysearch' && !key && /HTTP 40[13]/.test(msg)) {
        msg = 'AnySearch 额度已用尽，请填写 API Key。';
      }
      cb(msg);
    });
  }

  // DeepGlean前置：差异选源 → 并行抓正文 → 失败的条目留空（不致命）
  function deepFetchSources(cfg, sources, done) {
    if (!cfg.deepEnabled) { done(sources, 0, ''); return; }
    var count = Math.max(1, Math.min(5, parseInt(cfg.deepCount, 10) || 3));
    if (sources.length < 2) { done(sources, 0, ''); return; }

    var idx = selectDiverse(sources, Math.min(count, sources.length));
    var pending = idx.length;
    var fetched = 0, failed = 0;

    idx.forEach(function (n) {
      callFetch(cfg, sources[n].url, function (err, content) {
        if (err) failed++;
        else { sources[n].content = content; fetched++; }
        if (--pending === 0) {
          var note = failed ? 'depth failed' : '';
          done(sources, fetched, note);
        }
      });
    });
  }

  // 生成概览（MiniAgent 式统一框架）：
  // 模型输出 → 确定性校验 → 不合格把问题作为反馈消息回填 → 重试。
  // 总调用上限 2：合格输出一次调用即过（常态，零额外开销）；
  // 重试仍不过时用 parseAnswer 尽力解析，不拖垮响应时间。
  function generateOverview(cfg, query, sources, callFn, done, lang) {
    var messages = [
      { role: 'system', content: systemPrompt(cfg.maxPoints, lang) },
      { role: 'user', content: buildUserPrompt(query, sources, cfg.maxPoints, lang) }
    ];
    var attempts = 0;
    (function step() {
      attempts++;
      callFn(cfg, messages, function (err, raw) {
        if (err) { done(err); return; }
        var problems = validateAnswer(raw, cfg.maxPoints, sources.length, query, lang);
        if (problems && attempts < 2) {
          messages.push({ role: 'assistant', content: String(raw) });
          messages.push({ role: 'user', content: retryFeedback(problems) });
          step();
          return;
        }
        done(null, parseAnswer(raw, cfg.maxPoints, sources.length), {
          attempts: attempts,
          problems: problems
        });
      });
    })();
  }

  // 网络请求必须有上限：否则设置页按钮与内容页 inflight 状态会无限等待。
  function fetchWithTimeout(url, options, ms, timeoutMessage) {
    var opts = Object.assign({}, options || {});
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (ctrl) opts.signal = ctrl.signal;
    var timer = null;
    var request = new Promise(function (resolve, reject) {
      timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        reject(new Error(timeoutMessage || '请求超时'));
      }, ms);
      fetch(url, opts).then(resolve, reject);
    });
    return request.then(function (value) {
      clearTimeout(timer);
      return value;
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  // fetch 在网络层失败时只给一句 Failed to fetch，看不出是地址、网络还是没授权；翻成能照着查的话
  function netErrorText(err, fallback) {
    var msg = err && err.message ? String(err.message) : String(err || '');
    if (/^(Failed to fetch|NetworkError when attempting to fetch resource\.?|Load failed)$/i.test(msg.trim())) {
      return '无法连接到接口，请检查 API 地址与网络，并确认已允许扩展访问该地址。';
    }
    return msg || (fallback || '');
  }

  function callModel(config, messages, cb) {
    var kind = apiKind(config.endpoint);
    var payload = kind === 'responses'
      ? responsesPayload(config, messages)
      : { model: config.model, messages: messages, temperature: 0.2, stream: false };
    var headers = { 'Content-Type': 'application/json' };
    if (config.key) headers['Authorization'] = 'Bearer ' + config.key;
    var timeoutMs = Number(config.timeoutMs) > 0 ? Number(config.timeoutMs) : TIMEOUTS.model;

    fetchWithTimeout(normalizeEndpoint(config.endpoint), {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload)
    }, timeoutMs, '模型请求超时').then(function (res) {
      if (!res.ok) {
        return res.text().then(function (t) {
          throw new Error('HTTP ' + res.status + '：' + String(t || '').slice(0, 180));
        });
      }
      return res.json();
    }).then(function (data) {
      var content = kind === 'responses' ? responsesText(data) : chatText(data);
      if (!content) throw new Error('模型未返回内容');
      cb(null, String(content));
    }).catch(function (err) {
      cb(netErrorText(err));
    });
  }

  // 读取可用模型列表（GET /v1/models）
  function listModels(config, cb) {
    var headers = {};
    if (config.key) headers['Authorization'] = 'Bearer ' + config.key;
    fetchWithTimeout(modelsUrl(config.endpoint), { method: 'GET', headers: headers }, TIMEOUTS.models, '模型列表获取超时')
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (t) {
            throw new Error('HTTP ' + res.status + '：' + String(t || '').slice(0, 160));
          });
        }
        return res.json();
      })
      .then(function (data) {
        // 兼容三种常见形态：OpenAI 的 {data:[…]}、{models:[…]}、以及裸数组
        var arr = Array.isArray(data) ? data
          : (Array.isArray(data && data.data) ? data.data
            : (Array.isArray(data && data.models) ? data.models : []));
        var ids = arr.map(function (m) {
          if (typeof m === 'string') return m;
          return m && (m.id || m.name || m.model);
        }).filter(function (x) { return typeof x === 'string' && x; });
        ids.sort();
        cb(null, ids);
      })
      .catch(function (err) {
        cb(netErrorText(err));
      });
  }

  // ---------- Decision 模型（TypeSafe 主导的 System One 接口规范） ----------
  // 本次适配 TypeSafe 与 StartLux：POST {endpoint}  body { model, state, questions }，Bearer Key
  function systemOneUrl(url) {
    var s = String(url || '').trim().replace(/\/+$/, '');
    if (/\/systemone$/i.test(s) || /\/decisions$/i.test(s)) return s;
    if (/\/v1$/i.test(s)) return s + '/systemone';
    return s;
  }

  function callDecision(config, state, questions, cb) {
    var url = systemOneUrl(config.endpoint);
    var headers = { 'Content-Type': 'application/json' };
    if (config.key) headers['Authorization'] = 'Bearer ' + config.key;
    var timeoutMs = Number(config.timeoutMs) > 0 ? Number(config.timeoutMs) : TIMEOUTS.verifyDecision;
    var payload = { model: config.model, state: state, questions: questions };
    fetchWithTimeout(url, { method: 'POST', headers: headers, body: JSON.stringify(payload) }, timeoutMs, '决策模型请求超时')
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (t) { throw new Error('HTTP ' + res.status + '：' + String(t || '').slice(0, 180)); });
        }
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.answers || typeof data.answers !== 'object') throw new Error('决策模型未返回答案');
        cb(null, data);
      })
      .catch(function (err) { cb(netErrorText(err)); });
  }

  // ---------- 极速验证（Prism 子功能） ----------
  // 只用搜索结果标题与简介、依赖模型自身知识与客观物理规律，快速判定「存疑」；
  // 极速验证自己决定优先级：Decision 模型优先，未配置或失败时退回通用模型（chat completions JSON）。
  // 单页最多 50 条，只是安全上限；正常一页 10 条左右，验证只针对当前显示的这一页
  var QUICK_VERIFY_MAX = 50;
  var QUICK_VERIFY_TITLE_CAP = 160;
  var QUICK_VERIFY_SNIPPET_CAP = 280;
  var QUICK_VERIFY_THRESHOLD = 0.5;
  var QUICK_VERIFY_RULES = [
    '只依据你自身的知识、客观物理规律、数学与基本常识判断；不联网、不检索，也不假设存在未提供的外部证据。',
    '仅当该结果的核心陈述在物理上不可能，或明显违背不可动摇的公认事实时，才判定为「存疑」（例如宣称「发热量为 0 的芯片」）。',
    '拿不准、信息不足、存在合理解释、只是观点/预测/主观评价或营销话术时，一律不判定为存疑。',
    '相对性、比较性、性能倍数类宣传（例如「相对友商性能提升 500%」）即使夸张，也不据此判为存疑。',
    '只判断给出的标题和简介本身，不要因为标题夸张就判为存疑，也不要引用外部链接内容。'
  ];

  function quickVerifySystemPrompt() {
    return [
      '你是「极速验证」：只凭自身已有知识、按客观物理规律与公认常识，快速判断搜索结果是否明显失实。',
      '严格只输出一个 JSON 对象，不要输出 Markdown 代码块，不要输出解释文字。',
      'JSON 格式：{"suspect":[序号,...]}（序号从 0 开始，列出判定为「存疑」的结果；没有则输出 {"suspect":[]}）。',
      '判定规则：',
      '1. ' + QUICK_VERIFY_RULES[0],
      '2. ' + QUICK_VERIFY_RULES[1],
      '3. ' + QUICK_VERIFY_RULES[2],
      '4. ' + QUICK_VERIFY_RULES[3],
      '5. ' + QUICK_VERIFY_RULES[4]
    ].join('\n');
  }

  function quickVerifyItemText(it, i) {
    var title = smartTruncate(String(it.title || '').replace(/\s+/g, ' ').trim(), QUICK_VERIFY_TITLE_CAP);
    var snippet = smartTruncate(String(it.snippet || '').replace(/\s+/g, ' ').trim(), QUICK_VERIFY_SNIPPET_CAP);
    return { number: i, title: title, snippet: snippet || '（无简介）' };
  }

  function quickVerifyUserPrompt(items) {
    var lines = items.map(function (it, i) {
      var o = quickVerifyItemText(it, i);
      return '[' + o.number + '] 标题：' + o.title + '\n简介：' + o.snippet;
    });
    return ['搜索结果列表（编号从 0 开始）：', '', lines.join('\n\n'), '', '请输出对以上结果的「极速验证」JSON。'].join('\n');
  }

  function quickVerifyDecisionState(items) {
    return {
      task: '极速验证：快速判断搜索结果是否明显违背客观物理规律或不可动摇的公认常识',
      rules: QUICK_VERIFY_RULES,
      results: items.map(function (it, i) {
        var o = quickVerifyItemText(it, i);
        return { index: o.number, title: o.title, snippet: o.snippet };
      })
    };
  }

  function quickVerifyDecisionQuestions(items) {
    var q = {};
    items.forEach(function (it, i) {
      q['r' + i] = {
        type: 'noul',
        instructions: '第 [' + i + '] 条搜索结果是否应标记为「存疑」？只有明显违背客观物理规律或不可动摇的公认常识时才为 true；夸张宣传、比较性说法、主观评价或拿不准的内容一律为 false。'
      };
    });
    return q;
  }

  function parseDecisionVerdicts(data, count) {
    var ans = data && data.answers;
    if (!ans || typeof ans !== 'object') return null;
    var out = [];
    for (var i = 0; i < count; i++) {
      var a = ans['r' + i];
      if (!a || typeof a !== 'object') return null;
      var p = null;
      if (typeof a.noul === 'number') p = a.noul;
      else if (typeof a.yes === 'number') p = a.yes;
      else if (typeof a.probability === 'number') p = a.probability;
      else if (a.choice !== undefined) {
        if (a.choice === 'suspect' || a.choice === 'true' || a.choice === 'yes') p = typeof a.confidence === 'number' ? a.confidence : 1;
        else p = 0;
      }
      if (typeof p !== 'number' || isNaN(p)) return null;
      if (p >= QUICK_VERIFY_THRESHOLD) out.push(i);
    }
    return out;
  }

  function parseVerifyVerdicts(raw, count) {
    var text = String(raw || '').trim();
    var obj = extractJson(raw);
    var list = null;
    if (obj && Array.isArray(obj.suspect)) list = obj.suspect;
    else if (Array.isArray(obj)) list = obj;
    else if (obj && Array.isArray(obj.results)) {
      list = [];
      obj.results.forEach(function (r) {
        if (!r || typeof r !== 'object') return;
        var bad = r.suspect === true || r.suspect === 1 || r.verdict === '存疑' || r.verdict === 'suspect' || r.verdict === 'false' || r.verdict === '假';
        var idx = typeof r.index === 'number' ? r.index : (typeof r.i === 'number' ? r.i : (typeof r.id === 'number' ? r.id : NaN));
        if (bad && isFinite(idx)) list.push(idx);
      });
    }
    if (!list) {
      var m = text.match(/\[[\s\S]*\]/);
      if (m) { try { var arr = JSON.parse(m[0]); if (Array.isArray(arr)) list = arr; } catch (e) {} }
    }
    if (!list) return null;
    var out = [];
    list.forEach(function (n) {
      if (typeof n === 'string' && /^\d+$/.test(n.trim())) n = parseInt(n.trim(), 10);
      if (typeof n === 'number' && Math.floor(n) === n && n >= 0 && n < count && out.indexOf(n) < 0) out.push(n);
    });
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  function verifyModelCandidates(cfg) {
    var out = [];
    var d = cfg && cfg.decision;
    if (d && DECISION_PROVIDERS[d.provider] && d.endpoint && d.model
        && (d.key || keyOptionalEndpoint(d.endpoint, d.provider))) {
      out.push({
        source: 'decision',
        kind: 'decision',
        config: { provider: d.provider, endpoint: d.endpoint, model: d.model, key: d.key || '', timeoutMs: TIMEOUTS.verifyDecision }
      });
    }
    if (cfg && !modelConfigProblem(cfg)) {
      out.push({
        source: 'model',
        kind: 'chat',
        config: { provider: cfg.provider, endpoint: cfg.endpoint, model: cfg.model, key: cfg.key || '', timeoutMs: TIMEOUTS.verifyModel }
      });
    }
    return out;
  }

  function runQuickVerify(cfg, items, callFn, decisionFn, done) {
    var candidates = verifyModelCandidates(cfg);
    if (!candidates.length) { done('请先在设置中配置通用模型'); return; }
    var chatMessages = null;
    var decState = null;
    var decQuestions = null;
    var idx = 0;
    var lastErr = '极速验证失败';
    function next() {
      if (idx >= candidates.length) { done(lastErr); return; }
      var cand = candidates[idx++];
      if (cand.kind === 'decision') {
        if (!decState) {
          decState = quickVerifyDecisionState(items);
          decQuestions = quickVerifyDecisionQuestions(items);
        }
        decisionFn(cand.config, decState, decQuestions, function (err, data) {
          if (err) { lastErr = err; next(); return; }
          var suspects = parseDecisionVerdicts(data, items.length);
          if (!suspects) { lastErr = '决策模型返回格式无法解析'; next(); return; }
          done(null, { suspects: suspects, source: 'decision', provider: cand.config.provider, model: cand.config.model });
        });
      } else {
        if (!chatMessages) {
          chatMessages = [
            { role: 'system', content: quickVerifySystemPrompt() },
            { role: 'user', content: quickVerifyUserPrompt(items) }
          ];
        }
        callFn(cand.config, chatMessages, function (err, text) {
          if (err) { lastErr = err; next(); return; }
          var suspects = parseVerifyVerdicts(text, items.length);
          if (!suspects) { lastErr = '验证结果无法解析'; next(); return; }
          done(null, { suspects: suspects, source: 'model', provider: cand.config.provider, model: cand.config.model });
        });
      }
    }
    next();
  }

  // 只接受本扩展自己的页面与内容脚本；没有声明外部消息通道，这里是纵深防御
  function trustedSender(sender) {
    if (!sender || !sender.id || sender.id !== chrome.runtime.id) return false;
    return true;
  }
  /* 带自定义端点 / 凭据的消息（测试连接、拉模型、抓取测试）只允许扩展页面发起：
     内容脚本即使被页面脚本影响，也不能借这些消息让后台向任意地址带 Key 发请求 */
  function trustedPage(sender) {
    return trustedSender(sender) && !sender.tab;
  }

  // 来源条目在边界统一成 {title,url,snippet}：缺字段 / null 不抛错，URL 只留 http(s)；条数与索引保持不变
  function safeSourceUrl(raw) {
    var s = String(raw || '').trim();
    if (!s) return '';
    try {
      var u = new URL(s);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch (e) { return ''; }
  }
  function normalizeSources(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 10).map(function (it) {
      it = it && typeof it === 'object' ? it : {};
      return {
        title: String(it.title || '').slice(0, 200),
        url: safeSourceUrl(it.url),
        snippet: String(it.snippet || '').slice(0, 400)
      };
    });
  }

  // 内容脚本只需要的最小开关，不回传密钥或完整配置
  function contentExtConfig(cfg) {
    cfg = cfg || {};
    return { edgeStoreInject: cfg.edgeStoreInject !== false };
  }

  /* 配置与密钥只允许扩展可信上下文（后台 / 设置页 / 弹窗）直接读；
     内容脚本改为经 prism:getConfig / ext:getConfig 取所需的开关布尔值。
     锁定失败不静默：记录原因（内容脚本本身不访问 chrome.storage，仍有多层隔离） */
  function lockStorageForTrustedContexts() {
    try {
      if (!(chrome.storage && chrome.storage.local && typeof chrome.storage.local.setAccessLevel === 'function')) {
        console.warn('[Overseas] storage.local.setAccessLevel 不可用，跳过存储访问级别锁定');
        return;
      }
      var p = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
      if (p && typeof p.then === 'function') {
        p.then(function () {}, function (e) {
          console.warn('[Overseas] 锁定 storage.local 访问级别失败：' + (e && e.message ? e.message : e));
        });
      }
    } catch (e) {
      console.warn('[Overseas] 锁定 storage.local 访问级别异常：' + (e && e.message ? e.message : e));
    }
  }
  lockStorageForTrustedContexts();

  /* 配置变更：后台推给各标签页的内容脚本（内容脚本不再监听 storage）。
     extSearchConfig → Edge 商店注入开关；
     prismConfig / prismDeepConfig → 设置页（独立标签页）改功能开关后，已打开的搜索结果页也能即时重渲染 */
  try {
    if (chrome.storage && chrome.storage.onChanged && chrome.storage.onChanged.addListener) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'local' || !changes) return;
        var hasExt = !!changes.extSearchConfig;
        var hasPrism = !!(changes.prismConfig || changes.prismDeepConfig);
        if (!hasExt && !hasPrism) return;
        var cfg = hasExt ? contentExtConfig(changes.extSearchConfig.newValue) : null;
        try {
          if (!chrome.tabs || !chrome.tabs.query) return;
          chrome.tabs.query({}, function (tabs) {
            (tabs || []).forEach(function (t) {
              if (!t || t.id == null) return;
              try {
                if (hasExt) {
                  chrome.tabs.sendMessage(t.id, { type: 'ext:configChanged', config: cfg }, function () {
                    void chrome.runtime.lastError;
                  });
                }
                if (hasPrism) {
                  chrome.tabs.sendMessage(t.id, { type: 'prism:configChanged' }, function () {
                    void chrome.runtime.lastError;
                  });
                }
              } catch (e) {}
            });
          });
        } catch (e) {}
      });
    }
  } catch (e) {}

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return;
    if (!trustedSender(sender)) return;

    if (msg.type === 'prism:getConfig') {
      chrome.storage.local.get(['prismConfig'], function (res) {
        var cfg = (res && res.prismConfig) || {};
        sendResponse({ enabled: !!cfg.enabled, qvEnabled: cfg.qvEnabled !== false, dedupeEnabled: cfg.dedupeEnabled !== false });
      });
      return true;
    }

    if (msg.type === 'decision:test') {
      if (!trustedPage(sender)) return;
      var dc = Object.assign({}, DECISION_DEFAULTS, msg.config || {});
      var dProblem = !dc.endpoint ? '未填 API 地址' : (!dc.model ? '未填模型名称' : (!dc.key && !keyOptionalEndpoint(dc.endpoint, dc.provider) ? '未填 API Key' : ''));
      if (dProblem) { sendResponse({ ok: false, error: dProblem }); return; }
      callDecision({ provider: dc.provider, endpoint: dc.endpoint, model: dc.model, key: dc.key || '', timeoutMs: TIMEOUTS.verifyDecision },
        { task: '连接测试' },
        { ping: { type: 'noul', instructions: '这是一个连接测试，请回答 true。' } },
        function (err, data) {
          if (err) { sendResponse({ ok: false, error: err }); return; }
          var a = data && data.answers && data.answers.ping;
          var p = a && typeof a.noul === 'number' ? a.noul : null;
          sendResponse({ ok: true, sample: p === null ? '决策模型已响应' : ('noul=' + p.toFixed(2)) });
        });
      return true;
    }

    if (msg.type === 'ext:getConfig') {
      chrome.storage.local.get(['extSearchConfig'], function (res) {
        sendResponse(contentExtConfig(res && res.extSearchConfig));
      });
      return true;
    }

    if (msg.type === 'ai:listModels') {
      if (!trustedPage(sender)) return;
      var lc = Object.assign({}, AI_DEFAULTS, msg.config || {});
      if (!lc.endpoint) { sendResponse({ ok: false, error: '未填 API 地址' }); return; }
      if (!lc.key && !keyOptionalEndpoint(lc.endpoint, lc.provider)) { sendResponse({ ok: false, error: '未填 API Key' }); return; }
      listModels(lc, function (err, ids) {
        if (err) { sendResponse({ ok: false, error: err }); return; }
        sendResponse({ ok: true, models: ids });
      });
      return true;
    }

    if (msg.type === 'prism:test') {
      if (!trustedPage(sender)) return;
      var cfg = Object.assign({}, AI_DEFAULTS, msg.config || {});
      var cfgProblem = modelConfigProblem(cfg);
      if (cfgProblem) { sendResponse({ ok: false, error: cfgProblem }); return; }
      callModel(cfg, [
        { role: 'user', content: '请只回复 OK 两个字母。' }
      ], function (err, text) {
        if (err) { sendResponse({ ok: false, error: err }); return; }
        sendResponse({ ok: true, sample: String(text).replace(/\s+/g, ' ').trim().slice(0, 40) });
      });
      return true;
    }

    // 抓取服务的连通性测试：抓一个固定页面，验证端点与凭据（按一次成功调用计费）
    if (msg.type === 'prism:testFetch') {
      if (!trustedPage(sender)) return;
      var testProvider = msg.provider === 'anysearch' ? 'anysearch' : 'deepseek';
      var testKey = typeof msg.key === 'string' ? msg.key.trim() : '';
      if (testProvider === 'deepseek' && !testKey) {
        sendResponse({ ok: false, error: '请先填写 API Key' });
        return;
      }
      var testCfg = { deepEnabled: true, fetchProvider: testProvider, keys: {} };
      testCfg.keys[testProvider] = { fetch: testKey };
      callFetch(testCfg, 'https://example.com', function (err, content) {
        if (err) { sendResponse({ ok: false, error: err }); return; }
        sendResponse({ ok: true, sample: String(content || '').slice(0, 40) });
      });
      return true;
    }

    if (msg.type === 'prism:quickVerify') {
      getConfig(function (cfg) {
        // 极速验证是独立功能，不依赖 AI 概览开关
        if (cfg.qvEnabled === false) { sendResponse({ ok: false, error: 'disabled' }); return; }
        var items = Array.isArray(msg.items) ? msg.items.slice(0, QUICK_VERIFY_MAX).map(function (it) {
          it = it && typeof it === 'object' ? it : {};
          return { title: String(it.title || '').slice(0, 200), snippet: String(it.snippet || '').slice(0, 400) };
        }) : [];
        if (!items.length) { sendResponse({ ok: false, error: '没有可验证的结果' }); return; }
        runQuickVerify(cfg, items, callModel, callDecision, function (err, out) {
          if (err) { sendResponse({ ok: false, error: err }); return; }
          sendResponse({ ok: true, suspects: out.suspects, source: out.source, provider: out.provider, model: out.model });
        });
      });
      return true;
    }

    if (msg.type === 'prism:generate') {
      getConfig(function (cfg) {
        if (!cfg.enabled) { sendResponse({ ok: false, error: 'disabled' }); return; }
        var problem = modelConfigProblem(cfg);
        if (problem) { sendResponse({ ok: false, error: '请先在设置中配置通用模型' }); return; }
        var query = String(msg.query || '').trim();
        var sources = normalizeSources(msg.sources);
        if (!query) { sendResponse({ ok: false, error: '未获取查询词' }); return; }
        // 用户语言（Bing 搜索设置，content 端检测）：标签与显示名在边界统一校验
        var lang = normalizeLang(msg.lang);

        deepFetchSources(cfg, sources, function (sources2, deepCount, deepNote) {
          generateOverview(cfg, query, sources2, callModel, function (err, answer, meta) {
            if (err) { sendResponse({ ok: false, error: err }); return; }
            sendResponse({
              ok: true,
              answer: answer,
              attempts: meta.attempts,
              deep: deepCount,
              deepNote: deepNote
            });
          }, lang);
        });
      });
      return true;
    }
  });

  // 供测试使用的纯函数出口（service worker 环境下挂到全局不会冲突）
  if (typeof globalThis !== 'undefined') {
    globalThis.__prism = {
      AI_DEFAULTS: AI_DEFAULTS,
      DECISION_DEFAULTS: DECISION_DEFAULTS,
      DECISION_PROVIDERS: DECISION_PROVIDERS,
      QUICK_VERIFY_MAX: QUICK_VERIFY_MAX,
      QUICK_VERIFY_THRESHOLD: QUICK_VERIFY_THRESHOLD,
      netErrorText: netErrorText,
      systemOneUrl: systemOneUrl,
      callDecision: callDecision,
      quickVerifySystemPrompt: quickVerifySystemPrompt,
      quickVerifyUserPrompt: quickVerifyUserPrompt,
      quickVerifyDecisionState: quickVerifyDecisionState,
      quickVerifyDecisionQuestions: quickVerifyDecisionQuestions,
      parseDecisionVerdicts: parseDecisionVerdicts,
      parseVerifyVerdicts: parseVerifyVerdicts,
      verifyModelCandidates: verifyModelCandidates,
      runQuickVerify: runQuickVerify,
      apiKind: apiKind,
      fetchProviderOf: fetchProviderOf,
      fetchKeyOf: fetchKeyOf,
      fetchContent: fetchContent,
      FETCH_PROVIDERS: FETCH_PROVIDERS,
      modelsUrl: modelsUrl,
      chatText: chatText,
      responsesText: responsesText,
      responsesPayload: responsesPayload,
      BASE_DEFAULTS: BASE_DEFAULTS,
      DEEP_DEFAULTS: DEEP_DEFAULTS,
      normalizeConfig: normalizeConfig,
      getConfig: getConfig,
      systemPrompt: systemPrompt,
      languageRule: languageRule,
      normalizeLangTag: normalizeLangTag,
      langNameOf: langNameOf,
      normalizeLang: normalizeLang,
      safeSourceUrl: safeSourceUrl,
      normalizeSources: normalizeSources,
      trustedSender: trustedSender,
      trustedPage: trustedPage,
      userPrompt: userPrompt,
      buildUserPrompt: buildUserPrompt,
      smartTruncate: smartTruncate,
      extractJson: extractJson,
      validateAnswer: validateAnswer,
      retryFeedback: retryFeedback,
      generateOverview: generateOverview,
      parseAnswer: parseAnswer,
      normalizeEndpoint: normalizeEndpoint,
      dedupe: OverseasDedupe,
      selectDiverse: selectDiverse,
      callFetch: callFetch,
      deepFetchSources: deepFetchSources,
      fetchWithTimeout: fetchWithTimeout,
      TIMEOUTS: TIMEOUTS,
      keyOptionalEndpoint: keyOptionalEndpoint,
      modelConfigProblem: modelConfigProblem,
      listModels: listModels,
      callModel: callModel
    };
  }
})();
