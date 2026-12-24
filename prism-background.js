/* Prism — 后台请求层（BYOK）
 * 职责：读取本地配置、构造 prompt、调用 OpenAI 兼容接口、解析结果。
 * 密钥只在后台读取，content script 不接触。 */
(function () {
  'use strict';

  // 密钥表与服务商定义（providerKeys）在 keys.js；读取侧只通过它取 Key
  try {
    if (typeof OverseasKeys === 'undefined' && typeof importScripts === 'function') importScripts('keys.js');
  } catch (e) { /* 存储/脚本不可用时读取侧会按未配置处理 */ }

  // 配置分四层存储，边界对应信息架构里的「顶级项」：
  //   providerKeys    —— 密钥表，按「服务商 × 功能」分格；功能之间不共用、不借用。
  //   aiConfig        —— 全局模型接口（供应商/地址/模型）。**所有** AI 功能共用，
  //                      以后新增的 AI 功能直接读它，不要再各自复制一份模型配置。
  //   prismConfig     —— Prism 这个功能自己的开关与生成参数。
  //   prismDeepConfig —— Prism 的联网抓取服务（独立外部依赖，换搜索服务只动这里）。
  var AI_DEFAULTS = {
    // 默认供应商 DeepSeek：用户填 Key 即可用
    provider: 'deepseek',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    key: '',
    model: 'deepseek-flash'
  };
  var BASE_DEFAULTS = {
    enabled: false,
    maxPoints: 6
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
    fetchProvider: 'deepseek',
    deepCount: 3
  };
  var AI_KEYS = ['provider', 'endpoint', 'key', 'model'];
  var BASE_KEYS = ['enabled', 'maxPoints'];
  var DEEP_KEYS = ['deepEnabled', 'fetchProvider', 'fetchKey', 'anysearchKey', 'deepCount'];
  // 请求时限（毫秒）：没有上限时，按钮禁用态与卡片的加载态会无限等待
  var TIMEOUTS = { model: 45000, models: 15000 };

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
    if (provider === 'lmstudio') return true;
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

  // 归一化：分离读取 + 旧版扁平 prismConfig 一次性迁移。
  // v5.2.7 及以前的 prismConfig 里混着模型字段，这里搬到 aiConfig，persist 非空时回写。
  function normalizeConfig(snapshot, persist) {
    var legacy = snapshot.prismConfig || {};
    var hasLegacyAI = AI_KEYS.some(function (k) { return legacy[k] !== undefined; });
    var hasLegacyDeep = DEEP_KEYS.some(function (k) { return legacy[k] !== undefined; });
    var keys = OverseasKeys.migrate(snapshot);

    var ai = Object.assign({}, AI_DEFAULTS, pick(legacy, AI_KEYS), snapshot.aiConfig || {});
    // 模型 Key 只从密钥表的 model 格取，不落回 aiConfig.key
    ai.key = OverseasKeys.get(keys.table, 'model', ai.provider);
    var base = Object.assign({}, BASE_DEFAULTS, pick(legacy, BASE_KEYS));

    var deep;
    if (snapshot.prismDeepConfig) {
      deep = Object.assign({}, DEEP_DEFAULTS, snapshot.prismDeepConfig);
    } else if (hasLegacyDeep) {
      deep = Object.assign({}, DEEP_DEFAULTS, pick(legacy, DEEP_KEYS));
    } else {
      deep = Object.assign({}, DEEP_DEFAULTS);
    }
    // 抓取 Key 不在功能配置里出现，只在密钥表的 fetch 格
    delete deep.fetchKey;
    delete deep.anysearchKey;

    if (persist && (hasLegacyAI || hasLegacyDeep || keys.seeded)) {
      var toWrite = { prismConfig: base, providerKeys: keys.table };
      toWrite.aiConfig = pick(ai, ['provider', 'endpoint', 'model']);
      if (snapshot.prismDeepConfig !== undefined || hasLegacyDeep) {
        toWrite.prismDeepConfig = pick(deep, ['deepEnabled', 'fetchProvider', 'deepCount']);
      }
      persist(toWrite);
    }
    // 合并返回：调用方仍按扁平字段读（cfg.model / cfg.deepEnabled …），无需改动
    return Object.assign({}, ai, base, deep, { keys: keys.table });
  }

  // v5.3.2 之前存储键叫 siConfig / siDeepConfig（功能旧名 Search Intelligence）。
  // 这里一次性搬到 prism* 并删掉旧键；读取时仍回退旧键，保证迁移未完成也不会丢配置。
  var LEGACY_KEYS = ['siConfig', 'siDeepConfig'];
  var READ_KEYS = ['aiConfig', 'prismConfig', 'prismDeepConfig', 'providerKeys'].concat(LEGACY_KEYS);

  function withLegacy(res) {
    // 新旧键可能同时存在，且新键可能只是部分字段；逐字段合并才能让各读取端一致。
    if (res.prismConfig !== undefined || res.siConfig !== undefined) {
      res.prismConfig = Object.assign({}, res.siConfig || {}, res.prismConfig || {});
    }
    if (res.prismDeepConfig !== undefined || res.siDeepConfig !== undefined) {
      res.prismDeepConfig = Object.assign({}, res.siDeepConfig || {}, res.prismDeepConfig || {});
    }
    return res;
  }

  var migrating = null;
  function migrateStorage() {
    // 同一时刻只跑一次：后台被事件反复唤醒时，多次并发迁移会重复写入
    if (migrating) return migrating;
    migrating = new Promise(function (done) {
      function finish(ok) { migrating = null; done(ok); }
      chrome.storage.local.get(READ_KEYS, function (res) {
        if (chrome.runtime.lastError) { finish(false); return; }
        var upd = {};
        if (res.siConfig !== undefined) {
          upd.prismConfig = Object.assign({}, res.siConfig, res.prismConfig || {});
        }
        if (res.siDeepConfig !== undefined) {
          upd.prismDeepConfig = Object.assign({}, res.siDeepConfig, res.prismDeepConfig || {});
        }
        if (!Object.keys(upd).length) { finish(true); return; }
        chrome.storage.local.set(upd, function () {
          // 写入失败时保留旧键，下一轮启动仍可恢复，不能先删唯一副本。
          if (chrome.runtime.lastError) { finish(false); return; }
          chrome.storage.local.remove(LEGACY_KEYS, function () { finish(!chrome.runtime.lastError); });
        });
      });
    });
    return migrating;
  }

  function getConfig(cb) {
    chrome.storage.local.get(READ_KEYS, function (res) {
      cb(normalizeConfig(withLegacy(res || {}), function (toWrite) {
        chrome.storage.local.set(toWrite, function () { void chrome.runtime.lastError; });
      }));
    });
  }

  // service worker 启动即迁移，早于任何一次生成请求
  try {
    var migration = migrateStorage();
    if (migration && migration.catch) migration.catch(function () {});
  } catch (e) { /* 存储不可用时静默，读取侧仍有回退 */ }

  // 用户语言指令：来自 Bing 搜索设置（content 端检测，经 prism:generate 传入）。
  // 措辞原则（用户明确要求慎重，避免误杀/强行转换）：
  //  - 默认用用户语言，但明确「不是强行翻译」；
  //  - 专有名词/术语/代码/命令/URL/引用保留原文；
  //  - 内容本身更适合其他语言时允许切换；
  //  - 清晰准确 > 语言一致。
  function languageRule(lang) {
    var name = lang && lang.name ? String(lang.name) : '';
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
    var langLine = (lang && lang.name)
      ? '请默认用用户的搜索语言「' + lang.name + '」输出全部内容；专有名词、术语、代码等保留原文，不要强行翻译。'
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
    s = s.replace(/\/(chat\/completions|responses)$/i, '');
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
  // 目标：从 ≤10 条来源里挑出「差异较大」的 n 条，全程纯内存计算，无网络请求。
  // 三道规则，由粗到细：
  //   1) 域名去重——同一站点只留最早出现的一条（域名是最大的差异信号）；
  //   2) 近似重复剔除——标题+摘要归一化后取字符 3-gram shingle 集合，
  //      与任一已保留条目的 Jaccard 相似度 > 0.5 视为重复转载，丢弃；
  //   3) 贪心最大-最小差异——候选多于 n 时，每步选与已选集合平均距离最大的那条。
  function shingleSet(text, k) {
    var t = String(text || '').toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]+/g, '');
    var set = {};
    if (t.length < k) { if (t) set[t] = 1; return set; }
    for (var i = 0; i + k <= t.length; i++) set[t.slice(i, i + k)] = 1;
    return set;
  }

  function jaccard(a, b) {
    var inter = 0, na = 0, nb = 0, key;
    for (key in a) { na++; if (b[key]) inter++; }
    for (key in b) nb++;
    return (na + nb === 0) ? 0 : inter / (na + nb - inter);
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url; }
  }

  function selectDiverse(sources, n) {
    var k = 3; // shingle 长度：中英文通吃的最小判别粒度
    var sims = sources.map(function (s) {
      return shingleSet(String(s.title || '') + String(s.snippet || ''), k);
    });

    // 规则 1：域名去重（保序取首个）
    var seenHost = {};
    var kept = [];
    for (var i = 0; i < sources.length; i++) {
      var h = hostOf(sources[i].url);
      if (seenHost[h]) continue;
      seenHost[h] = 1;
      kept.push(i);
    }

    // 规则 2：近似重复剔除（与任一已保留条目 Jaccard > 0.5 即丢弃）
    var pool = [];
    for (var j = 0; j < kept.length; j++) {
      var dup = false;
      for (var m = 0; m < pool.length; m++) {
        if (jaccard(sims[kept[j]], sims[pool[m]]) > 0.5) { dup = true; break; }
      }
      if (!dup) pool.push(kept[j]);
    }

    // 规则 3：贪心最大-最小差异（选平均 Jaccard 距离最大的）
    var picked = [];
    if (pool.length > n) {
      picked.push(pool.shift());
      while (picked.length < n && pool.length) {
        var best = 0, bestDist = -1;
        for (var c = 0; c < pool.length; c++) {
          var sum = 0;
          for (var p = 0; p < picked.length; p++) {
            sum += 1 - jaccard(sims[pool[c]], sims[picked[p]]);
          }
          var dist = sum / picked.length;
          if (dist > bestDist) { bestDist = dist; best = c; }
        }
        picked.push(pool.splice(best, 1)[0]);
      }
    } else {
      picked = pool;
    }

    // 注意：不做凑数回填——差异选源的语义是「有几条差异页就抓几条」，
    // 把规则 1/2 剔除的重复页塞回去违背选源初衷；不足时 deepCount 相应减少。
    return picked;
  }

  // ---------- Fetch API：抓取单页正文 ----------
  // DeepSeek /v1/tools/fetch：服务端抓网页返回 Markdown，计费按成功调用次数。
  // 抓取供应商：未知值一律回落 deepseek，避免旧配置炸掉
  function fetchProviderOf(cfg) {
    var k = String((cfg && cfg.fetchProvider) || '');
    return FETCH_PROVIDERS[k] ? k : 'deepseek';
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
      var msg = err && err.message ? err.message : String(err);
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

  function callModel(config, messages, cb) {
    var kind = apiKind(config.endpoint);
    var payload = kind === 'responses'
      ? responsesPayload(config, messages)
      : { model: config.model, messages: messages, temperature: 0.2, stream: false };
    var headers = { 'Content-Type': 'application/json' };
    if (config.key) headers['Authorization'] = 'Bearer ' + config.key;

    fetchWithTimeout(normalizeEndpoint(config.endpoint), {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload)
    }, TIMEOUTS.model, '模型请求超时').then(function (res) {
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
      cb(err && err.message ? err.message : String(err));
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
        cb(err && err.message ? err.message : String(err));
      });
  }

  // 只接受本扩展自己的页面与内容脚本；没有声明外部消息通道，这里是纵深防御
  function trustedSender(sender) {
    if (!sender || !sender.id || sender.id !== chrome.runtime.id) return false;
    return true;
  }

  // 内容脚本只需要的最小开关，不回传密钥或完整配置
  function contentExtConfig(cfg) {
    cfg = cfg || {};
    return { edgeStoreInject: cfg.edgeStoreInject !== false };
  }

  /* 配置与密钥只允许扩展可信上下文（后台 / 设置页 / 弹窗）直接读；
     内容脚本改为经 prism:getConfig / ext:getConfig 取所需的开关布尔值 */
  try {
    if (chrome.storage && chrome.storage.local && typeof chrome.storage.local.setAccessLevel === 'function') {
      var lockP = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
      if (lockP && typeof lockP.catch === 'function') lockP.catch(function () {});
    }
  } catch (e) {}

  /* 扩展搜索开关变更：后台推给各标签页的内容脚本（内容脚本不再监听 storage） */
  try {
    if (chrome.storage && chrome.storage.onChanged && chrome.storage.onChanged.addListener) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'local' || !changes || !changes.extSearchConfig) return;
        var cfg = contentExtConfig(changes.extSearchConfig.newValue);
        try {
          if (!chrome.tabs || !chrome.tabs.query) return;
          chrome.tabs.query({}, function (tabs) {
            (tabs || []).forEach(function (t) {
              if (!t || t.id == null) return;
              try {
                chrome.tabs.sendMessage(t.id, { type: 'ext:configChanged', config: cfg }, function () {
                  void chrome.runtime.lastError;
                });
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
      chrome.storage.local.get(['prismConfig', 'siConfig'], function (res) {
        var cfg = Object.assign({}, (res && res.siConfig) || {}, (res && res.prismConfig) || {});
        sendResponse({ enabled: !!cfg.enabled });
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

    if (msg.type === 'prism:generate') {
      getConfig(function (cfg) {
        if (!cfg.enabled) { sendResponse({ ok: false, error: 'disabled' }); return; }
        var problem = modelConfigProblem(cfg);
        if (problem) { sendResponse({ ok: false, error: '请先在设置中配置模型接口' }); return; }
        var query = String(msg.query || '').trim();
        var sources = Array.isArray(msg.sources) ? msg.sources.slice(0, 10) : [];
        if (!query) { sendResponse({ ok: false, error: '未获取查询词' }); return; }
        // 用户语言（Bing 搜索设置，content 端检测）：只透传 tag/name，防脏数据
        var lang = (msg.lang && msg.lang.name)
          ? { tag: String(msg.lang.tag || ''), name: String(msg.lang.name).slice(0, 40) }
          : null;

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
      withLegacy: withLegacy,
      migrateStorage: migrateStorage,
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
      userPrompt: userPrompt,
      buildUserPrompt: buildUserPrompt,
      smartTruncate: smartTruncate,
      extractJson: extractJson,
      validateAnswer: validateAnswer,
      retryFeedback: retryFeedback,
      generateOverview: generateOverview,
      parseAnswer: parseAnswer,
      normalizeEndpoint: normalizeEndpoint,
      shingleSet: shingleSet,
      jaccard: jaccard,
      hostOf: hostOf,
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
