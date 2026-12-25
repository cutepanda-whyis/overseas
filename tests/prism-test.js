/* Prism — 纯函数测试（Node 直接运行）
 * 用桩替换 chrome.* 后加载 prism-background.js，经 globalThis.__prism 取内部函数。
 * 统一管线（MiniAgent 校验重试循环 + DeepGlean差异选源）。运行：node tests/prism-test.js */
'use strict';

global.chrome = {
  runtime: {
    onMessage: { addListener: function () {} },
    sendMessage: function (msg, cb) { if (cb) cb({}); }
  },
  storage: { local: { get: function (k, cb) { cb({}); }, set: function (o, cb) { if (cb) cb(); } } }
};

require('../keys.js');
require('../prism-background.js');
var prism = globalThis.__prism;
var keys = globalThis.OverseasKeys;
if (!prism) { console.error('FATAL: __prism 未导出'); process.exit(1); }

var pass = 0, fail = 0, asyncPending = 0, finished = false;
function settle() {
  if (finished || asyncPending > 0) return;
  finished = true;
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}
function t(name, fn) {
  var result;
  try { result = fn(); } catch (e) { fail++; console.log('FAIL  ' + name + '\n      ' + (e && e.message)); return; }
  if (result && typeof result.then === 'function') {
    asyncPending++;
    result.then(function () {
      pass++; console.log('  ok  ' + name);
      if (--asyncPending === 0) settle();
    }).catch(function (e) {
      fail++; console.log('FAIL  ' + name + '\n      ' + (e && e.message));
      if (--asyncPending === 0) settle();
    });
    return;
  }
  pass++;
  console.log('  ok  ' + name);
}
function eq(actual, expected, msg) {
  if (actual !== expected) throw new Error((msg || 'eq') + '：期望 ' + JSON.stringify(expected) + '，实际 ' + JSON.stringify(actual));
}
function ok(cond, msg) {
  if (!cond) throw new Error(msg || '条件不成立');
}

/* ---------- systemPrompt ---------- */
t('systemPrompt 含正文优先规则与语言一致性规则', function () {
  var p = prism.systemPrompt(6);
  ok(p.indexOf('正文') >= 0, '缺少正文规则');
  ok(p.indexOf('CRITICAL') >= 0, '缺少语言一致性规则');
  ok(p.indexOf('最多 6 条') >= 0, '缺少要点数');
});

/* ---------- smartTruncate ---------- */
t('smartTruncate 保头保尾（70/30）', function () {
  var long = Array.from({ length: 200 }, function (_, i) { return '字' + i; }).join('');
  var out = prism.smartTruncate(long, 100);
  ok(out.length < 120, '截断后过长');
  ok(out.indexOf('…') >= 0, '缺少省略标记');
  ok(out.slice(0, 2) === '字0', '未保留头部');
  ok(out.slice(-3) === '199', '未保留尾部');
});

/* ---------- selectDiverse：域名去重 ---------- */
t('selectDiverse 同域名只留一条', function () {
  var src = [
    { title: 'A 主站文章一', url: 'https://a.com/x1', snippet: '内容甲' },
    { title: 'A 主站文章二', url: 'https://a.com/x2', snippet: '内容乙' },
    { title: 'B 站点文章', url: 'https://b.com/y1', snippet: '内容丙' }
  ];
  var picked = prism.selectDiverse(src, 3);
  eq(picked.length, 2, '域名去重后应只剩 2 条');
  ok(picked.indexOf(0) >= 0, '应保留首条');
  ok(picked.indexOf(1) < 0, '同域名第二条应剔除');
});

t('selectDiverse www 前缀视为同一域名', function () {
  var src = [
    { title: '一', url: 'https://www.example.com/a', snippet: 's1' },
    { title: '二', url: 'https://example.com/b', snippet: 's2' }
  ];
  eq(prism.selectDiverse(src, 5).length, 1, 'www 差异应被识别为同站');
});

/* ---------- selectDiverse：近似重复剔除 ---------- */
t('selectDiverse 剔除转载近似重复页（Jaccard>0.5）', function () {
  var body = '深度学习是机器学习的一个分支，它基于人工神经网络进行表示学习，近年来在图像识别与自然语言处理领域取得突破进展';
  var src = [
    { title: '深度学习入门指南', url: 'https://a.com/1', snippet: body },
    { title: '深度学习入门指南（转载）', url: 'https://b.com/1', snippet: body + '。' },
    { title: '量子计算综述', url: 'https://c.com/1', snippet: '量子计算利用量子力学原理进行信息处理，量子比特的叠加态使其在某些问题上远超经典计算机' }
  ];
  var picked = prism.selectDiverse(src, 3);
  eq(picked.length, 2, '转载页应被剔除');
  ok(picked.indexOf(0) >= 0, '保留原始来源');
  ok(picked.indexOf(1) < 0, '剔除转载来源');
  ok(picked.indexOf(2) >= 0, '保留无关来源');
});

/* ---------- selectDiverse：贪心最大差异 ---------- */
t('selectDiverse 贪心挑选差异最大的组合', function () {
  var src = [
    { title: '苹果发布会回顾', url: 'https://a.com', snippet: '苹果公司今日发布新款手机，搭载全新芯片' },
    { title: '苹果发布会之二', url: 'https://b.com', snippet: '苹果新款手机与芯片细节曝光，外观大改' },
    { title: '量子计算进展', url: 'https://c.com', snippet: '量子比特纠错技术突破，量子计算机迈向实用化' },
    { title: '深海生物发现', url: 'https://d.com', snippet: '马里亚纳海沟发现新物种，深海生态系统研究' },
    { title: '古典音乐史', url: 'https://e.com', snippet: '巴洛克时期作曲家的对位法技巧与和声结构' }
  ];
  var picked = prism.selectDiverse(src, 3);
  eq(picked.length, 3, '应选满 3 条');
  ok(picked.indexOf(0) === 0, '首选保序');
  var sims = picked.map(function (i) { return prism.shingleSet(src[i].title + src[i].snippet, 3); });
  for (var i = 0; i < sims.length; i++) {
    for (var j = i + 1; j < sims.length; j++) {
      ok(prism.jaccard(sims[i], sims[j]) <= 0.5, '选中条目两两相似度应不高于 0.5');
    }
  }
});

t('selectDiverse 差异不足时不凑数回填重复页', function () {
  var src = [
    { title: '唯一主题甲', url: 'https://a.com/1', snippet: '甲甲甲' },
    { title: '唯一主题甲重复', url: 'https://a.com/2', snippet: '甲甲甲' }
  ];
  var picked = prism.selectDiverse(src, 3);
  eq(picked.length, 1, '同站且近似重复，只应返回 1 条');
  eq(picked[0], 0, '保留首条');
});

/* ---------- 端点补全 ---------- */
t('normalizeEndpoint 自动补全（模型接口）', function () {
  eq(prism.normalizeEndpoint('http://192.168.1.10:1234/v1'), 'http://192.168.1.10:1234/v1/chat/completions');
  eq(prism.normalizeEndpoint('https://api.openai.com/v1/chat/completions'), 'https://api.openai.com/v1/chat/completions');
  eq(prism.normalizeEndpoint('https://api.openai.com/v1/responses'), 'https://api.openai.com/v1/responses');
});

t('抓取供应商：端点固定，未知值回落 DeepSeek', function () {
  eq(prism.fetchProviderOf({ fetchProvider: 'anysearch' }), 'anysearch', 'AnySearch 识别');
  eq(prism.fetchProviderOf({ fetchProvider: 'deepseek' }), 'deepseek', 'DeepSeek 识别');
  eq(prism.fetchProviderOf({}), 'deepseek', '空配置默认 DeepSeek');
  eq(prism.fetchProviderOf({ fetchProvider: 'whatever' }), 'deepseek', '未知值回落');
  eq(prism.FETCH_PROVIDERS.anysearch.endpoint, 'https://api.anysearch.com/v1/extract', 'AnySearch 端点固定');
  eq(prism.FETCH_PROVIDERS.deepseek.endpoint, 'https://api.deepseek.com/v1/tools/fetch', 'DeepSeek 端点固定');
});

t('抓取鉴权：只读密钥表的 fetch 格，不借用模型 Key', function () {
  eq(prism.fetchKeyOf({ fetchProvider: 'anysearch' }), '', 'AnySearch 无 Key 时为空');
  eq(prism.fetchKeyOf({ fetchProvider: 'anysearch', keys: { anysearch: { fetch: 'ak-1' }, deepseek: { model: 'sk-x' } } }),
    'ak-1', 'AnySearch 用自己的抓取 Key');
  eq(prism.fetchKeyOf({ fetchProvider: 'deepseek', keys: { deepseek: { fetch: 'sk-a', model: 'sk-b' } } }),
    'sk-a', 'DeepSeek 抓取只读 fetch 格');
  eq(prism.fetchKeyOf({ fetchProvider: 'deepseek', keys: { deepseek: { model: 'sk-b' } } }),
    '', '只有模型 Key 时不回退');
  eq(prism.fetchKeyOf({ fetchProvider: 'deepseek', provider: 'deepseek', key: 'sk-b' }),
    '', '扁平字段不再是密钥来源');
});

t('抓取正文解析：两家返回结构不同', function () {
  eq(prism.fetchContent({ content: 'DS' }), 'DS', 'DeepSeek 在顶层');
  eq(prism.fetchContent({ data: { title: 't', content: 'AS' } }), 'AS', 'AnySearch 包在 data 里');
  eq(prism.fetchContent({ data: { markdown: 'MD' } }), 'MD', 'markdown 字段');
  eq(prism.fetchContent({}), '', '空响应返回空串');
});
/* ---------- userPrompt ---------- */
t('userPrompt 含摘要行与正文行', function () {
  var sources = [{ title: 'T', url: 'https://a.com', snippet: '摘要内容', content: '这是网页正文内容'.repeat(50) }];
  var p = prism.userPrompt('查询词', sources, 6);
  ok(p.indexOf('摘要: ') >= 0, '缺摘要行');
  ok(p.indexOf('正文: ') >= 0, '缺正文行');
});
t('userPrompt 无正文时不输出正文行', function () {
  var sources = [{ title: 'T', url: 'https://a.com', snippet: '摘要内容' }];
  var p = prism.userPrompt('q', sources, 6);
  ok(p.indexOf('正文: ') < 0, '不应含正文行');
});
t('userPrompt 正文按固定 2000 字档位截断', function () {
  var sources = [{ title: 'T', url: 'https://a.com', snippet: 's', content: '正文字'.repeat(3000) }];
  var p = prism.userPrompt('q', sources, 6);
  var line = p.split('\n').filter(function (l) { return l.indexOf('正文: ') === 0; })[0];
  ok(line.length < 2100, '正文行应被截断，实际 ' + line.length);
});

/* ---------- extractJson / parseAnswer ---------- */
t('extractJson 剥代码围栏', function () {
  var raw = '```json\n{"intro":"i","points":[{"term":"t","text":"x","sources":[0]}],"usedSources":[0]}\n```';
  var o = prism.extractJson(raw);
  ok(o && o.points.length === 1, '围栏内 JSON 应可解析');
});
t('extractJson 无围栏直接解析', function () {
  var o = prism.extractJson('{"intro":"i","points":[{"term":"t","text":"x","sources":[0]}],"usedSources":[0]}');
  ok(o && o.points.length === 1, '裸 JSON 应可解析');
});
t('parseAnswer 过滤越界来源', function () {
  var raw = '{"intro":"i","points":[{"term":"t","text":"x","sources":[0,99]}],"usedSources":[0]}';
  var a = prism.parseAnswer(raw, 6, 2);
  eq(a.points[0].sources.length, 1, '越界角标应被过滤');
});
t('parseAnswer 纯文本降级', function () {
  var a = prism.parseAnswer('以下是概览：\n- 第一个要点\n- 第二个要点', 6, 2);
  eq(a.points.length, 2, '应拆出两条要点');
  eq(a.points[0].text, '第一个要点', '应剥除列表符');
});

/* ---------- deepFetchSources（stub fetch，云端 Fetch API） ---------- */
t('deepFetchSources 并行抓正文，失败降级不致命', function () {
  return new Promise(function (resolve, reject) {
    var calls = [];
    global.fetch = function (url, opts) {
      calls.push({ url: url, body: opts.body });
      var body = JSON.parse(opts.body);
      if (body.url.indexOf('fail') >= 0) {
        return Promise.resolve({ ok: false, status: 500, text: function () { return Promise.resolve('boom'); } });
      }
      return Promise.resolve({
        ok: true,
        json: function () { return Promise.resolve({ content: '正文内容-' + body.url }); }
      });
    };
    var cfg = {
      deepEnabled: true,
      fetchProvider: 'deepseek',
      deepCount: 2,
      keys: { deepseek: { fetch: 'sk-test' } }
    };
    var sources = [
      { title: 'A 主题', url: 'https://a.com/1', snippet: '甲' },
      { title: 'B 主题', url: 'https://fail.com/1', snippet: '乙' },
      { title: 'C 主题', url: 'https://c.com/1', snippet: '丙' }
    ];
    prism.deepFetchSources(cfg, sources, function (out, count, note) {
      delete global.fetch;
      try {
        eq(calls.length, 2, '应只发起 deepCount 次 fetch');
        ok(calls[0].url === 'https://api.deepseek.com/v1/tools/fetch', '端点应为 fetch API');
        ok(JSON.parse(calls[0].body).url, '请求体应带 url 字段');
        eq(count, 1, '成功页数应为 1');
        ok(note === 'depth failed', '应有失败降级提示（depth failed）');
        var okSrc = out.filter(function (s) { return s.content; });
        eq(okSrc.length, 1, '仅成功来源带正文');
        ok(okSrc[0].content.indexOf('正文内容-') === 0, '正文应来自 fetch 响应');
        resolve();
      } catch (e) { reject(e); }
    });
  });
});

t('deepFetchSources 未启用时直通', function () {
  var sources = [{ title: 'A', url: 'https://a.com', snippet: 's' }];
  var called = false;
  prism.deepFetchSources({ deepEnabled: false }, sources, function (out, count) {
    called = true;
    eq(count, 0);
    ok(!out[0].content, '不应有正文');
  });
  ok(called, '回调应同步完成');
});

/* ---------- generateOverview（统一框架：校验 + 重试） ---------- */
t('generateOverview 合格输出一次调用即过', function () {
  var calls = 0;
  var callFn = function (cfg, messages, cb) {
    calls++;
    cb(null, JSON.stringify({
      intro: '引导',
      points: [{ term: '要点', text: '说明', sources: [0] }],
      usedSources: [0]
    }));
  };
  var cfg = { maxPoints: 6 };
  prism.generateOverview(cfg, '中文查询', [{ title: 'T', url: 'https://a.com', snippet: 's' }], callFn, function (err, answer, meta) {
    if (err) throw new Error('不应出错：' + err);
    eq(calls, 1, '合格输出不应触发重试');
    eq(meta.attempts, 1, 'attempts 应为 1');
    ok(answer.points.length === 1, '应产出要点');
  });
});

/* ---------- validateAnswer ---------- */
t('validateAnswer 合格输出返回 null', function () {
  var raw = '{"intro":"引导","points":[{"term":"要点","text":"说明文字","sources":[0]}],"usedSources":[0]}';
  eq(prism.validateAnswer(raw, 6, 1, '中文查询'), null);
});
t('validateAnswer 检出非法 JSON', function () {
  var p = prism.validateAnswer('不是 JSON 的输出', 6, 1, '中文查询');
  ok(Array.isArray(p) && p.length, '应返回问题数组');
  ok(p[0].indexOf('JSON') >= 0, '应指出 JSON 问题');
});
t('validateAnswer 检出越界来源索引', function () {
  var raw = '{"intro":"i","points":[{"term":"t","text":"x","sources":[0,99]}],"usedSources":[0]}';
  var p = prism.validateAnswer(raw, 6, 2, '中文查询');
  ok(p && p.some(function (s) { return s.indexOf('越界') >= 0; }), '应指出越界');
});
t('validateAnswer 检出英文查询下的中文漂移', function () {
  var raw = '{"intro":"关于该主题","points":[{"term":"要点","text":"中文说明内容","sources":[0]}],"usedSources":[0]}';
  var p = prism.validateAnswer(raw, 6, 1, 'english query about things');
  ok(p && p.some(function (s) { return s.indexOf('英文') >= 0; }), '应指出语言漂移');
});
t('validateAnswer 中文查询下纯英文输出', function () {
  var raw = '{"intro":"Overview","points":[{"term":"point","text":"a text explanation here","sources":[0]}],"usedSources":[0]}';
  var p = prism.validateAnswer(raw, 6, 1, '中文查询');
  ok(p && p.some(function (s) { return s.indexOf('中文') >= 0; }), '应指出非中文输出');
});

/* ---------- retryFeedback ---------- */
t('retryFeedback 生成含问题清单的反馈', function () {
  var fb = prism.retryFeedback(['问题甲', '问题乙']);
  ok(fb.indexOf('问题甲') >= 0 && fb.indexOf('问题乙') >= 0, '反馈应含全部问题');
  ok(fb.indexOf('必须修正') >= 0, '应含修正指令');
});

/* ---------- generateOverview 重试链路 ---------- */
t('generateOverview 校验失败回填重试后成功', function () {
  return new Promise(function (resolve, reject) {
    var calls = 0;
    var callFn = function (cfg, messages, cb) {
      calls++;
      if (calls === 1) {
        cb(null, '不是 JSON 的输出');
      } else {
        var lastUser = messages[messages.length - 1];
        if (lastUser.role !== 'user' || lastUser.content.indexOf('必须修正') < 0) {
          cb(new Error('重试消息未回填'));
          return;
        }
        cb(null, JSON.stringify({
          intro: '引导',
          points: [{ term: '要点', text: '说明', sources: [0] }],
          usedSources: [0]
        }));
      }
    };
    var cfg = { maxPoints: 6 };
    prism.generateOverview(cfg, '中文查询', [{ title: 'T', url: 'https://a.com', snippet: 's' }], callFn, function (err, answer, meta) {
      if (err) { reject(new Error('不应出错：' + err)); return; }
      try {
        eq(calls, 2, '应调用两次');
        eq(meta.attempts, 2, 'attempts 应为 2');
        ok(answer.points.length === 1, '应产出要点');
        resolve();
      } catch (e) { reject(e); }
    });
  });
});

t('generateOverview 两次失败仍尽力解析（降级不报错）', function () {
  var calls = 0;
  var callFn = function (cfg, messages, cb) {
    calls++;
    cb(null, '完全无法解析的自由文本\n- 要点一\n- 要点二');
  };
  var cfg = { maxPoints: 6 };
  prism.generateOverview(cfg, '中文查询', [{ title: 'T', url: 'https://a.com', snippet: 's' }], callFn, function (err, answer, meta) {
    if (err) throw new Error('两次失败应降级而非报错：' + err);
    eq(calls, 2, '应调用两次后停止');
    eq(meta.attempts, 2, 'attempts 应为 2');
    ok(answer.points.length >= 1, '应有降级要点');
  });
});

/* ---------- 密钥表：一个服务商 × 一个功能 = 一格 ---------- */
t('密钥表：按服务商与功能分格，空格不落盘', function () {
  var t0 = keys.normalize({
    deepseek: { model: ' sk-m ', fetch: '', voice: 123 },
    openai: { voice: 'sk-v' },
    'bad id!': { model: 'sk-x' },
    empty: { model: '' }
  });
  eq(t0.deepseek.model, 'sk-m', '值应去空白');
  eq(t0.deepseek.fetch, undefined, '空串不落盘');
  eq(t0.deepseek.voice, undefined, '非字符串不采纳');
  eq(t0.openai.voice, 'sk-v', '另一家单独一格');
  eq(t0['bad id!'], undefined, '非法服务商 id 丢弃');
  eq(t0.empty, undefined, '整行没有值时不保留空对象');
});

t('密钥表：读一格不会读到另一格，也不会读到另一家', function () {
  var table = { deepseek: { model: 'sk-m', fetch: 'sk-f', voice: 'sk-v' }, openai: { model: 'sk-o' } };
  eq(keys.get(table, 'model', 'deepseek'), 'sk-m');
  eq(keys.get(table, 'fetch', 'deepseek'), 'sk-f');
  eq(keys.get(table, 'voice', 'deepseek'), 'sk-v');
  eq(keys.get(table, 'voice', 'openai'), '', '未填的功能为空');
  eq(keys.get(table, 'model', 'anysearch'), '', '未填的服务商为空');
  eq(keys.get(table, 'model', ''), '', '没有服务商时为空');
});

t('密钥表：改一格不改原表，清空后整行消失', function () {
  var base = { deepseek: { model: 'sk-m' } };
  var next = keys.withKey(base, 'voice', 'deepseek', 'sk-v');
  eq(base.deepseek.voice, undefined, '不应修改入参');
  eq(next.deepseek.voice, 'sk-v', '新表带新值');
  var cleared = keys.withKey(next, 'model', 'deepseek', '');
  eq(cleared.deepseek.model, undefined, '清空即删除该格');
  eq(cleared.deepseek.voice, 'sk-v', '同表其它格不受影响');
});

t('迁移：旧版散落的密钥各进各格，同一家的模型与语音互不覆盖', function () {
  var m = keys.migrate({
    aiConfig: { provider: 'deepseek', key: 'sk-model' },
    voiceConfig: { provider: 'deepseek', key: 'sk-voice' },
    prismDeepConfig: { deepEnabled: true, fetchKey: 'sk-fetch', anysearchKey: 'ak' }
  });
  ok(m.seeded, '首次迁移应标记 seeded');
  eq(m.table.deepseek.model, 'sk-model');
  eq(m.table.deepseek.voice, 'sk-voice');
  eq(m.table.deepseek.fetch, 'sk-fetch');
  eq(m.table.anysearch.fetch, 'ak');
});

t('迁移：从未配置过语音时，按默认服务商保留原来的可用状态', function () {
  var m = keys.migrate({ aiConfig: { provider: 'deepseek', key: 'sk-model' } });
  eq(m.table.deepseek.voice, 'sk-model', '默认语音服务也拿到一份副本');
  var n = keys.migrate({ aiConfig: { provider: 'openai', key: 'sk-openai' } });
  eq(n.table.deepseek, undefined, '模型是别家时不凭空给 DeepSeek 配 Key');
});

t('迁移：旧版留空复用模型 Key 的组合，复制一份到对应格，之后互不影响', function () {
  var m = keys.migrate({
    aiConfig: { provider: 'deepseek', key: 'sk-model' },
    voiceConfig: { provider: 'deepseek' },
    prismDeepConfig: { deepEnabled: true, fetchProvider: 'deepseek' }
  });
  eq(m.table.deepseek.model, 'sk-model', '模型格保留原值');
  eq(m.table.deepseek.voice, 'sk-model', '语音格得到副本');
  eq(m.table.deepseek.fetch, 'sk-model', '抓取格得到副本');
  var m2 = keys.migrate({
    aiConfig: { provider: 'deepseek', key: 'sk-model' },
    voiceConfig: { provider: 'deepseek', key: 'sk-voice' },
    prismDeepConfig: { deepEnabled: false, fetchProvider: 'deepseek' }
  });
  eq(m2.table.deepseek.voice, 'sk-voice', '已有的语音 Key 不被覆盖');
  eq(m2.table.deepseek.fetch, undefined, '深度概览未开启时不复制抓取 Key');
});

t('迁移：providerKeys 已存在时不再回看旧字段', function () {
  var m = keys.migrate({
    providerKeys: { deepseek: { model: 'sk-new' } },
    aiConfig: { provider: 'deepseek', key: 'sk-old' },
    voiceConfig: { provider: 'deepseek', key: 'sk-old-voice' }
  });
  eq(m.seeded, false, '已有表不重复迁移');
  eq(m.table.deepseek.model, 'sk-new', '旧值不得复活');
  eq(m.table.deepseek.voice, undefined, '旧语音 Key 不得复活');
});

t('迁移：旧扁平 prismConfig 里的模型字段也能归位', function () {
  var m = keys.migrate({ prismConfig: { provider: 'openai', key: 'sk-legacy' } });
  eq(m.table.openai.model, 'sk-legacy', '扁平旧结构迁入 model 格');
});

/* ---------- 配置分层（prismConfig 基础模型 / prismDeepConfig DeepGlean） ---------- */
t('normalizeConfig 旧扁平 prismConfig 迁移分离 + 回写清理', function () {
  var written = null;
  var cfg = prism.normalizeConfig({
    prismConfig: {
      enabled: true, provider: 'deepseek',
      endpoint: 'https://api.example.com/v1/chat/completions',
      key: 'sk', model: 'deepseek-flash', maxPoints: 4,
      deepEnabled: true, fetchEndpoint: 'https://f.example.com/v1/tools/fetch',
      fetchKey: 'fk', deepCount: 2
    }
  }, function (toWrite) { written = toWrite; });
  eq(cfg.enabled, true, '基础字段应保留');
  eq(cfg.maxPoints, 4, '基础字段应保留');
  eq(cfg.deepEnabled, true, '深度开关应迁入合并视图');
  eq(cfg.deepCount, 2, '深度字段应迁入合并视图');
  eq(cfg.fetchKey, undefined, '抓取 Key 不再出现在合并视图');
  eq(cfg.keys.deepseek.fetch, 'fk', '旧抓取 Key 应迁入 providerKeys 的 fetch 格');
  // 抓取端点按供应商硬编码（UI-BASELINE §7），旧版自定义端点不迁移
  eq(cfg.fetchEndpoint, undefined, '旧版自定义抓取端点不应迁入');
  eq(cfg.key, 'sk', '模型字段应迁入合并视图（AI 层）');
  ok(written, '检测到旧扁平字段应触发回写');
  ok(written.prismDeepConfig && written.prismDeepConfig.deepEnabled === true && written.prismDeepConfig.deepCount === 2,
    '回写应含 prismDeepConfig');
  ok(written.prismConfig.deepEnabled === undefined && written.prismConfig.fetchEndpoint === undefined,
    '回写的 prismConfig 不应再含深度字段');
  ok(written.aiConfig && written.aiConfig.model === 'deepseek-flash'
    && written.aiConfig.provider === 'deepseek', '模型字段应迁入 aiConfig');
  ok(written.aiConfig.key === undefined, 'aiConfig 不应保存密钥');
  ok(written.providerKeys && written.providerKeys.deepseek
    && written.providerKeys.deepseek.model === 'sk'
    && written.providerKeys.deepseek.fetch === 'fk', '密钥应迁入 providerKeys 对应格');
  ok(written.prismConfig.key === undefined && written.prismConfig.provider === undefined
    && written.prismConfig.endpoint === undefined, 'prismConfig 不应再含模型字段');
  ok(written.prismConfig.enabled === true && written.prismConfig.maxPoints === 4, '回写的 prismConfig 只留功能字段');
});
t('normalizeConfig prismDeepConfig 存在时优先，并清理旧扁平残留', function () {
  var written = null;
  var cfg = prism.normalizeConfig({
    prismConfig: { enabled: true, deepEnabled: true, fetchEndpoint: 'https://legacy.example.com' },
    prismDeepConfig: { deepEnabled: false, fetchEndpoint: 'https://new.example.com/v1/tools/fetch', deepCount: 4 }
  }, function (toWrite) { written = toWrite; });
  eq(cfg.deepEnabled, false, 'prismDeepConfig 应优先于旧扁平字段');
  eq(cfg.deepCount, 4, 'prismDeepConfig 缺省字段补默认');
  eq(cfg.enabled, true, '基础字段正常读取');
  ok(written, '旧扁平字段残留应触发一次清理回写');
  ok(written.prismConfig.deepEnabled === undefined && written.prismConfig.fetchEndpoint === undefined,
    '清理后的 prismConfig 不应再含深度字段');
});
t('normalizeConfig aiConfig 优先于旧 prismConfig 里的模型字段（全局 AI 独立存储）', function () {
  var cfg = prism.normalizeConfig({
    aiConfig: { provider: 'openai', endpoint: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
    providerKeys: { openai: { model: 'sk-new' } },
    prismConfig: { enabled: true, provider: 'deepseek', endpoint: 'https://api.deepseek.com/v1/chat/completions', key: 'sk-old', model: 'deepseek-flash', maxPoints: 5 }
  }, null);
  eq(cfg.provider, 'openai', 'aiConfig 应覆盖旧 prismConfig 的供应商');
  eq(cfg.key, 'sk-new', '模型 Key 从 providerKeys 取');
  eq(cfg.model, 'gpt-4o-mini', 'aiConfig 应覆盖旧 prismConfig 的模型');
  eq(cfg.enabled, true, '功能开关仍从 prismConfig 读');
  eq(cfg.maxPoints, 5, '生成参数仍从 prismConfig 读');
});

t('normalizeConfig 只读所选服务商的 model 格，不跨功能借 Key', function () {
  var cfg = prism.normalizeConfig({
    aiConfig: { provider: 'deepseek', endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-flash' },
    prismDeepConfig: { deepEnabled: true, fetchProvider: 'deepseek' },
    providerKeys: { deepseek: { voice: 'sk-voice', fetch: 'sk-fetch' } }
  }, null);
  eq(cfg.key, '', '只有语音/抓取 Key 时模型视为未配置');
  eq(cfg.keys.deepseek.fetch, 'sk-fetch', '抓取格仍可读');
  eq(cfg.keys.deepseek.voice, 'sk-voice', '语音格仍可读');
});
t('normalizeConfig 空存储补默认值', function () {
  var cfg = prism.normalizeConfig({}, null);
  eq(cfg.enabled, false, '基础默认');
  eq(cfg.provider, 'deepseek', '默认供应商 DeepSeek');
  eq(cfg.model, 'deepseek-flash', '默认模型');
  eq(cfg.deepEnabled, false, '深度默认关');
  eq(cfg.fetchProvider, 'deepseek', '抓取服务默认 DeepSeek');
  eq(Object.keys(cfg.keys).length, 0, '密钥表默认为空');
  eq(cfg.key, '', '没有密钥时模型视为未配置');
});

/* ---------- 原生 AI 总结检测（prism-content.nativeSummaryPresent） ---------- */
// prism-content.js 是 content script：加载需 document/chrome 桩，加载后经 __prismContent 取函数
global.document = {
  readyState: 'complete',
  getElementById: function () { return null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; }
};
global.MutationObserver = function () { this.observe = function () {}; this.disconnect = function () {}; };
require('../prism-content.js');
var sic = globalThis.__prismContent;

function fakeEl(extra) {
  return Object.assign({
    nodeType: 1, tagName: 'DIV', className: '',
    getAttribute: function () { return null; }, parentElement: null
  }, extra || {});
}
function fakeDocExact() {
  return {
    querySelector: function () { return null; },
    querySelectorAll: function (sel) {
      if (sel === '#b_results > li') return [];
      return sel.indexOf('b_genserp_container') >= 0 ? [fakeEl()] : [];
    }
  };
}
function fakeDocKeyword(corroborate) {
  var li = {
    querySelectorAll: function () { return [{ textContent: 'AI 概览' }, { textContent: '别的标题' }]; },
    querySelector: function (sel) { return corroborate && sel.indexOf('AI 摘要') >= 0 ? {} : null; }
  };
  return {
    querySelector: function () { return null; },
    querySelectorAll: function (sel) { return sel === '#b_results > li' ? [li] : []; }
  };
}
function fakeDocNormal() {
  var li = {
    querySelectorAll: function () { return [{ textContent: '普通搜索结果标题' }]; },
    querySelector: function () { return {}; }
  };
  return {
    querySelector: function () { return null; },
    querySelectorAll: function (sel) { return sel === '#b_results > li' ? [li] : []; }
  };
}
t('nativeSummaryPresent 精确选择器命中', function () {
  eq(sic.nativeSummaryPresent(fakeDocExact()), true, 'b_genserp_container 存在即判定');
});
t('nativeSummaryPresent 通用展开控件不算命中（天气页误杀回归）', function () {
  // .b_acf_answer_expansion_control 是通用答案卡展开控件，未触发页也有，不能作为证据
  var d = { querySelector: function (sel) { return sel.indexOf('b_acf_answer_expansion_control') >= 0 ? {} : null; }, querySelectorAll: function () { return []; } };
  eq(sic.nativeSummaryPresent(d), false, 'acf 展开控件存在不应判定');
});
t('nativeSummaryPresent cht_container 实测真身命中', function () {
  var d = {
    querySelector: function () { return null; },
    querySelectorAll: function (sel) {
      return (sel.indexOf('cht_container') >= 0 || sel.indexOf('AI 概览') >= 0) ? [fakeEl()] : [];
    }
  };
  eq(sic.nativeSummaryPresent(d), true, 'cht_container / aria-label=AI 概览 应判定');
});
t('isVisible：display:none / b_hide / aria-hidden 均不可见', function () {
  eq(sic.isVisible(fakeEl({ getAttribute: function (n) { return n === 'style' ? 'display:none' : null; } })), false, 'display:none 不可见');
  eq(sic.isVisible(fakeEl({ className: 'b_hide foo' })), false, 'b_hide 不可见');
  eq(sic.isVisible(fakeEl({ getAttribute: function (n) { return n === 'aria-hidden' ? 'true' : null; } })), false, 'aria-hidden 不可见');
  eq(sic.isVisible(fakeEl()), true, '正常节点可见');
});
t('nativeSummaryPresent：隐藏的 cht 模板不算原生总结', function () {
  var hidden = fakeEl({ getAttribute: function (n) { return n === 'style' ? 'display: none;' : null; } });
  var d = {
    querySelector: function () { return null; },
    querySelectorAll: function (sel) { return sel.indexOf('cht_container') >= 0 ? [hidden] : []; }
  };
  eq(sic.nativeSummaryPresent(d), false, '隐藏模板命中应被过滤');
});
t('nativeSummaryPresent：祖先隐藏的命中块也过滤', function () {
  var parent = fakeEl({ getAttribute: function (n) { return n === 'style' ? 'visibility:hidden' : null; } });
  var child = fakeEl({ parentElement: parent });
  var d = {
    querySelector: function () { return null; },
    querySelectorAll: function (sel) { return sel.indexOf('cht_container') >= 0 ? [child] : []; }
  };
  eq(sic.nativeSummaryPresent(d), false, '祖先 visibility:hidden 应过滤');
});
t('nativeSummaryPresent 标题命中 + 佐证特征', function () {
  eq(sic.nativeSummaryPresent(fakeDocKeyword(true)), true, 'AI 概览标题 + AI 摘要 aria 应判定');
});
t('nativeSummaryPresent 仅标题命中不判定（防误伤）', function () {
  eq(sic.nativeSummaryPresent(fakeDocKeyword(false)), false, '无佐证特征不应判定');
});
t('nativeSummaryPresent 普通结果不误判', function () {
  eq(sic.nativeSummaryPresent(fakeDocNormal()), false, '普通结果标题即使带可点元素也不判定');
});
t('nativeSummaryPresent 空文档返回 false', function () {
  eq(sic.nativeSummaryPresent({ querySelector: function () { return null; }, querySelectorAll: function () { return []; } }), false);
});

/* 结构识别（类无关）：复刻实测场景——原生总结无「AI 概览」标题，
 * 可见特征 = 长正文 + 显示更多/显示全部 + 赞踩按钮或多来源链接 */
function nativeBlockStub(opts) {
  var body = '科学技术（简称科技）是科学与技术的统称，科学负责探索自然规律，技术负责将科学成果应用于实践，两者共同推动社会进步与经济发展。';
  body += '科学技术的含义：科学研究自然、社会和思维规律的知识体系，强调理论探索。技术：基于科学原理和实践经验，为解决实际问题而形成的工具、设备和工艺体系。';
  body += '科学技术的特征：既有正面作用，也可能带来负面影响的反思，尤其关注其在不同社会制度与应用方式下的异化问题，需要辩证看待。';
  body += opts.toggle === false ? '（无展开控件）' : ' 显示更多';
  return {
    id: '',
    className: opts.className || '',
    textContent: body,
    querySelector: function (sel) {
      if (sel.indexOf('喜欢') >= 0) return opts.thumbs ? {} : null;
      return null;
    },
    querySelectorAll: function (sel) {
      if (sel === 'a[href]') return opts.links || [];
      return [];
    }
  };
}
var absLinks = ['https://baike.baidu.com/item/1', 'https://www.cstm.org.cn/a', 'https://www.most.gov.cn/b']
  .map(function (u) { return { getAttribute: function () { return u; } }; });
function docWithChildren(children) {
  return {
    querySelector: function (sel) { return sel.indexOf('b_genserp') >= 0 ? null : null; },
    querySelectorAll: function (sel) {
      if (sel === '#b_results > *, #b_pole > *, #b_topw > li') return children;
      if (sel === '#b_results > li') return [];
      return [];
    }
  };
}
t('结构识别：长正文+显示更多+赞踩按钮 → 判定', function () {
  var native = nativeBlockStub({ thumbs: true });
  var algo = { id: '', className: 'b_algo', textContent: '结果', querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
  eq(sic.structuralNativeHit(docWithChildren([native, algo])), true, '原生模块在自然结果之前应判定');
});
t('结构识别：长正文+显示更多+三个外部来源链接 → 判定', function () {
  var native = nativeBlockStub({ links: absLinks });
  eq(sic.structuralNativeHit(docWithChildren([native])), true, '引用 chip/来源卡满足佐证');
});
t('结构识别：只有显示更多无佐证 → 不判定', function () {
  var native = nativeBlockStub({ links: [absLinks[0]] });
  eq(sic.structuralNativeHit(docWithChildren([native])), false, '单个链接不足以佐证');
});
t('结构识别：文本过短 → 不判定', function () {
  var shortBlock = nativeBlockStub({ links: absLinks });
  shortBlock.textContent = '短文本 显示更多';
  eq(sic.structuralNativeHit(docWithChildren([shortBlock])), false, '正文不足 150 字不判定');
});
t('结构识别：模块排在自然结果之后 → 放过', function () {
  var native = nativeBlockStub({ thumbs: true, links: absLinks });
  var algo = { id: '', className: 'b_algo', textContent: '结果', querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
  eq(sic.structuralNativeHit(docWithChildren([algo, native])), false, '只认自然结果之前的模块，避免误伤展开区');
});
t('结构识别：本插件卡片自身跳过', function () {
  var mine = nativeBlockStub({ thumbs: true, links: absLinks });
  mine.id = 'prism-card-root';
  eq(sic.structuralNativeHit(docWithChildren([mine])), false, '不把自己当成原生总结');
});

/* ---------- 用户语言（Bing 搜索设置 → 提示词默认语言，不强行翻译） ---------- */
// prism-content 已在上面加载；补 document/navigator 桩供 detectUserLanguage 使用
if (!global.document.documentElement) {
  global.document.documentElement = { getAttribute: function () { return null; } };
}
global.document.cookie = '';
function setNavigator(lang) {
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { language: lang }, configurable: true, writable: true
    });
  } catch (e) { global.navigator = { language: lang }; }
}
setNavigator('zh-CN');
global.location = { href: 'https://cn.bing.com/search?q=anthropic' };

t('langNameOf 常见标签映射与未知标签兜底', function () {
  eq(sic.langNameOf('zh-Hans'), '简体中文');
  eq(sic.langNameOf('zh-hant'), '繁體中文');
  eq(sic.langNameOf('en'), 'English');
  eq(sic.langNameOf('ja-JP'), '日本語');
  ok(String(sic.langNameOf('xx-YYY')).indexOf('语言代码') === 0, '未知标签兜底可读');
  eq(sic.langNameOf(''), '', '空标签返回空');
});

t('detectUserLanguage：SRCHLANG（Bing 设置）优先于其余信号', function () {
  global.document.cookie = 'MUID=abc; SRCHHPGUSR=V=xx&SRCHLANG=zh-Hans; SRCHUSR=DOB=x';
  global.document.documentElement = { getAttribute: function () { return 'zh'; } };
  global.location = { href: 'https://cn.bing.com/search?q=anthropic&setlang=en' };
  setNavigator('zh-CN');
  var lang = sic.detectUserLanguage();
  eq(lang.tag, 'zh-Hans', '应取 SRCHLANG');
  eq(lang.name, '简体中文');
});

t('detectUserLanguage：无 SRCHLANG 时回退 setlang → html lang → navigator', function () {
  global.document.cookie = 'MUID=abc';
  var l = sic.detectUserLanguage();
  eq(l.tag, 'en', 'setlang 次级');
  eq(l.name, 'English');
  global.location = { href: 'https://cn.bing.com/search?q=x' };
  l = sic.detectUserLanguage();
  eq(l.tag, 'zh', 'html lang 三级');
  global.document.documentElement = { getAttribute: function () { return null; } };
  setNavigator('zh-CN');
  l = sic.detectUserLanguage();
  eq(l.tag, 'zh-CN', 'navigator 兜底');
  eq(l.name, '简体中文');
});

t('detectUserLanguage：SRCHHPGUSR 含杂散百分号时不抛错，退回原值解析', function () {
  global.document.cookie = 'SRCHHPGUSR=V=a%zz&SRCHLANG=zh-Hans';
  var l = sic.detectUserLanguage();
  eq(l.tag, 'zh-Hans', '解码失败应用原值解析');
});

t('detectUserLanguage：cookie/URL/lang 全缺时用 navigator，全空返回 null', function () {
  global.document.cookie = '';
  global.location = { href: 'https://cn.bing.com/search?q=x' };
  global.document.documentElement = { getAttribute: function () { return null; } };
  setNavigator('ja-JP');
  eq(sic.detectUserLanguage().tag, 'ja-JP', 'navigator 兜底');
  setNavigator('');
  eq(sic.detectUserLanguage(), null, '全空返回 null');
});

t('systemPrompt 带用户语言：默认用户语言 + 防强行转换措辞', function () {
  var p = prism.systemPrompt(6, { tag: 'zh-Hans', name: '简体中文' });
  ok(p.indexOf('简体中文') >= 0, '应含用户语言名');
  ok(p.indexOf('不是强行翻译') >= 0, '应含防强行翻译措辞');
  ok(p.indexOf('保留原文') >= 0, '应含保留原文措辞');
  ok(p.indexOf('比查询词的语言更可靠') >= 0, '应说明语言来源比查询词可靠');
  ok(p.indexOf('清晰、准确') >= 0, '应含清晰优先原则');
  ok(p.indexOf('CRITICAL') < 0, '不应再保留跟随查询语言的 CRITICAL 规则');
});

t('userPrompt 带用户语言用用户语言；不带 lang 保持旧行为', function () {
  var up = prism.userPrompt('english query', [{ title: 'T', url: 'https://a.com', snippet: 's' }], 6, { tag: 'zh-Hans', name: '简体中文' });
  ok(up.indexOf('用户的搜索语言「简体中文」') >= 0, '末行应指示用户语言');
  ok(up.indexOf('不要强行翻译') >= 0, '末行应防强行翻译');
  var up2 = prism.userPrompt('english query', [{ title: 'T', url: 'https://a.com', snippet: 's' }], 6);
  ok(up2.indexOf('相同的语言输出全部内容') >= 0, '无 lang 时保持旧行为');
});

t('validateAnswer：用户中文 + 英文查询 + 全中文输出 → 不误杀（关键回归）', function () {
  var raw = JSON.stringify({
    intro: 'Anthropic 是一家人工智能公司',
    points: [{ term: '公司简介', text: 'Anthropic 是专注于 AI 安全的美国公司', sources: [0] }],
    usedSources: [0]
  });
  eq(prism.validateAnswer(raw, 6, 1, 'anthropic company', { tag: 'zh-Hans', name: '简体中文' }), null,
    '用户语言设置优先于查询语言，中文输出对英文查询不应打回');
});

t('validateAnswer：用户中文 + 输出几乎无中文 → 打回且允许保留必要原文', function () {
  var raw = JSON.stringify({
    intro: 'Plain intro',
    points: [{ term: 'Term', text: 'plain english text here', sources: [0] }],
    usedSources: [0]
  });
  var p = prism.validateAnswer(raw, 6, 1, '中文查询', { tag: 'zh-Hans', name: '简体中文' });
  ok(p && p.some(function (s) { return s.indexOf('语言设置为中文') >= 0; }), '应按用户设置打回');
  ok(p.some(function (s) { return s.indexOf('可保留必要部分') >= 0; }), '打回措辞不应强行转换');
});

t('validateAnswer：用户英文 + 中文漂移 → 打回', function () {
  var raw = JSON.stringify({
    intro: '这是一家公司的介绍',
    points: [{ term: '公司', text: '这是一家美国人工智能公司', sources: [0] }],
    usedSources: [0]
  });
  var p = prism.validateAnswer(raw, 6, 1, 'english query', { tag: 'en', name: 'English' });
  ok(p && p.some(function (s) { return s.indexOf('语言设置为英文') >= 0; }), '应打回');
});

t('validateAnswer：其他语言设置跳过语言校验防误杀', function () {
  var raw = JSON.stringify({
    intro: 'Anthropic は AI 会社',
    points: [{ term: '会社', text: 'AI 安全に注力する会社です', sources: [0] }],
    usedSources: [0]
  });
  eq(prism.validateAnswer(raw, 6, 1, 'anthropic', { tag: 'ja', name: '日本語' }), null, '非中英设置不判语言');
});

t('generateOverview：透传用户语言到 system/user 双消息', function () {
  var seen = null;
  var callFn = function (cfg, messages, cb) {
    seen = messages;
    cb(null, JSON.stringify({
      intro: '简体中文引导',
      points: [{ term: '要点', text: '简体中文说明', sources: [0] }],
      usedSources: [0]
    }));
  };
  prism.generateOverview({ maxPoints: 6 }, '中文查询', [{ title: 'T', url: 'https://a.com', snippet: 's' }], callFn, function () {}, { tag: 'zh-Hans', name: '简体中文' });
  ok(seen[0].content.indexOf('简体中文') >= 0, 'system 消息应带语言指令');
  ok(seen[1].content.indexOf('用户的搜索语言「简体中文」') >= 0, 'user 消息应带语言指令');
});

/* ---------- CSS 特异度回归锁 ----------
 * Bing 自带 `#b_results>li a{color:var(--hws)}`（1,1,1），会接管卡片内所有 <a> 的文字色。
 * 曾导致引用角标 hover 的 color 从未生效（暗色下「浅蓝底 + 浅蓝字」）。
 * 这些断言锁死「卡片内链接规则必须带 #b_results > li.prism-card 前缀」这一约束。 */
var CSS = require('fs').readFileSync(require('path').join(__dirname, '..', 'prism-content.css'), 'utf8');

function cssBlock(selector) {
  var i = CSS.indexOf(selector);
  if (i < 0) return '';
  // 选择器可能与其他选择器共用一个规则块（逗号分组），取其后第一个 { … }
  var start = CSS.indexOf('{', i);
  if (start < 0) return '';
  var end = CSS.indexOf('}', start);
  return CSS.slice(start, end);
}

t('CSS 锁：角标常态颜色用高特异度前缀 + !important', function () {
  var sel = '#b_results > li.prism-card .prism-cite';
  ok(CSS.indexOf(sel + ' {') >= 0, '缺少高特异度角标规则');
  var b = cssBlock(sel);
  ok(/color:\s*var\(--prism-link\)\s*!important/.test(b), '角标常态 color 必须 !important');
});

t('CSS 锁：角标 hover 用高特异度前缀，且底色/前景都 !important', function () {
  var sel = '#b_results > li.prism-card .prism-cite:hover';
  ok(CSS.indexOf(sel) >= 0, 'hover 规则必须带 #b_results > li.prism-card 前缀');
  var b = cssBlock(sel);
  ok(/background:\s*var\(--prism-cite-hover-bg\)\s*!important/.test(b), 'hover 底色必须 !important');
  ok(/color:\s*var\(--prism-cite-hover-fg\)\s*!important/.test(b), 'hover 前景必须 !important');
});

t('CSS 锁：来源卡链接也用高特异度前缀（否则会被 Bing 改成链接紫）', function () {
  ok(CSS.indexOf('#b_results > li.prism-card .prism-source {') >= 0, '来源卡规则缺前缀');
  ok(CSS.indexOf('#b_results > li.prism-card .prism-source-more {') >= 0, '更多来源规则缺前缀');
  ok(!/^\.prism-card \.prism-source \{/m.test(CSS), '不应残留无前缀的 .prism-card .prism-source 规则');
  ok(!/^\.prism-card \.prism-cite \{/m.test(CSS), '不应残留无前缀的 .prism-card .prism-cite 规则');
});

t('CSS 锁：暗色 hover 前景必须是深色（防浅底浅字）', function () {
  var dark = CSS.slice(CSS.indexOf('@media (prefers-color-scheme: dark)'));
  var m = /--prism-cite-hover-fg:\s*#([0-9a-f]{6})/i.exec(dark);
  ok(m, '暗色未定义 --prism-cite-hover-fg');
  var hex = m[1];
  var lum = parseInt(hex.slice(0, 2), 16) * 0.299 + parseInt(hex.slice(2, 4), 16) * 0.587 + parseInt(hex.slice(4, 6), 16) * 0.114;
  ok(lum < 60, '暗色 hover 前景应接近黑（当前 #' + hex + '，亮度 ' + Math.round(lum) + '）');
});

/* ---------- 「+N more」展开（回归锁） */
t('JS 锁：「+N more」是真展开，不是跳锚点', function () {
  var JS = require('fs').readFileSync(require('path').join(__dirname, '..', 'prism-content.js'), 'utf8');
  ok(!/more\.href\s*=\s*'#b_results'/.test(JS), '不应再用 href="#b_results" 假装展开（点击只会滚动页面）');
  ok(/el\('button', 'prism-source-more'\)/.test(JS), '展开控件必须是 button');
  ok(/row\.insertBefore\(a, more\)/.test(JS), '展开应把剩余来源插在 more 之前（按钮始终在末尾）');
  ok(/extras\.forEach\(function \(a\) \{ if \(a\.parentNode === row\) row\.removeChild\(a\); \}\);/.test(JS), '收起应移除剩余来源');
});

t('JS 锁：来源标题写总数（对齐原生「5 Sources + 2 卡 + 3 more」）', function () {
  var JS = require('fs').readFileSync(require('path').join(__dirname, '..', 'prism-content.js'), 'utf8');
  ok(/sources\.length \+ ' Sources'/.test(JS), '标题必须用来源总数，不能随展开/收起跳动');
});

t('CSS 锁：展开按钮是来源条末尾的卡片块（原生 Copilot 形态）', function () {
  var b = cssBlock('#b_results > li.prism-card .prism-source-more {');
  ok(/flex:\s*0 0 88px/.test(b), '「+N more」应是 88px 固定宽的卡片块');
  ok(/background:\s*var\(--prism-card-bg\)/.test(b), '应沿用来源卡底色');
  ok(/border-radius:\s*10px/.test(b), '应与来源卡同圆角');
  ok(!/position:\s*(sticky|fixed|absolute)/.test(b), '不要浮动定位（会遮住来源卡文字）');
});

t('DeepGlean失败必须在卡片上可见（不能静默降级）', function () {
  var JS = readExt('prism-content.js');
  ok(/prism-deep-warn/.test(JS), '抓取失败时应有可见后缀');
  ok(/prism-deep-ok/.test(JS), '抓取成功时应显示页数');
  ok(/'prism-deep-warn', ' \(depth failed\)'/.test(JS), '失败状态要拼进来源标题');
  var BG = readExt('prism-background.js');
  ok(/'depth failed'/.test(BG), '后台应产出可读的失败原因');
});

t('CSS 锁：深度失败后缀与正文有颜色区分', function () {
  ok(/\.prism-deep-warn \{[^}]*color: #/.test(CSS), '失败后缀应有独立颜色，不能与正文同色');
  ok(/\.prism-deep-ok \{[^}]*font-weight: 400/.test(CSS), '成功后缀应比标题轻');
});

t('CSS 锁：展开态用网格铺满', function () {
  var b = cssBlock('.prism-card .prism-sources.is-open {');
  ok(/display:\s*grid/.test(b), '展开态应为 grid');
  ok(/grid-template-columns:\s*repeat\(auto-fill/.test(b), '展开态应自适应列数');
  ok(/overflow:\s*visible/.test(b), '展开态不应再横向滚动');
});

t('存储迁移：旧键 siConfig 可回退，新键优先', function () {
  var r1 = prism.withLegacy({ siConfig: { enabled: true, key: 'a' } });
  eq(r1.prismConfig.enabled, true, '只有旧键时应回退到新键');
  var r2 = prism.withLegacy({ siConfig: { enabled: true }, prismConfig: { enabled: false } });
  eq(r2.prismConfig.enabled, false, '两个键都在时新键优先');
  var r3 = prism.withLegacy({ siDeepConfig: { deepEnabled: true } });
  eq(r3.prismDeepConfig.deepEnabled, true, '深度配置同样回退');
});

/* ---------- 扩展搜索：夸克免登录 ---------- */
t('增强功能：侧栏有独立顶级项，与 Prism 平级', function () {
  var H = readExt('prism-options.html');
  ok(/data-page="extsearch"[\s\S]{0,300}<span>增强功能<\/span>/.test(H), '顶栏应有「增强功能」');
  ok(/id="edgeId"/.test(H) && /id="edgeOut"/.test(H), '应有 Edge 商店直链的输入与输出');
  ok(/<section class="page" data-page="extsearch"/.test(H), '应有独立分区');
  var nav = H.slice(H.indexOf('id="nav"'), H.indexOf('</nav>'));
  ok(nav.indexOf('增强功能') > nav.indexOf('Prism'), '增强功能排在 Prism 之后');
});

t('合规：夸克页面注入与免登录改造已移除', function () {
  var M = JSON.parse(readExt('manifest.json'));
  var quark = (M.content_scripts || []).filter(function (c) {
    return (c.matches || []).some(function (m) { return m.indexOf('quark.cn') >= 0; });
  });
  ok(quark.length === 0, 'manifest 不再向夸克页面注入任何脚本');
  ok(!M.web_accessible_resources || M.web_accessible_resources.length === 0, '不再暴露页面世界脚本');
  ok(!require('fs').existsSync(require('path').join(__dirname, '..', 'extsearch-boot.js'))
    && !require('fs').existsSync(require('path').join(__dirname, '..', 'extsearch-main.js')), '夸克注入脚本已删除');
  ['prism-options.html', 'prism-options.js', 'prism-popup.html', 'prism-popup.js', 'newtab.js', 'engines.js', 'prism-background.js'].forEach(function (f) {
    ok(!/quarkNoLogin|douyinNoLogin|in_tfs|adblockModal|免登录/.test(readExt(f)), f + ' 不含免登录相关开关、参数或弹窗');
  });
  ok(!/in_tfs/.test(readExt('engines.js')), 'AI抖音不再附加任何登录 / 风控相关参数');
});

t('服务配置：新增/删减服务只改 engines.js', function () {
  var vm = require('vm');
  var ctx = { window: {}, URLSearchParams: URLSearchParams, encodeURIComponent: encodeURIComponent };
  vm.runInNewContext(readExt('engines.js'), ctx);
  var api = ctx.window.OverseasEngines;
  ok(api && api.engines && api.icons, '配置导出完整（服务表 + 图标库 + 能力 ID）');
  eq(api.searchIds.join(','), Object.keys(api.engines).join(','), '搜索引擎 ID 由表派生');
  api.suggestIds.forEach(function (id) {
    ok(api.searchIds.indexOf(id) >= 0, id + ' 联想服务在搜索服务表内');
  });
  api.searchIds.forEach(function (id) {
    var e = api.engines[id];
    ok(e.label && e.name && e.home && (id === 'bing' || e.logo), id + ' 有显示名、首页与非空图标');
    ok(!!e.vendor, id + ' 有界面文案用的服务商名（vendor）');

    // 一个分类 = 一条记录：文案 + 图标名；地址与占位符可由服务级兜底
    var keys = Object.keys(e.categories || {});
    ok(keys.length > 0, id + ' 有分类');
    keys.forEach(function (k) {
      var c = e.categories[k];
      ok(!!c.label, id + '.' + k + ' 有文案');
      ok(!!c.icon && !!api.icons[c.icon], id + '.' + k + ' 的图标名在图标库里');
      ok(!!(c.base || e.base), id + '.' + k + ' 有地址（分类级或服务级）');
      var ph = c.placeholder || e.placeholder;
      ok(!!ph, id + '.' + k + ' 有占位符（分类级或服务级）');
      // 文案里只写 {name}，服务商名字只在 vendor 里出现一次
      // 只要求 {name}：服务商名可能与别的词重合（如「微头条」含「头条」），不做子串判断
      ok(ph.indexOf('{name}') >= 0, id + '.' + k + ' 占位符用 {name} 引用服务商名');
    });
    // 图标名写错会静默渲染成"没有图标的文字按钮"，这里提前拦住
    ok(keys.every(function (k) { return typeof e.categories[k].icon === 'string'; }), id + ' 每个分类都写了图标名');
  });

  // 分类必须真的改变地址：base 相同又没写 suffix 时，所有标签会指向同一个页面
  api.searchIds.forEach(function (id) {
    var e = api.engines[id];
    var seen = {};
    var dup = Object.keys(e.categories).filter(function (k) {
      var u = (e.categories[k].base || e.base) + encodeURIComponent('测')
        + (typeof e.suffix === 'function' ? e.suffix(k, {}) : (e.suffix || ''));
      if (seen[u]) return true;
      seen[u] = 1;
      return false;
    });
    eq(dup.join(','), '', id + ' 每个分类的搜索地址互不相同');
  });

  var M = JSON.parse(readExt('manifest.json'));
  api.suggestIds.forEach(function (id) {
    var s = api.engines[id].suggest;
    ok(s && typeof s.build === 'function' && typeof s.parse === 'function', id + ' 联想能力完整');
    // 联想地址的域名必须在 host_permissions 里，否则扩展里 fetch 会被拦（CORS）
    var host = s.build('x', {}).url.replace(/^https?:\/\//, '').split('/')[0];
    ok((M.host_permissions || []).some(function (h) { return h.indexOf(host) >= 0; }),
      id + ' 联想域名已授权：' + host);
  });

  // {name} 的解析结果（与 newtab.js 的 catPlaceholder 同一规则）
  var resolve = function (id, k) {
    var e = api.engines[id], c = e.categories[k];
    return (c.placeholder || e.placeholder).replace(/\{name\}/g, e.vendor);
  };
  eq(resolve('bing', 'web'), '在 Microsoft Bing 中搜索', 'Bing 综合占位符用全名');
  eq(resolve('bing', 'maps'), '在 Microsoft Bing 地图中搜索地点', '地图占位符与其它分类同一个名字');
  eq(resolve('bing', 'academic'), '在 Microsoft Bing 学术中搜索论文', '学术占位符与其它分类同一个名字');
  eq(resolve('yuanbao', 'web'), '在元宝中搜索', '中文名不加空格');
  eq(resolve('douyin', 'general'), '在 AI抖音中搜索', '拉丁开头保留一个空格');

  // HTML 里不得再留服务商名副本（占位符、Logo 标题都由脚本按配置写入）。
  // 只看可见标记：注释里出现服务名是正常的（说明某个引擎的样式细节）。
  var H = readExt('newtab.html')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  ['Microsoft Bing', 'Quark', '元宝', 'AI抖音', '头条'].forEach(function (n) {
    ok(H.indexOf(n) < 0, 'HTML 正文不含服务商名：' + n);
  });
});

t('新标签页：引擎配置表化，搜索与联想可组合', function () {
  var N = readExt('newtab.js');
  var E = readExt('engines.js');
  ok(/var ENGINES = \{/.test(E), '引擎配置在共享文件');
  ok(/bing: \{[\s\S]*?quark: \{/.test(E), '至少两个引擎');
  ok(/sugs\.m\.sm\.cn/.test(E), '夸克联想地址在表内');
  ok(/sor\.html5\.qq\.com/.test(E), '元宝联想地址在表内');
  ok(/yuanbao: \{/.test(E) && /douyin: \{/.test(E) && /toutiao: \{/.test(E), '五个引擎');
  ok(/charset: 'gbk'/.test(E) && /charset === 'gbk'/.test(N), '元宝联想声明并按 GBK 解码');
  ok(/so\.qq\.com\/isearch/.test(E), '元宝搜索地址');
  ok(/vsearch\/news/.test(E) && /vsearch\/library/.test(E), '夸克资讯与文档地址');
  ok(/so\.douyin\.com\/s\?keyword=/.test(E), 'AI抖音搜索地址');
  ok(!/in_tfs/.test(E), 'AI抖音不附加任何登录 / 风控相关参数');
  ok(/suffix: function \(cat\)/.test(E) && /return '&pd=' \+ \(cat \|\| 'general'\);/.test(E), '分类写 pd');
  ok(/var SEARCH_IDS = Object\.keys\(ENGINES\)/.test(E) && /SUGGEST_IDS = SEARCH_IDS\.filter/.test(E), '能力 ID 从服务表派生');
  ok(/typeof e\.suffix === 'function'/.test(N), 'URL 构造使用引擎 suffix');
  eq((N.match(/searchBase\(\) \+ encodeURIComponent/g) || []).length, 1, '所有搜索提交只留一处 URL 构造');
  ok(/function confirmSearch\(\)[\s\S]{0,200}searchWord\(/.test(N), '翻译确认也走 searchWord');
  ok(require('fs').existsSync(require('path').join(__dirname, '..', 'icons', 'douyin.svg')), 'AI抖音图标在包内');
  ok(/var sugEng = eng\('suggest'\)/.test(N), '来源说明取联想来源，不是搜索引擎');
  ok(/sameOrigin \? '联想与搜索' : '联想'/.test(N), '同源才连搜索一起写');
  ok(/#0D53FF/.test(E), '来源说明用品牌色');
  ok(/li\.tag|'tag'/.test(N), '来源说明在联想下拉底部，不是搜索框下');
  ok(/function searchBase\(\)/.test(N), '提交地址统一取自配置');
  ok(/heroLogo\.href = e\.home/.test(N) && /heroLogo\.title = \(e\.vendor \|\| e\.label\)/.test(N), 'Logo 首页与名称随引擎切换');
  ok(/function renderCategories\(\)/.test(N), '分类随引擎重建');
  ok(/catIcon\(e, key\)/.test(N), '分类图标按配置里的图标名取');
  var M = JSON.parse(readExt('manifest.json'));
  ok((M.host_permissions || []).some(function (h) { return h.indexOf('sugs.m.sm.cn') >= 0; }), '需授权联想域名');
});

t('搜索类别：溢出时才显示箭头并启用选中置顶', function () {
  var N = readExt('newtab.js');
  var H = readExt('newtab.html');
  ok(/id="catPrev"/.test(H) && /id="catNext"/.test(H), '类别条左右各有一个滚动按钮');
  ok(H.indexOf('id="catPrev"') < H.indexOf('id="catNext"'), '左箭头在前、右箭头在后');
  ok(/class="cat-bar"/.test(H), '箭头与类别条共用一个容器');
  ok(/function syncCatLayout\(\)/.test(N), '应有溢出检测与重排入口');
  ok(/catNavEl\.scrollWidth > catNavEl\.clientWidth \+ 1/.test(N), '以 scrollWidth 判断是否溢出');
  ok(/if \(overflow && keys\.indexOf\(currentCat\) > 0\)/.test(N), '只有溢出且选中项不在首位时才置顶');
  ok(/keys = \[currentCat\]\.concat/.test(N), '选中项移到第一位');
  ok(/catPrevEl\.hidden = atStart/.test(N) && /catNextEl\.hidden = atEnd/.test(N), '到顶就隐藏对应一侧的箭头');
  ok(!/catPrevEl\.disabled|catNextEl\.disabled/.test(N), '不使用置灰，直接隐藏');
  ok(/if \(catPrevEl\) catPrevEl\.hidden = true;/.test(N), '测量前先收起箭头');
  ok(/function scrollCats\(dir\)/.test(N) && /scrollBy\(\{ left: dir \* step/.test(N), '箭头按可见宽度的比例滚动');
  ok(/addEventListener\('scroll', updateCatArrows/.test(N), '滚动后更新两侧箭头的显隐');
  ok(/setTimeout\(syncCatLayout, 120\)/.test(N) && /document\.fonts\.ready\.then/.test(N), '尺寸/字体变化后重新判断');
  var barCss = H.slice(H.indexOf('.cat-bar {'), H.indexOf('.cat-bar .categories'));
  ok(/background: var\(--surface-subtle\)/.test(barCss) && /border-radius: 8px;/.test(barCss), '整条类别共用背景与圆角');
});

t('扩展搜索：开关即时写入存储', function () {
  var JS = readExt('prism-options.js');
  ok(/var EXT_KEY = 'extSearchConfig'/.test(JS), '存储键固定');
  ok(/updateExt\(\{ edgeStoreInject: \$\('edgeStoreInject'\)\.checked \}\)/.test(JS), '无感下载只写 edgeStoreInject');
  ok(/updateExt\(\{ showShortcuts: \$\('showShortcuts'\)\.checked \}\)/.test(JS), '快捷方式只写自己的字段');
  ok(/Object\.assign\(\{\}, res\[EXT_KEY\] \|\| \{\}, fields\)/.test(JS), '写入前先合并已存配置');
  ok(!/quarkNoLogin|douyinNoLogin|showAdblockTip/.test(JS), '不再有免登录开关与提示逻辑');
});

t('新标签页：快捷方式默认关闭，首次开启才创建 Tab-Bookmark 目录', function () {
  var O = readExt('prism-options.js');
  var OH = readExt('prism-options.html');
  var N = readExt('newtab.js');
  var NH = readExt('newtab.html');
  var P = readExt('prism-popup.html');
  var PJ = readExt('prism-popup.js');
  ok(/id="showShortcuts"/.test(OH) && /aria-label="快捷方式"/.test(OH), '设置页开关名为「快捷方式」');
  ok(/>快捷方式</.test(OH) && !/隐藏快捷方式|hideShortcuts/.test(OH), '设置页不再出现「隐藏快捷方式」');
  ok(/id="showShortcuts"/.test(P) && /aria-label="快捷方式"/.test(P) && !/隐藏快捷方式|hideShortcuts/.test(P), '工具栏面板同步改名');
  ok(/<div class="row-title">快捷方式<\/div>/.test(P), '面板行标题为「快捷方式」');
  ok(/\$\('showShortcuts'\)\.checked = !!cfg\.showShortcuts/.test(O), '设置页默认关闭（缺省为 false）');
  ok(/updateExt\(\{ showShortcuts: \$\('showShortcuts'\)\.checked \}\)/.test(O), '设置页切换即时写入');
  ok(/\$\('showShortcuts'\)\.checked = !!c\.showShortcuts/.test(PJ), '面板读取同一字段');
  ok(/updateExt\('showShortcuts', e\.target\.checked\)/.test(PJ), '面板切换即时写入');
  ok(!/cardShortcuts'\)\.hidden/.test(O), '快捷方式卡片常驻，关闭时仍可开启');
  ok(/classList\.toggle\('hide-shortcuts', !c\.showShortcuts\)/.test(N), '新标签页按开关取反切换隐藏类');
  ok(/body\.hide-shortcuts \.shortcuts \{ display: none; \}/.test(NH), '关闭时整块不占位');
  ok(/enabledCfg = !!\(res && res\[EXT_KEY\] && res\[EXT_KEY\]\.showShortcuts\)/.test(N), '读取 showShortcuts，缺省关闭');
  ok(/if \(enabledCfg\) startShortcuts\(\);/.test(N), '开启后才启动书签读取与建目录');
  ok(/if \(!enabledCfg\) return;/.test(N), '关闭状态下书签事件也不会创建目录');
  ok(/if \(!enabledCfg\) \{[\s\S]{0,120}\} else \{\s*startShortcuts\(\);/.test(N), '首次开启时才创建 Tab-Bookmark 目录');
  ok(!/catch \(e\) \{[\s\S]{0,80}startShortcuts\(\);/.test(N), '读不到配置时按默认关闭处理，不建目录');
});

t('可见名称统一为「深度概览」', function () {
  var H = readExt('prism-options.html');
  var O = readExt('prism-options.js');
  var P = readExt('prism-popup.html');
  var B = readExt('prism-background.js');
  ok(/<h3>深度概览<\/h3>/.test(H), '设置页卡片标题为深度概览');
  ok(!/>DeepGlean</.test(H), '设置页不再出现旧名称标题');
  ok(/请填写 DeepSeek API Key/.test(O), '设置页提示简洁');
  ok(/<div class="row-title">深度概览<\/div>/.test(P), '弹窗可见标题为深度概览');
  ok(/aria-label="深度概览"/.test(P), '弹窗开关无障碍名同步');
  ok(/请填写 API Key/.test(B), '后台错误提示简洁');
  ok(!/aria-label="DeepGlean"/.test(P), '弹窗不残留旧名称');
});

t('卡片状态文案不与重试按钮重复', function () {
  var C = readExt('prism-content.js');
  ok(/showStatus\(current, 'err', '生成超时', true\)/.test(C), '超时的重试由按钮承担');
  ok(!/生成超时，请重试/.test(C), '文案不重复「请重试」');
  ok(/err === 'disabled'\) showStatus\(card2, 'err', 'Prism 未启用，请在扩展设置中开启'\)/.test(C), '未启用给出开启位置');
  ok(!/showStatus\(card2, 'err', 'Prism 未启用', true\)/.test(C), '未启用不挂无效的重试按钮');
  ok(/未识别到搜索词，请刷新页面后重试/.test(C), '无按钮时由文案给出下一步');
});

t('语音胶囊：浅色/深色两套，不写死深色', function () {
  var H = readExt('newtab.html');
  var T = readExt('ui-tokens.css');
  var box = H.slice(H.indexOf('.voice-status {'), H.indexOf('/* 快捷方式'));

  ok(box.length > 800, '取到语音胶囊样式段');
  // 浮层三件套都走令牌
  ok(/background: var\(--ui-surface-acrylic\)/.test(box), '胶囊底色用浮层令牌');
  ok(/border: 1px solid var\(--ui-stroke-acrylic\)/.test(box), '胶囊描边用浮层令牌');
  ok(/color: var\(--ui-text\)/.test(box), '胶囊文字用主题文字色');
  // 旧的写死深色 / 白色必须清零
  ok(box.indexOf('rgba(32, 32, 32') < 0, '没有写死深色底');
  ok(box.indexOf('color: #fff') < 0, '没有写死白字');
  ok(box.indexOf('#ea4335') < 0, '权限描边不再写死红色');
  // 状态色走令牌
  ok(/\.voice-status\.perm \{ border-color: var\(--ui-danger\); \}/.test(H), '权限拦截用危险色令牌');
  ok(/\.voice-status\.perm\.ask \{ border-color: var\(--ui-accent\); \}/.test(H), '待授权用强调色令牌');
  // 胶囊内的按钮要能在浅色底上分辨
  ok(/background: var\(--ui-fill-neutral\)/.test(box), '内部按钮用中性填充令牌');
  // 半透明是 Acrylic 的前提，不能改成不透明
  ok(/backdrop-filter: blur\(18px\) saturate\(140%\)/.test(box), '保留背景模糊');
  // 令牌必须浅/深各一份
  ok((T.match(/--ui-surface-acrylic:/g) || []).length === 2, '浮层底浅深各一份');
  ok((T.match(/--ui-stroke-acrylic:/g) || []).length === 2, '浮层描边浅深各一份');
  ok((T.match(/--ui-fill-neutral:/g) || []).length === 2, '中性填充浅深各一份');
  ok(/--ui-surface-acrylic: rgba\(255, 255, 255, 0\.90\)/.test(T), '浅色浮层是半透明浅底');
  ok(/--ui-surface-acrylic: rgba\(43, 43, 43, 0\.90\)/.test(T), '深色浮层是半透明深底');
});

t('头条搜索：预置引擎 + 八个分类', function () {
  var vm = require('vm');
  var ctx = { window: {}, URLSearchParams: URLSearchParams, encodeURIComponent: encodeURIComponent };
  vm.runInNewContext(readExt('engines.js'), ctx);
  var e = ctx.window.OverseasEngines.engines.toutiao;

  eq(Object.keys(e.categories).join(','),
    'synthesis,video,information,xiaoshipin,atlas,music,user,weitoutiao', '八个分类按站内 tab 顺序');
  eq(e.base, 'https://so.toutiao.com/search?keyword=', '搜索地址');
  eq(e.categories.synthesis.label, '综合', '综合文案');
  eq(e.categories.xiaoshipin.label, '小视频', '小视频文案');
  ok(e.categories.synthesis.placeholder.indexOf('{name}') >= 0, '占位符用 {name} 引用服务名');

  // 联想：站内搜索框同款接口（/2/article/search_sug/），返回 data[].keyword
  // 桌面版：必须带 dvpf=pc，否则服务端返回移动版布局
  var urlOf = function (k) {
    return (e.categories[k].base || e.base) + encodeURIComponent('猫') + e.suffix(k, {});
  };
  ok(urlOf('synthesis').indexOf('dvpf=pc') > 0, '桌面地址带 dvpf=pc');

  // 移动端反过来：Edge for Android 也能装扩展，传 dvpf=pc 会拿到桌面布局
  var mctx = {
    window: {}, URLSearchParams: URLSearchParams, encodeURIComponent: encodeURIComponent,
    navigator: { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36' }
  };
  vm.runInNewContext(readExt('engines.js'), mctx);
  var me = mctx.window.OverseasEngines.engines.toutiao;
  var murl = me.base + encodeURIComponent('猫') + me.suffix('video', {});
  ok(murl.indexOf('dvpf=pc') < 0, '移动端不加 dvpf=pc');
  ok(murl.indexOf('pd=video') > 0, '移动端仍带分类参数');
  ok(urlOf('video').indexOf('pd=video') > 0, '分类参数 pd 随分类变化');
  var turls = Object.keys(e.categories).map(urlOf);
  eq(String(new Set(turls).size), String(turls.length), '八个分类的搜索地址互不相同');

  ok(!!e.suggest && typeof e.suggest.build === 'function', '有联想能力');
  var u = e.suggest.build('猫').url;
  ok(u.indexOf('https://so.toutiao.com/2/article/search_sug/?') === 0, '联想地址');
  ok(u.indexOf('keyword=%E7%8C%AB') > 0 && u.indexOf('pd=synthesis') > 0, '联想参数齐全');
  var parsed = e.suggest.parse({ data: [{ keyword: '猫和老鼠' }, { keyword: '猫眼票房' }, { keyword: '猫和老鼠' }, { keyword: '' }] });
  eq(parsed.join(','), '猫和老鼠,猫眼票房', '解析 data[].keyword 并去重');
  eq(e.suggest.parse({}).join(','), '', '空响应不报错');


  // 图标必须在包内，否则搜索框会显示破图
  var fs = require('fs'), path = require('path');
  ok(fs.existsSync(path.join(__dirname, '..', e.logo)), '图标在包内：' + e.logo);
});

t('放大镜与 Logo 同逻辑：空输入回引擎首页，有输入等同回车', function () {
  var H = readExt('newtab.html');
  var N = readExt('newtab.js');
  ok(/id="searchGo"[^>]*type="button"/.test(H), '放大镜不是 submit 按钮');
  ok(/function submitOrHome\(e\)/.test(N), '抽出一个共用处理函数');
  ok(/if \(heroLogo\) heroLogo\.addEventListener\('click', submitOrHome\)/.test(N), 'Logo 绑定该函数');
  ok(/if \(searchGo\) searchGo\.addEventListener\('click', submitOrHome\)/.test(N), '放大镜绑定同一函数');
  var fn = N.slice(N.indexOf('function submitOrHome'), N.indexOf('if (heroLogo) heroLogo'));
  ok(/if \(!input\.value\.trim\(\)\)/.test(fn), '先判断有没有输入');
  ok(/location\.href = eng\('engine'\)\.home/.test(fn), '空输入跳当前引擎首页');
  ok(/submitSearch\(\);/.test(fn), '有输入走回车路径');
});

t('新标签页板块：搜索框 / 快捷方式 / 语音输入各自成块，语音关闭即收起', function () {
  var H = readExt('prism-options.html');
  var O = readExt('prism-options.js');
  var start = H.indexOf('id="pageNewtab"');
  var page = H.slice(start, H.indexOf('</section>', start));
  var cards = page.match(/<h3>[^<]+<\/h3>/g) || [];
  eq(cards.join('|'), '<h3>搜索框</h3>|<h3>快捷方式</h3>|<h3>语音输入</h3>',
    '三个板块的名称与顺序');
  ok(/<div class="card-grid grid-newtab">/.test(page), '三张卡片放在自适应网格里');

  var searchCard = page.slice(0, page.indexOf('id="cardShortcuts"'));
  ok(searchCard.indexOf('id="newtabEngine"') > 0, '搜索引擎在搜索框板块');
  ok(searchCard.indexOf('id="newtabSuggest"') > 0, '联想来源在搜索框板块');
  var scCard = page.slice(page.indexOf('id="cardShortcuts"'), page.indexOf('id="cardVoice"'));
  ok(scCard.indexOf('id="showShortcuts"') > 0, '快捷方式独立成块');
  ok(scCard.indexOf('id="newtabEngine"') < 0, '快捷方式板块不含搜索配置');
  ok(!/cardShortcuts'\)\.hidden/.test(O), '快捷方式卡片不随开关收起，关闭时仍可开启');

  // 语音关闭即收起；快捷方式开关就在本卡内，始终保留
  ok(/\$\('cardVoice'\)\.hidden = !!\(res\.voiceConfig && res\.voiceConfig\.enabled === false\)/.test(O),
    '语音块按开关收起');
  ok(/changes\[EXT_KEY\][\s\S]{0,120}\$\('showShortcuts'\)\.checked = !!ext\.showShortcuts/.test(O),
    '其它页切换快捷方式时同步开关状态');
});

t('语音开关：关闭后不出现语音入口，原位置显示搜索', function () {
  var H = readExt('newtab.html');
  var N = readExt('newtab.js');
  var P = readExt('prism-popup.html');
  var PJ = readExt('prism-popup.js');
  var O = readExt('prism-options.js');

  // 弹窗是开关的唯一入口，写入 voiceConfig 时保留 provider
  ok(/id="voiceEnabled"[^>]*aria-label="语音输入"/.test(P), '弹窗有语音开关');
  ok(/vc\.enabled = on/.test(PJ) && /Object\.assign\(\{\}, res\.voiceConfig \|\| \{\}\)/.test(PJ),
    '开关写入 voiceConfig 且保留已有字段');

  // 关闭即不显示语音；同一个位置换成搜索按钮
  ok(/voiceCfg\.enabled === false\) return false/.test(N), '关闭时不满足语音可用条件');
  ok(/micBtn\.hidden = !ok;/.test(N) && /searchGo\.hidden = ok;/.test(N), '麦克风与搜索按钮互斥显示');
  ok(/id="searchGo"[^>]*type="button"/.test(H), '搜索按钮不直接提交表单');
  ok(/class="search-go"[^>]*aria-label="搜索"/.test(H), '搜索按钮有无障碍名称');
  ok(/\.mic-btn,\n  \.search-go \{/.test(H), '两个按钮共用同一套尺寸');

  // 设置页：关掉的功能不出现
  ok(/id="cardVoice"/.test(H) === false && /id="cardVoice"/.test(readExt('prism-options.html')), '语音卡有独立 id');
  ok(/\$\('cardVoice'\)\.hidden = !!\$\(res\.voiceConfig && res\.voiceConfig\.enabled === false\)/.test(O)
    || /\$\('cardVoice'\)\.hidden = !!\(res\.voiceConfig && res\.voiceConfig\.enabled === false\)/.test(O),
    '关闭时隐藏语音分区');
});

t('测试连接：模型、抓取、语音三处配置都能当场验证', function () {
  var H = readExt('prism-options.html');
  var J = readExt('prism-options.js');
  var B = readExt('prism-background.js');

  // 三张配置卡各有一个测试入口，语音与导入/删除同一行
  ok((H.match(/>测试连接<\/button>/g) || []).length >= 3, '模型、抓取、语音都有测试连接');
  var actions = H.slice(H.indexOf('id="voiceTest"'), H.indexOf('</div>', H.indexOf('id="voiceTest"')));
  ok(actions.indexOf('id="voiceImport"') > 0 && actions.indexOf('id="voiceDelete"') > 0,
    '语音的测试连接与导入/删除同一行');
  ok(/id="fetchTest"/.test(H) && /id="fetchStatus"/.test(H), '抓取卡有测试按钮与状态位');

  // 语音：multipart 发静音样本，流式等握手；都在页面内完成，不落盘
  ok(/function testVoice\(\)/.test(J) && /VT\.isStreaming\(id\)/.test(J), '语音按传输类型分别测试');
  ok(/VT\.transcribe\(id, \{ key: key \}/.test(J), 'multipart 用静音样本验证');
  ok(!/voiceConfig:.*test/i.test(J), '测试不改配置');

  // 抓取：后台用固定页面探一次，走 trustedSender 与既有鉴权
  ok(/msg\.type === 'prism:testFetch'/.test(B), '后台处理抓取测试');
  ok(/callFetch\(testCfg, 'https:\/\/example\.com'/.test(B), '抓取测试使用固定目标页');
  ok(/testProvider === 'deepseek' && !testKey/.test(B), 'DeepSeek 抓取测试要求 Key');
});

t('文案一致性：下拉选项不带省略号，同一概念同一个词', function () {
  var H = readExt('prism-options.html');
  var J = readExt('prism-options.js');
  var V = readExt('voice.js');

  // 下拉选项是值，不是动作：省略号只留给进行中的状态（正在聆听…）
  ok(!/自定义…/.test(H + J), '不存在「自定义…」');
  ok(/<option value="custom">自定义<\/option>/.test(H), 'AI 供应商的「自定义」');
  ok(/CUSTOM_OPT/.test(J) && /textContent = '自定义'/.test(J) && /createElement\('option'\)/.test(J), '模型与语音下拉的「自定义」（DOM 构建，不拼 HTML）');

  // 同一概念同一个词：服务商、API Key、API 地址
  ok(H.indexOf('服务提供商') < 0, '不再混用「服务提供商」');
  ok((H.match(/<label for="(key|fetchKey|anysearchKey|voiceKey)">API Key<\/label>/g) || []).length === 4,
    '四个密钥字段都叫 API Key');
  ok(H.indexOf('>密钥<') < 0, '字段标签不再写「密钥」');
  ok(H.indexOf('接口地址') < 0 && J.indexOf('接口地址') < 0, '不再混用「接口地址」');
  ok(V.indexOf('密钥') < 0 || !/new Error\([^)]*密钥/.test(V), '报错文案用 API Key');
});

t('语音设置：自定义供应商从列表进入，导入框按需出现', function () {
  var H = readExt('prism-options.html');
  var J = readExt('prism-options.js');

  // 「自定义」是下拉里的一项，导入框默认隐藏
  ok(/customOpt\.value = CUSTOM_OPT/.test(J) && /customOpt\.textContent = '自定义'/.test(J), '下拉含「自定义」入口');
  ok(/<div class="row" id="voiceCustomRow" hidden>/.test(H), '导入框默认隐藏');
  ok(/\$\('voiceCustomRow'\)\.hidden = !custom/.test(J), '仅选中自定义时显示导入框');

  // 按钮语义：导入 + 删除（只删当前这一条）
  ok(/id="voiceImport"[^>]*>导入<\/button>/.test(H) && /id="voiceDelete"[^>]*>删除<\/button>/.test(H), '按钮为导入/删除');
  ok(/id="voiceTest"[^>]*>测试连接<\/button>/.test(H), '操作行含测试连接');
  ok(H.indexOf('voiceClear') < 0, '不再有「清空导入」');
  ok(/filter\(function \(x\) \{ return x\.id !== id; \}\)/.test(J), '删除只移除当前项');
  ok(/\$\('voiceDelete'\)\.disabled = !isImported\(id\)/.test(J), '非导入项时删除按钮禁用');

  // 文案里不出现实现与部署细节
  var card = H.slice(H.indexOf('<h3>语音输入</h3>'), H.indexOf('</section>', H.indexOf('<h3>语音输入</h3>')));
  ['voice.js', '配置表', '加一条记录', '不随扩展分发', '整段录音', '合规性自行确认'].forEach(function (k) {
    ok(card.indexOf(k) < 0, '界面文案不含「' + k + '」');
  });
});

t('语音：走用户自备凭据，配置表驱动，无内置端点', function () {
  var N = readExt('newtab.js');
  var V = readExt('voice.js');
  var H = readExt('newtab.html');
  var M = JSON.parse(readExt('manifest.json'));

  // 1) 不得残留任何 Bing 内部端点与伪装参数
  ['sr.bing.com', 'clientbuild', 'referer=https', 'Ocp-Apim-Subscription-Key', 'speech.config'].forEach(function (k) {
    ok(N.indexOf(k) < 0, 'newtab.js 不含 ' + k);
  });
  ok(!(M.host_permissions || []).some(function (h) { return h.indexOf('sr.bing.com') >= 0; }),
    'manifest 不再申请 sr.bing.com');

  // 2) 配置表结构：每家供应商都要能独立描述自己
  var vm = require('vm');
  var ctx = { window: {}, Blob: Blob, FormData: function () {}, fetch: function () {} };
  vm.runInNewContext(V, ctx);
  var Vo = ctx.window.OverseasVoice;
  ok(Vo && typeof Vo.ids === 'function' && Vo.ids().length >= 1, '导出供应商列表');
  Vo.ids().forEach(function (id) {
    var p = Vo.providers[id];
    ok(!!p.label, id + ' 有显示名');
    ok(p.kind === 'multipart', id + ' 声明传输类型');
    ok(/^https:\/\//.test(p.endpoint), id + ' 有端点');
    ok(typeof p.parse === 'function', id + ' 有结果解析');
  });
  eq(Vo.providers.deepseek.endpoint, 'https://api.deepseek.com/v1/tools/asr', 'DeepSeek ASR 端点');
  eq(Vo.providers.deepseek.maxMs, 120000, 'DeepSeek 时长上限 120 秒');

  // 3) key 解析：只认调用方传入的 voice 格，不向模型/抓取借
  eq(Vo.resolveKey('deepseek', { key: 'sk-own' }), 'sk-own', 'voice 格有值就用它');
  eq(Vo.resolveKey('deepseek', { key: '' }), '', 'voice 格为空不向别处借');
  eq(Vo.ready('deepseek', { key: '' }), false, '空值视为未配置');
  ok(!('reuseAiKey' in Vo.providers.deepseek), '配置表不含跨功能复用开关');
  ok(!('reuseAiKey' in Vo.providers.openai), 'OpenAI 同样不含复用开关');

  // 4) WAV 封装：44 字节头 + PCM 数据
  var wav = Vo.pcmToWav([new Uint8Array([1, 0, 2, 0])], 16000);
  eq(wav.size, 48, 'WAV 大小 = 44 + PCM 字节数');
  eq(wav.type, 'audio/wav', 'MIME');

  // 5) 导入机制：只收白名单字段、不覆盖内置、非法项丢弃
  ok(Vo.builtinIds.indexOf('deepseek') >= 0, '内置项有 deepseek');
  var okIds = Vo.register([
    { id: 'x1', label: 'X1', kind: 'azure-ws', endpoint: 'wss://example.test/v1',
      params: { a: '{{rand}}', b: '{{conn}}' }, auth: { mode: 'query', param: 'K' } },
    { id: 'deepseek', label: '冒名', kind: 'multipart', endpoint: 'https://evil.test/' },
    { id: 'x2', label: 'X2', kind: 'multipart', endpoint: 'ftp://bad' },
    { id: 'x3', kind: 'nope', endpoint: 'https://ok.test/' }
  ]);
  eq(okIds.join(','), 'x1', '只接受合法的导入项');
  // 本地部署的语音服务通常不配证书：multipart 允许 http，azure-ws 允许 ws；协议须与 kind 对应
  ok(Vo.sanitize({ id: 'lx', kind: 'multipart', endpoint: 'http://127.0.0.1:8000/v1/audio/transcriptions' }), 'multipart 允许 http 端点');
  ok(Vo.sanitize({ id: 'lw', kind: 'azure-ws', endpoint: 'ws://127.0.0.1:9000/v1' }), 'azure-ws 允许 ws 端点');
  eq(Vo.sanitize({ id: 'lx2', kind: 'multipart', endpoint: 'ws://127.0.0.1:9000/v1' }), null, 'multipart 不接受 ws 端点');
  eq(Vo.sanitize({ id: 'lw2', kind: 'azure-ws', endpoint: 'http://127.0.0.1:8000/v1' }), null, 'azure-ws 不接受 http 端点');
  eq(Vo.providers.deepseek.label, 'DeepSeek', '内置项不被覆盖');
  ok([].every.call([Vo.providers.deepseek.endpoint], function (u) { return u.indexOf('evil.test') < 0; }),
    '内置项端点未被篡改');
  ok(Vo.isStreaming('x1') === true, '导入的 azure-ws 被识别为流式');
  ok(Vo.isStreaming('deepseek') === false, 'multipart 不是流式');
  var sn = Vo.sanitize({ id: 'yy', kind: 'multipart', endpoint: 'https://a.test/', extra: 'x' });
  ok(sn && !sn.extra,
    '白名单外的字段被丢弃');
  var sl = Vo.sanitize({ id: 'zz', label: '<img src=x onerror=alert(1)>坏名字</b>', kind: 'multipart', endpoint: 'https://a.test/' });
  ok(sl && !/[<>"'`]/.test(sl.label) && sl.label.length <= 40 && sl.label.length > 0, '导入项 label 去标记字符并限长');
  eq(Vo.sanitize({ id: 'yy2', kind: 'multipart', endpoint: 'https://a.test/' }).label, 'yy2', '未填 label 时回退为 id');
  Vo.resetCustom();
  eq(Vo.ids().join(','), Vo.builtinIds.join(','), 'resetCustom 后只剩内置项');

  // 6) 未配置时麦克风默认隐藏（HTML 里就是 hidden，脚本再按配置显示）
  ok(/id="mic"[^>]*hidden/.test(H), 'mic 按钮默认 hidden');
  ok(/loadVoiceCfg\(\);/.test(N), '载入配置后才决定是否显示');
});

t('关于 · Browser Info 与分享报告', function () {
  var H = readExt('prism-options.html');
  var J = readExt('prism-options.js');
  var U = readExt('ua-report.js');
  var B = readExt('browser-info.js');
  var M = JSON.parse(readExt('manifest.json'));
  var T = readExt('ui-tokens.css');
  var C = readExt('themes.css');
  var si = H.indexOf('<section class="page" data-page="about">');
  var S = H.slice(si, H.indexOf('</section>', si));
  var bStart = S.indexOf('id="cardBrowser"');
  var b = S.slice(bStart, S.indexOf('<div class="card">', bStart));
  var sq = b.indexOf('id="subQuick"'), ma = b.indexOf('id="subAdv"'), mu = b.indexOf('id="subUA"'), mp = b.indexOf('id="subPrivacy"');
  var q = b.slice(sq, ma), advHtml = b.slice(ma, mu), uaHtml = b.slice(mu, mp), pvHtml = b.slice(mp);

  // 单一超大板块：Browser Info（含 Quick Info、先进支持、User-Agent、隐私状态四个小节）
  ok(/<h3>Browser Info<\/h3>/.test(b) && !/User-Agent Info/.test(S) && !/id="cardQuick"/.test(S) && (S.match(/card-full/g) || []).length === 1, '关于页只有一张 Browser Info 超大卡');
  ok(sq > 0 && ma > sq && mu > ma && mp > mu && (b.match(/class="bi-sub"/g) || []).length === 4, '四个小节依次是 Quick Info、先进支持、User-Agent、隐私状态');
  ok(/<h4 class="bi-sub-title">Quick Info<\/h4>/.test(q), 'Quick Info 是 Browser Info 的第一个小节标题');
  ok(/<span class="bi-hero-label">内核版本<\/span>/.test(q) && /<span class="bi-hero-label">操作系统版本<\/span>/.test(q), 'Quick Info 第一行是内核版本与操作系统版本');
  ok(/id="biEngineLogo"[\s\S]{0,300}id="biEngineVal"[\s\S]{0,420}id="biOSLogo"[\s\S]{0,300}id="biOSVal"/.test(q), '内核与系统各带 Logo、版本与补充说明');
  ok(!/id="uaBrowser"|id="uaVersion"|id="uaPlatform"|id="uaDevice"|id="uaArch"/.test(q), '不再罗列浏览器 / 平台 / 设备 / 架构等零散字段');
  ok(!/屏幕|像素比|处理器/.test(q), '环境指标不进入面板');
  ok(/id="biLang"/.test(q) && /id="biAccel"/.test(q) && /id="biZone"/.test(q) && /id="biNet"/.test(q) && /id="biProxy"/.test(q) && /id="biAccount"/.test(q), 'Quick Info 行区展示语言、硬件加速、时区、网络、代理状态、浏览器账号');
  ok(!/DNS 地址|加密 DNS|组策略|默认浏览器|版本更新/.test(q), '扩展读不到的项（DNS / 加密 DNS / 组策略 / 默认浏览器 / 版本更新）不放进界面');
  ok(!/id="uaShare"/.test(q), '分享按钮不在 Quick Info 小节头部');
  ok(/<h4 class="bi-sub-title">先进支持<\/h4>/.test(advHtml) && !/浏览器能力/.test(S), '「浏览器能力」更名为「先进支持」');
  ok(/<h4 class="bi-sub-title">User-Agent<\/h4>/.test(uaHtml) && /<code id="uaRaw">—<\/code>/.test(uaHtml) && /<button[^>]*id="uaCopy"[^>]*>复制 UA<\/button>/.test(uaHtml), 'User-Agent 小节展示原始字符串与复制按钮');
  ok(/<h4 class="bi-sub-title">隐私状态<\/h4>/.test(pvHtml) && /id="biPrivacyGrid"/.test(pvHtml) && /id="biPrivMeta"/.test(pvHtml), '隐私状态小节');
  ok(/<button[^>]*id="uaShare"[^>]*>分享<\/button>/.test(b) && /<button[^>]*class="primary"[^>]*id="uaShare"|<button[^>]*id="uaShare"[^>]*class="primary"/.test(b), '分享按钮为主操作，放在 Browser Info 卡头');
  ok(!/加密DNS|secureDns|dnsOverHttps/i.test(B), '不伪造读不到的加密 DNS');
  ok(/<div class="bi-toast" id="uaStatus" role="status" aria-live="polite"><\/div>/.test(H) && !/bi-share/.test(H), '分享 / 复制反馈改用底部居中 toast，不占卡片头部');
  ok(/\.grid-about \.card-full \{ grid-column: 1 \/ -1; \}/.test(H) && !/\.card-ua/.test(H), 'Browser Info 大卡在关于网格中整宽');
  ok(/\.bi-subs \{ display: flex; flex-direction: column; gap: var\(--ui-gap-block\); \}/.test(H) && /\.bi-sub \{[^}]*padding: var\(--ui-pad-card\);[^}]*background: var\(--ui-surface\);[^}]*\}/.test(H) && /\.bi-sub-title \{/.test(H) && /#cardBrowser > \.card-head \{ margin-bottom: var\(--ui-gap-card\); \}/.test(H), '小节是线框面板，节间 20px / 内边距 20px，卡头下留 16px');
  ok(/\.bi-ua-box code \{[^}]*font-family: var\(--ui-font-mono\)/.test(H), '原始 UA 等宽');
  ok(/<script src="ua-report\.js"><\/script>\s*<script src="browser-info\.js"><\/script>\s*<script src="engines\.js"><\/script>/.test(H), '检测与报告脚本在业务脚本之前加载');

  // 品牌与系统标识：内联 symbol 覆盖浏览器与系统
  ['chrome', 'chromium', 'edge', 'firefox', 'safari', 'opera', 'huawei', 'globe', 'windows', 'apple', 'linux', 'android', 'harmony', 'chromeos'].forEach(function (id) {
    ok(H.indexOf('id="bi-logo-' + id + '"') > 0, '标识 symbol：' + id);
  });
  ok(/function browserLogo\(/.test(B) && /case 'Microsoft Edge': return 'edge'/.test(B) && /case 'Firefox': return 'firefox'/.test(B) && /case '华为浏览器': return 'huawei'/.test(B), '内核 Logo 按浏览器品牌映射');
  ok(/bi-logo-chrome" viewBox="0 0 256 256"><path fill="#fff"/.test(H) && /bi-logo-linux" viewBox="0 0 256 295"><defs>/.test(H) && /bi-logo-apple" viewBox="0 0 256 315"><path fill="currentColor"/.test(H), '浏览器与系统标识使用现成品牌图形（SVG Logos），Apple 用 currentColor 跟随主题');
  ok(/bi-logo-harmony" viewBox="0 0 24 24"><path fill="currentColor"/.test(H) && /bi-logo-chromeos" viewBox="0 0 24 24"><path d=/.test(H), '鸿蒙使用官方字标、ChromeOS 使用现成笔记本图形，均跟随文字色');
  ok(!/bi-g-edge|bi-g-ff|bi-g-safari|bi-g-opera|bi-g-harmony/.test(H), '不再保留手绘品牌标识的渐变定义');
  ok(/var vb = sym\.getAttribute\('viewBox'\)/.test(U) && /iw = img\.naturalWidth \|\| img\.width \|\| 1/.test(U) && /Math\.min\(inner \/ iw, inner \/ ih\)/.test(U), '画布按各标识自身 viewBox 与宽高比居中绘制，不拉伸');
  ok(/logo = 'windows'/.test(B) && /logo = 'apple'/.test(B) && /logo = 'linux'/.test(B) && /logo = 'android'/.test(B) && /logo = 'harmony'/.test(B), '系统 Logo 按操作系统映射');

  // 权限：privacy 读隐私开关；proxy 读代理模式；identity.email 读账号登录态
  ok(Array.isArray(M.permissions) && ['privacy', 'proxy', 'identity', 'identity.email'].every(function (x) { return M.permissions.indexOf(x) >= 0; }), '清单声明 privacy / proxy / identity.email 权限');
  ok(/chrome\.proxy\.settings/.test(B) || /chrome\.proxy/.test(B), '代理状态经 chrome.proxy.settings 读取');
  ok(/getProfileUserInfo\(\{ accountStatus: status \}\)/.test(B) && /'ANY'/.test(B) && /'SYNC'/.test(B), '账号状态经 chrome.identity.getProfileUserInfo 的 ANY / SYNC 读取');

  // 检测脚本：先进支持只列重要能力与最新技术
  ['id: \'prompt\'', 'Prompt API', 'id: \'aiTasks\'', '内置 AI 任务 API', 'id: \'webnn\'', 'WebNN', 'id: \'webmcp\'', 'WebMCP',
   'id: \'webgpu\'', 'id: \'wasm\'', 'id: \'webcodecs\'', 'id: \'webrtc\'', 'WebRTC',
   'id: \'screen\'', '屏幕捕捉 API', 'id: \'webtransport\'', 'WebTransport', 'id: \'wsstream\'', 'WebSocketStream', 'id: \'speculation\'', 'Speculation Rules API',
   'id: \'fsa\'', '文件系统访问 API', 'File System Access API，读写本地文件与目录。', 'id: \'opfs\'', 'OPFS', 'id: \'xr\'', 'WebXR Device API', 'id: \'passkeys\'', '通行密钥', 'id: \'fedcm\'', 'FedCM', 'id: \'digitalCred\'', 'Digital Credentials API',
   'id: \'usb\'', 'WebUSB API', 'id: \'serial\'', 'Web Serial API', 'id: \'hid\'', 'WebHID API', 'id: \'bluetooth\'', 'Web Bluetooth API',
   'id: \'webaudio\'', 'Web Audio API', 'id: \'install\'', 'Web Install API'].forEach(function (s) {
    ok(B.indexOf(s) > 0, '先进支持条目：' + s);
  });
  ok(!/id: 'connected'/.test(B.split('var FEATURE_FOLDERS')[0]) && /FEATURE_FOLDERS/.test(B) && /id: 'connected', kind: 'google', title: 'Connected Devices'/.test(B) && /连接或输出至设备。/.test(B) &&
     /group: 'connected'/.test(B) && (B.match(/group: 'connected'/g) || []).length === 5, 'Connected Devices 是折叠分组：五项仍各自独立检测，点击展开全部');
  ok(!/Web Share|Clipboard|Service Worker|Notifications|Dark Mode/.test(B), '不再展示旧版泛用能力清单');
  ok(!/tag:|'最新'|'重要'|adv-tag/.test(B) && !/adv-tag/.test(H) && !/adv-tag|ftag/.test(U) && !/adv-tag/.test(J), '先进支持不把筛选标准做成界面标签');

  // 隐私状态：chrome.privacy 全部非弃用布尔项 + WebRTC 策略 + DNT/GPC（共 20 项）
  ['services.safeBrowsingExtendedReportingEnabled', 'services.searchSuggestEnabled', 'services.spellingServiceEnabled', 'services.translationServiceEnabled', 'network.networkPredictionEnabled', 'services.alternateErrorPagesEnabled', 'network.webRTCIPHandlingPolicy', 'websites.doNotTrackEnabled', 'websites.thirdPartyCookiesAllowed', 'websites.referrersEnabled', 'websites.hyperlinkAuditingEnabled', 'websites.protectedContentEnabled', 'websites.topicsEnabled', 'websites.fledgeEnabled', 'websites.adMeasurementEnabled', 'services.safeBrowsingEnabled', 'services.autofillAddressEnabled', 'services.autofillCreditCardEnabled', 'services.passwordSavingEnabled'].forEach(function (p) {
    ok(B.indexOf(p) > 0, '隐私选项：' + p);
  });
  ok(!/privacy\.services\.autofillEnabled|services\.autofillEnabled/.test(B), '不读取已弃用的 services.autofillEnabled');
  ok(/function webrtcLeak\(/.test(B) && /function candidateAddr\(/.test(B) && /function webrtcDisplay\(/.test(B) && !/type: 'leak'/.test(B) && !/WebRTC 实际暴露/.test(B) && /Promise\.all\(\[lookup\(def\.path\), leakPromise\]\)/.test(B), 'WebRTC 策略与实测合并为同一项（策略作主值与语气，实测写进说明）');
  ok(!/deviceChecks|设备特征暴露|屏幕特征|处理器与内存|触控能力|group: 'device'/.test(B), '不展示设备特征（屏幕 / 处理器 / 触控）');
  ok(/type: 'gpc'/.test(B) && /navigator\.globalPrivacyControl/.test(B), '全球隐私控制读取 navigator 信号');
  ok(/PRIVACY_GROUPS/.test(B) && /遥测与网络服务/.test(B) && /连接与追踪/.test(B) && /隐私沙盒广告/.test(B) && /浏览器数据与防护/.test(B) && /group: 'report'/.test(B) && /group: 'track'/.test(B) && /group: 'ads'/.test(B) && /group: 'local'/.test(B) && !/group: 'device'/.test(B), '隐私状态分四组：遥测与网络服务 / 连接与追踪 / 隐私沙盒广告 / 浏览器数据与防护');
  ok(/onTone: 'ok', offTone: 'warn'/.test(B), '安全浏览为防护项：开启为绿、关闭才需留意');
  ok(/function privacyApi\(\)/.test(B) && /readSetting\(/.test(B) && /if \(!got\) continue;/.test(B), '读不到的隐私项直接跳过，不显示猜测值');
  ok(/webrtcPolicy/.test(B) && /disable_non_proxied_udp/.test(B) && /default_public_interface_only/.test(B), 'WebRTC IP 策略映射');

  // 令牌与主题：告警色与标签圆角随四套主题
  ok(/--ui-warn: #9d5d00/.test(T) && !/--ui-chip-radius/.test(T), 'Fluent 默认告警色令牌，无多余标签圆角令牌');
  ok(/--ui-warn: #b06000/.test(C) && /--ui-warn: #9a5b00/.test(C) && /--ui-warn: #b25e00/.test(C), 'Chrome / Acorn / Immersive 覆盖告警色');
  ok(!/--ui-chip-radius/.test(C), '主题不再保留未使用的标签圆角令牌');
  ok(/\.pv-item\[data-tone="warn"\] \.pv-state \{ color: var\(--ui-warn\); \}/.test(H) && /\.pv-item\[data-tone="ok"\] \.pv-state \{ color: var\(--ui-ok\); \}/.test(H) && !/\.pv-dot/.test(H), '隐私状态文字按语气着色，不用整块底色');
  ok(/\.pv-item \{[\s\S]{0,140}display: flex; align-items: flex-start; gap: var\(--ui-gap-attach\);/.test(H) && /\.pv-mark \{[\s\S]{0,180}width: 18px; height: 18px; margin-top: 1px;[\s\S]{0,160}border-radius: 50%;/.test(H) && /\.pv-item\[data-tone="ok"\] \.pv-mark \{[^}]*background: var\(--ui-ok\);/.test(H) && /\.pv-item\[data-tone="warn"\] \.pv-mark \{[^}]*background: var\(--ui-warn\);/.test(H) && /\.pv-item\[data-tone="neutral"\] \.pv-mark::after \{[\s\S]{0,80}background: var\(--ui-text-3\);/.test(H) && /\.pv-item\[data-tone="warn"\] \.pv-mark::after \{[\s\S]{0,100}width: 1\.5px; height: 8px; border-radius: 1px; background: var\(--ui-on-accent\);/.test(H), '隐私状态改成先进支持同款圆点标记：18px 圆（ok 绿底白勾 / warn 橙底白竖线 / neutral 灰框横线）');
  ok(/class="pv-legend"/.test(H) && /<i class="warn"><\/i>注意<\/span>/.test(H) && /<i class="ok"><\/i>友好<\/span>/.test(H) && /<i class="neutral"><\/i>默认<\/span>/.test(H) && /\.pv-legend i\.warn \{ background: var\(--ui-warn\); \}/.test(H) && /\.pv-legend i\.ok \{ background: var\(--ui-ok\); \}/.test(H) && /\.pv-legend i\.neutral \{ background: var\(--ui-text-3\); \}/.test(H) && !/开启 \/ 需留意/.test(H) && !/橙色表示开启或需留意/.test(H), '隐私状态用与先进支持同款图例，文案精简为 注意 / 友好 / 默认（橙 / 绿 / 灰）');
  ok(/var pLgX = hx \+ 106/.test(U) && /t\.warn, '注意'/.test(U) && /t\.ok, '友好'/.test(U) && /t\.strokeStrong, '默认'/.test(U) && !/开启 \/ 需留意/.test(U), '分享图隐私状态标题行带同款图例（注意 / 友好 / 默认）');
  ok(/\.adv-desc \{[\s\S]{0,160}text-wrap: pretty;/.test(H) && /\.pv-desc \{[\s\S]{0,160}text-wrap: pretty;/.test(H), '说明文字用 text-wrap: pretty 避免末行孤字');
  ok(/\.bi-meta \{[\s\S]{0,200}font-variant-numeric: tabular-nums;/.test(H), '计数用等宽数字');
  ok(/\.adv-folder:hover \{ background-image: linear-gradient\(var\(--ui-fill-neutral\), var\(--ui-fill-neutral\)\); \}/.test(H) && /\.adv-folder:hover \.adv-chevron \{ border-color: var\(--ui-text-2\); \}/.test(H), 'Connected Devices 折叠磁贴有悬停 / 按下反馈');
  ok(/var lgX = bIn \+ 106/.test(U) && /var pLgX = hx \+ 106/.test(U) && /var lgX2 = lgX \+ 8 \+ ctx\.measureText\('W3C 标准'\)\.width \+ 16;/.test(U), '海报两处图例与标题间距加宽（圆点左缘距标题 14px），两枚图例间距按文字实测宽度计算');
  ok(/\.pv-groups \{ display: flex; flex-direction: column; gap: var\(--ui-gap-block\); \}/.test(H) && /\.pv-group-title \{/.test(H) && /\.pv-grid \{ display: grid; grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); gap: var\(--ui-gap-card-tight\); \}/.test(H) && /\.pv-item \{[\s\S]{0,120}padding: var\(--ui-gap-card-tight\);[\s\S]{0,100}background: var\(--ui-surface-muted\);/.test(H) && !/\.pv-group \{/.test(H) && /\.pv-head \{ display: flex; align-items: baseline; justify-content: space-between; gap: var\(--ui-gap-attach\); \}/.test(H), '隐私状态：每项是一块淡色无边色块（同先进支持），按组用标题分隔，不再有整组底色');
  ok(/\.bi-hero, \.bi-facts \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); gap: var\(--ui-gap-card-tight\); \}/.test(H) && /\.bi-tile \{[^}]*border: 0;[^}]*background: var\(--ui-surface-muted\);[^}]*\}/.test(H), 'Quick Info 小节：两张主卡 + 四张事实小卡，都是淡色无边色块');
  ok(/\.adv-item \{[\s\S]{0,180}padding: var\(--ui-gap-card-tight\);[\s\S]{0,120}background: var\(--ui-surface-muted\);/.test(H) && /\.adv-grid \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); gap: var\(--ui-gap-card-tight\); \}/.test(H), '先进支持二十四项：折叠时 19 + 分组 = 4 列 × 5 行，展开时 5 项子网格');
  ok(!/id: 'accel'/.test(B) && /kind: 'google'/.test(B) && /kind: 'w3c'/.test(B), '先进支持不再混入综合判断项（硬件加速留在 Quick Info），每项标注 W3C 或 Google 主导');
  ok(/data-kind', f\.kind \|\| 'w3c'/.test(J) && /conic-gradient\(from 210deg, #4285f4/.test(H) && /adv-legend/.test(H) && /W3C 标准/.test(H) && /Google 主导 \/ 社区草案/.test(H), 'Google 主导条目用炫彩圆点，W3C 条目保持原样式，并给出图例');
  ok(/info\.featureCount \+ ' \/ ' \+ allFeats\.length \+ ' 项可用'/.test(J) && /allFeats\.filter\(function \(f\) \{ return !f\.group; \}\)/.test(J) && /var onCount = kids\.filter\(function \(k\) \{ return k\.on; \}\)\.length;/.test(J), '总数与可用数按 24 个 API 计算：折叠组本身不计数，展开后 5 项各自计数');
  ok(/adv-folder/.test(J) && /aria-expanded/.test(J) && /advKids\.hidden = open/.test(J) && /featureFolders/.test(J) && /id="biAdvChildren" hidden/.test(H) && /\.adv-children \{[\s\S]{0,120}grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/.test(H) && /\.adv-children\[hidden\] \{ display: none; \}/.test(H), 'Connected Devices 渲染为可折叠分组：默认收起，点击 / 键盘展开 5 项子网格');
  ok(/function drawMark\(ctx, t, cx, cy, on, rainbow\)/.test(U) && /createConicGradient/.test(U) && /feats\[ai\]\.kind === 'google'/.test(U) && /W3C 标准/.test(U) && /Google 主导 \/ 社区草案/.test(U), '分享图同样按归属绘制炫彩圆点并带图例');
  ok(/\.bi-ua-box \{[^}]*border: 0;[^}]*background: var\(--ui-surface-muted\);[^}]*\}/.test(H), 'User-Agent 原文放在淡色无边色块里');
  ok(/@container \(max-width: 860px\) \{[\s\S]{0,160}\.adv-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); \}/.test(H), '先进支持 / 隐私状态网格随容器宽度收窄');

  // 全局细节：授权页焦点与提示色、状态 live region、细滚动条、测试连接文案统一
  var PERM = readExt('permission.html'), PERMJ = readExt('permission.js'), POP = readExt('prism-popup.html');
  ok(/button:focus-visible \{ outline: 2px solid var\(--ui-accent\); outline-offset: 2px; \}/.test(PERM) && /#msg\[data-tone="err"\] \{ color: var\(--ui-danger\); \}/.test(PERM) && /#msg\[data-tone="ok"\] \{ color: var\(--ui-ok\); \}/.test(PERM) && /msg\.setAttribute\('data-tone', 'err'\)/.test(PERMJ) && /msg\.setAttribute\('data-tone', 'ok'\)/.test(PERMJ) && /<div id="msg" role="status"><\/div>/.test(PERM), '麦克风授权页：补焦点环，等待 / 成功 / 失败三态按语气着色并带 live region');
  ok(/html \{ scrollbar-width: thin; scrollbar-color: var\(--ui-stroke-strong\) transparent; \}/.test(H) && /scrollbar-width: thin; scrollbar-color: var\(--ui-stroke-strong\) transparent; \}/.test(POP) && /<span class="status" id="status" role="status"><\/span>/.test(H) && /id="statusSave" role="status"/.test(H) && /id="fetchStatus" role="status"/.test(H) && /id="voiceImportStatus" role="status"/.test(H), '设置页与弹窗统一细滚动条；测试 / 保存状态声明为 role=status');
  ok(/setStatus\('status', '正在测试…'\)/.test(J) && /setStatus\('status', '已连接：'/.test(J) && /setStatus\('status', '连接失败：/.test(J) && /setStatus\('fetchStatus', '连接失败：/.test(J) && /setStatus\('voiceImportStatus', '连接失败：/.test(J) && !/连接测试中|测试失败：/.test(J), '三处「测试连接」状态文案统一为 正在测试… / 已连接 / 连接失败：原因');

  ok(/<symbol id="bi-logo-ladybird" viewBox="-2179 -1774 4358 3548">/.test(H) && /id="bi-lb-a" /.test(H) && /stroke="url\(#bi-lb-f\)"/.test(H) && /fill="none" stroke-width="225"/.test(H) && /case 'Ladybird': return 'ladybird'/.test(B), 'Ladybird 官方 logomark 已内联为 symbol（渐变 id 带 bi-lb- 前缀，属性自包含以支持海报 canvas 渲染）');
  // 脚本联动：采集 / 绘制 / 分享 / 面板渲染
  ok(/window\.UAReport = \{/.test(U) && /parseUA: parseUA/.test(U) && /collect: collect/.test(U) && /buildBlob: buildBlob/.test(U) && /shareReport: shareReport/.test(U), 'UAReport 暴露解析 / 采集 / 生成 / 分享');
  ok(/window\.BrowserInfo = \{/.test(B) && /inspect: inspect/.test(B) && /featuresSync: featuresSync/.test(B), 'BrowserInfo 暴露检测与同步能力');
  ok(/window\.BrowserInfo && window\.BrowserInfo\.featuresSync/.test(U) && /ctx\.fillText\('先进支持'/.test(U), '分享图与面板共用先进支持判定');
  ok(/var compact = feats\.length > 12;/.test(U) && /var acols = compact \? 4 : 3;/.test(U) && /var maxShow = compact \? 28 : 12;/.test(U) && /var dense = feats\.length > 24;/.test(U), '分享图先进支持超过 12 项时改为 4 列紧凑卡，超过 24 项进一步收紧行高');
  ok(/collectAsync: collectAsync/.test(U) && /base\.bi = bi/.test(U) && /var bi = info\.bi \|\| \{\}/.test(U), '分享图重新采集 BrowserInfo.inspect()，与面板读同一份数据');
  ok(/ctx\.fillText\('Browser Info', PAD \+ 66, 84\)/.test(U) && /ctx\.fillText\('内核版本'/.test(U) && /ctx\.fillText\('操作系统版本'/.test(U) && /ctx\.fillText\('隐私状态'/.test(U), '分享图包含标题、内核 / 系统与隐私状态，与面板一致');
  ok(/ctx\.fillText\('先进支持', bIn, row1Y \+ 42\)/.test(U) && /bi\.privacySummary/.test(U) && /groups\.forEach\(function \(g\) \{[\s\S]{0,120}pOrdered\.push\(p\)/.test(U), '分享图展示先进支持、隐私项（按组顺序排列）与需留意计数');
  ok(/var W = 1620, H = 1080;/.test(U) && /var scale = 1\.5;/.test(U) && /canvas\.width = Math\.round\(W \* scale\)/.test(U) && /var PAD = 64, CW = W - PAD \* 2, RIGHT = W - PAD;/.test(U), '分享图为 3:2 横版海报（1620×1080，1.5× 导出 2430×1620）');
  ok(/function drawSubCard\(/.test(U) && /drawSubCard\(ctx, t, tx, ty, acw, ath\)/.test(U) && /drawSubCard\(ctx, t, px, py, pTileW, pTileH\)/.test(U), '分享图里先进支持 / 隐私项 / UA 代码条都是卡片内小卡');
  ok(/var row2Y = 564, row2H = 316;/.test(U) && /var row3Y = 904, row3H = 92;/.test(U) && /浏览器环境报告 · 本地生成/.test(U) && /themeName \|\| 'Fluent'\) \+ ' · '/.test(U), '分享图版式：身份卡 + 先进支持并排 → 隐私状态通栏 → UA 通栏 → 页脚');
  ok(/ctx\.fillText\('Browser Info', PAD \+ 66, 84\)/.test(U) && /roundRect\(ctx, PAD, 48, 48, 48, 12\)/.test(U) && /drawPill\(ctx, t, RIGHT, 102,/.test(U), '分享图页头：品牌标 + 标题 + 时间 / 主题胶囊');
  ok(/function drawDecor\(/.test(U) && /\[200, 280, 360\]\.forEach/.test(U) && /ctx\.globalAlpha = a1/.test(U), '分享图背景有主题色细线圆环装饰');
  ok(/var segW = compact \? 10 : 16, segGap = compact \? 2 : 4/.test(U) && /var pSegW = 14, pSegGap = 3/.test(U), '先进支持可用度与隐私状态用分段条可视化');
  ok(/var pCols = 4, pGapX = 8, pGapY = 6;/.test(U) && /var pTileW = \(pInner - pGapX \* \(pCols - 1\)\) \/ pCols;/.test(U) && /var pRows = Math\.max\(1, Math\.ceil\(pOrdered\.length \/ pCols\)\);/.test(U) && /var pTileH = Math\.max\(28, \(pAvailH - pGapY \* \(pRows - 1\)\) \/ pRows\);/.test(U) && /var pcol = pi % pCols, prow = Math\.floor\(pi \/ pCols\);/.test(U) && !/pStep/.test(U), '分享图隐私状态改用与先进支持同一套 4 列小卡网格：按组排序、按行数均分行高（20 项 → 4 列 × 5 行、高 40、间距 8/6）');
  ok(/uaBoxW = RIGHT - 28 - uaBoxX/.test(U) && /原始身份字符串/.test(U), 'User-Agent 为通栏：左侧标签 + 右侧等宽代码框');
  ok(/var fcol = fi % 3, frow = Math\.floor\(fi \/ 3\);/.test(U) && /\['代理状态'/.test(U) && /\['浏览器账号'/.test(U) && /fitText\(ctx, facts\[fi\]\[1\], 190\)/.test(U), '分享图身份卡事实区改为 3 列 × 2 行，含代理与账号');
  ok(/loadSymbol\(/.test(U) && /bi-logo-/.test(U) && /currentColor/.test(U), '分享图复用面板的内联 SVG 标识');
  ok(/lastIndexOf\(' '\)/.test(U), 'UA 换行优先在空格处断开');
  ok(/function drawBackdrop\(/.test(U) && /#0a59f7/.test(U) && /#317af7/.test(U) && /#5291ff/.test(U), '分享图按四套主题分别绘制');
  ok(/g\('--ui-card-radius'/.test(U) && /g\('--ui-font'/.test(U) && /g\('--ui-accent'/.test(U) && /g\('--ui-weight-heading'/.test(U), '分享图圆角 / 字体 / 强调色 / 字重取自主题令牌');
  ok(/navigator\.canShare\(\{ files: \[file\] \}\)/.test(U) && /downloadBlob\(blob, filename\)/.test(U) && /method: 'download'/.test(U), '分享优先系统分享，不支持时下载 PNG');
  ok(/renderBrowserInfo\(\);[\s\S]{0,40}bindUAActions\(\);/.test(J) && /window\.BrowserInfo\.inspect\(\)/.test(J) && /window\.UAReport\.shareReport\(\)/.test(J) && !/shareReport\(window\.UAReport\.collect/.test(J) && /生成中…/.test(J), '关于页初始化检测并绑定分享 / 复制；分享时重新采集');
  ok(/info\.privacyGroups \|\| \[\]/.test(J) && /createNode\('div', 'pv-group'\)/.test(J) && /createNode\('div', 'pv-group-title', g\.title\)/.test(J) && /createNode\('span', 'pv-state', p\.value\)/.test(J) && /function pvMark\(tone\)/.test(J) && /item\.appendChild\(pvMark\(tone\)\)/.test(J) && /createNode\('div', 'pv-text'\)/.test(J) && !/pv-dot/.test(J), '面板按组渲染隐私状态：每项带先进支持式圆点标记 + 名称 / 状态 / 说明');
  ok(!/pv-tri/.test(J) && !/\.pv-mark svg\.pv-tri/.test(H) && /\.pv-item\[data-tone="warn"\] \.pv-mark::after \{[\s\S]{0,100}width: 1\.5px; height: 8px; border-radius: 1px; background: var\(--ui-on-accent\);/.test(H) && /\.pv-item\[data-tone="neutral"\] \.pv-mark::after \{[\s\S]{0,100}width: 8px; height: 1\.5px; border-radius: 1px; background: var\(--ui-text-3\);/.test(H) && /if \(tone !== 'ok'\) return mark;/.test(J), 'warn 标记改为白竖线：与 neutral 灰横线同几何（1.5×8 圆角条）旋转 90°，ok 才生成勾的 SVG');
  ok(/function drawToneMark\(ctx, t, cx, cy, tone\)/.test(U) && /drawToneMark\(ctx, t, px \+ 18, pcy, p\.tone \|\| 'neutral'\)/.test(U) && /tone === 'warn' \? t\.warn : t\.ok/.test(U) && /ctx\.moveTo\(cx, cy - 2\.2\);[\s\S]{0,80}ctx\.lineTo\(cx, cy \+ 2\.2\);/.test(U) && !/ctx\.arc\(cx, cy \+ 2\.3/.test(U) && !/3\.2, 0, Math\.PI \* 2/.test(U), '分享图隐私条目同样用圆点标记（ok 绿勾 / warn 与灰横线同长的白竖线 / neutral 灰横线）');
  ok(/function fillRow\(/.test(J) && /if \(!data \|\| !data\.text\) \{ row\.hidden = true; return; \}/.test(J), '缺数据的行直接隐藏，不显示占位猜测值');
  ok(/fillRow\('biRowProxy', 'biProxy', info\.rows\.proxy\)/.test(J) && /fillRow\('biRowAccount', 'biAccount', info\.rows\.account\)/.test(J), '代理与账号行由检测结果填入');
  ok(/data-tone', 'warn'|var sum = info\.privacySummary/.test(J) && /项需留意/.test(J), '隐私状态给出需留意计数');
  ok(/el\.className = 'bi-toast' \+ \(text \? ' on' : ''\) \+ \(isError \? ' err' : ''\)/.test(J) && /clearTimeout\(uaStatusTimer\)/.test(J) && /}, 3200\);/.test(J), '分享 / 复制反馈以 toast 呈现并自动收起');

  // 纯函数：内核 / 系统 / WebRTC 策略 / GPU 名称（vm 直接跑）
  var vm = require('vm');
  var ctx = { window: {}, navigator: { language: 'zh-CN', languages: ['zh-CN', 'zh'] } };
  vm.runInNewContext(U, ctx);
  vm.runInNewContext(B, ctx);
  var R = ctx.window.UAReport;
  var BI = ctx.window.BrowserInfo;

  var winUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';
  var win = R.parseUA(winUA);
  eq(win.browser, 'Microsoft Edge', 'Edge 识别'); eq(win.engine, 'Blink', 'Edge 引擎 Blink');
  eq(win.os, 'Windows', 'Windows 识别'); eq(win.osVersion, '10 / 11', 'Windows 版本'); eq(win.arch, 'x64', 'Windows 架构');
  var ffUA = 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:135.0) Gecko/20100101 Firefox/135.0';
  var ff = R.parseUA(ffUA);
  eq(ff.browser, 'Firefox', 'Firefox 识别'); eq(ff.engine, 'Gecko', 'Gecko 引擎'); eq(ff.os, 'Linux', 'Linux 识别'); eq(ff.arch, 'x64', 'Linux x64');
  var sfUA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Safari/605.1.15';
  var sf = R.parseUA(sfUA);
  eq(sf.browser, 'Safari', 'Safari 识别'); eq(sf.os, 'macOS', 'macOS 识别'); eq(sf.osVersion, '10.15.7', 'macOS 版本'); eq(sf.device, 'Mac', 'Mac 设备');
  var andUA = 'Mozilla/5.0 (Linux; Android 17; Pixel 9 Pro Build/AP4A.250105.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36';
  var and = R.parseUA(andUA);
  eq(and.os, 'Android', 'Android 识别'); eq(and.osVersion, '17', 'Android 版本'); eq(and.device, 'Pixel 9 Pro', 'Android 机型'); eq(and.browser, 'Chrome', 'Android Chrome');
  var hwUA = 'Mozilla/5.0 (Phone; OpenHarmony 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36 ArkWeb/4.1.6.1 Mobile HuaweiBrowser/5.0.4.300';
  var hw = R.parseUA(hwUA);
  eq(hw.browser, '华为浏览器', '华为浏览器识别'); eq(hw.os, 'HarmonyOS', '鸿蒙识别'); eq(hw.device, '鸿蒙手机', '鸿蒙设备');
  var lbUA = 'Mozilla/5.0 (X11; Linux x86_64) Ladybird/2026.51.2 AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
  var lb = R.parseUA(lbUA);
  eq(lb.browser, 'Ladybird', 'Ladybird 识别（不被内部 Chrome/ 抢走）'); eq(lb.browserVersion, '2026.51.2', 'Ladybird 版本');
  eq(lb.engine, 'LibWeb', 'Ladybird 引擎为 LibWeb，不是 Blink'); eq(lb.os, 'Linux', 'Ladybird 运行在 Linux'); eq(lb.arch, 'x64', 'Linux x64');
  var eLb = BI.engineDisplay(lb, null, lbUA);
  eq(eLb.logo, 'ladybird', 'Ladybird 使用官方 logomark 标识'); eq(eLb.main, 'LibWeb', 'LibWeb 不拿 Ladybird 年份当内核版本');
  eq(eLb.sub, 'Ladybird 2026.51.2', '内核副行显示 Ladybird 版本');

  // 内核 / 系统展示（含 Logo、版本与 Client Hints 校正）
  var eEdge = BI.engineDisplay(win, { fullVersionList: [{ brand: 'Microsoft Edge', version: '143.0.3650.96' }, { brand: 'Chromium', version: '143.0.3650.96' }], uaFullVersion: '143.0.3650.96' }, winUA);
  eq(eEdge.logo, 'edge', 'Edge 标识'); eq(eEdge.main, 'Blink 143', '内核版本取 Chromium 主版本'); eq(eEdge.sub, 'Microsoft Edge 143.0.3650.96', '内核副行带浏览器完整版本');
  var opUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 OPR/117.0.0.0';
  var eOp = BI.engineDisplay(R.parseUA(opUA), null, opUA);
  eq(eOp.logo, 'opera', 'Opera 标识'); eq(eOp.main, 'Blink 133', 'Opera 内核版本取 Chrome/ 而不是外壳版本'); eq(eOp.sub, 'Opera 117.0.0.0', 'Opera 副行显示外壳版本');
  var eFf = BI.engineDisplay(ff, null, ffUA);
  eq(eFf.logo, 'firefox', 'Firefox 标识'); eq(eFf.main, 'Gecko 135', 'Gecko 主版本取 Firefox 版本'); eq(eFf.sub, 'Firefox 135.0', 'Firefox 副行');
  var eSf = BI.engineDisplay(sf, null, sfUA);
  eq(eSf.logo, 'safari', 'Safari 标识'); eq(eSf.main, 'WebKit 18', 'WebKit 主版本');
  var eHw = BI.engineDisplay(hw, null, hwUA);
  eq(eHw.logo, 'huawei', '华为浏览器标识'); eq(eHw.main, 'Blink 114', '鸿蒙浏览器内核版本取 Chrome/114');

  var oWin = BI.osDisplay(win, { platformVersion: '15.0.0' });
  eq(oWin.logo, 'windows', 'Windows 标识'); eq(oWin.main, 'Windows 11', 'platformVersion ≥ 13 判为 Windows 11'); eq(oWin.sub, 'PC · x64', '系统副行带设备与架构');
  eq(BI.osDisplay(win, { platformVersion: '10.0.0' }).main, 'Windows 10', 'platformVersion 10 判为 Windows 10');
  eq(BI.osDisplay(win, null).main, 'Windows 10 / 11', '没有 Client Hints 时保留 UA 的 10 / 11');
  var oMac = BI.osDisplay(sf, { platformVersion: '15.4.0' });
  eq(oMac.logo, 'apple', 'macOS 标识'); eq(oMac.main, 'macOS 15.4', 'macOS 版本取 Client Hints 前两段');
  var oLin = BI.osDisplay(ff, { platformVersion: '6.8.0' });
  eq(oLin.logo, 'linux', 'Linux 标识'); eq(oLin.main, 'Linux 6.8', 'Linux 内核版本');
  var oAnd = BI.osDisplay(and, { platformVersion: '17' });
  eq(oAnd.logo, 'android', 'Android 标识'); eq(oAnd.main, 'Android 17', 'Android 版本'); eq(oAnd.sub, 'Pixel 9 Pro', 'Android 机型');
  eq(BI.osDisplay(hw, null).logo, 'harmony', '鸿蒙标识');
  eq(BI.osDisplay(and, null).logo, 'android', 'Android 标识（无 hints）');

  // WebRTC 策略 / GPU 名称 / 语言展示
  eq(BI.webrtcPolicy('default').tone, 'warn', '默认 WebRTC 策略视为需留意');
  eq(BI.webrtcPolicy('default_public_and_private_interfaces').tone, 'warn', '暴露内网 IP 需留意');
  eq(BI.webrtcPolicy('default_public_interface_only').text, '仅公网 IP', '仅公网 IP 文案');
  eq(BI.webrtcPolicy('disable_non_proxied_udp').tone, 'ok', '禁用非代理 UDP 为隐私友好');
  eq(BI.webrtcPolicy('unknown'), null, '未知策略不显示');
  eq(BI.gpuShort('ANGLE (Intel, Intel(R) UHD Graphics 620 (0x5917) Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'Intel(R) UHD Graphics 620', 'GPU 名称去掉 ANGLE 包装与接口后缀');
  eq(BI.gpuShort('ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11)'), 'NVIDIA GeForce RTX 4060 Laptop GPU', 'NVIDIA GPU 名称');
  eq(BI.gpuShort('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'), 'SwiftShader', 'SwiftShader 判为软件渲染名称');
  eq(BI.gpuShort('ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)'), 'Apple M3', 'Apple GPU 名称');
  eq(BI.langDisplay(['zh-CN', 'zh']).text, '中文（中国） · zh-CN', '浏览器语言展示本地名称与代码');

  // 代理模式 / 账号状态展示（纯函数）
  eq(BI.proxyDisplay({ mode: 'direct' }).text, '直连', '代理直连');
  eq(BI.proxyDisplay({ mode: 'system' }).text, '跟随系统', '代理跟随系统');
  eq(BI.proxyDisplay({ mode: 'auto_detect' }).text, '自动检测（WPAD）', '代理自动检测');
  eq(BI.proxyDisplay({ mode: 'pac_script', pacScript: { url: 'https://x/p.pac' } }).text, 'PAC 脚本', 'PAC 脚本');
  eq(BI.proxyDisplay({ mode: 'pac_script', pacScript: { url: 'https://x/p.pac' } }).title, 'https://x/p.pac', 'PAC 标题带脚本地址');
  var fxProxy = BI.proxyDisplay({ mode: 'fixed_servers', rules: { singleProxy: { scheme: 'socks5', host: '127.0.0.1', port: 7890 } } });
  eq(fxProxy.text, '固定代理 · 127.0.0.1:7890', '固定代理显示主机与端口');
  eq(fxProxy.title, 'socks5://127.0.0.1:7890', '固定代理标题带协议');
  eq(BI.proxyDisplay({ mode: 'weird' }), null, '未知代理模式不显示');
  eq(BI.accountDisplay({ email: '', id: '' }, null).text, '未登录', '空账号信息判未登录');
  eq(BI.accountDisplay({ email: 'alice@example.com', id: '1' }, { email: '', id: '' }).text, '已登录 · 未开启同步', '已登录未同步');
  eq(BI.accountDisplay({ email: 'alice@example.com', id: '1' }, { email: 'alice@example.com', id: '1' }).text, '已登录 · 同步已开启', '已登录已同步');
  ok(!/alice@example\.com/.test(BI.accountDisplay({ email: 'alice@example.com', id: '1' }, { email: 'alice@example.com', id: '1' }).title) && !/maskEmail/.test(B), '账号结果不包含、不显示邮箱，代码里没有打码展示');
  eq(BI.candidateAddr('candidate:1 1 udp 2122260223 192.168.1.5 54321 typ host generation 0').addr, '192.168.1.5', 'ICE 候选 IP 判为暴露');
  eq(BI.candidateAddr('candidate:1 1 udp 2122260223 8f2a3b4c.local 54321 typ host').mdns, true, 'ICE 候选 .local 判为 mDNS 隐藏');
  eq(BI.candidateAddr('candidate:1 1 udp 2122260223 0.0.0.0 54321 typ host'), null, '0.0.0.0 不算暴露');
  eq(BI.candidateAddr(''), null, '空候选忽略');

  // WebRTC 策略 + 实测合并展示
  var polDef = BI.webrtcPolicy('default');
  var m1 = BI.webrtcDisplay(polDef, { value: '可见 192.168.8.127 等', tone: 'warn' });
  eq(m1.value, '默认策略', '策略是功能状态，作主值'); eq(m1.tone, 'warn', '颜色跟策略'); eq(m1.desc, '可见 192.168.8.127 等。', '实际可见直接写进说明，不加来源前缀');
  var m2 = BI.webrtcDisplay(polDef, { value: '已隐藏（mDNS）', tone: 'ok' });
  eq(m2.value, '默认策略', '主值仍是策略'); eq(m2.tone, 'warn', '颜色不跟实际结果变'); eq(m2.desc, '已隐藏（mDNS）。', '实际隐藏直接写进说明');
  var m3 = BI.webrtcDisplay(BI.webrtcPolicy('disable_non_proxied_udp'), { value: '未获取到地址', tone: 'neutral' });
  eq(m3.value, '已禁用', '策略值作主值'); eq(m3.tone, 'ok', '策略语气保留'); eq(m3.desc, '未获取到地址。', '获取不到地址直接写进说明');
  var m4 = BI.webrtcDisplay(null, { value: '已隐藏（mDNS）', tone: 'ok' });
  eq(m4.value, '已隐藏（mDNS）', '没有策略读值时退回实际结果'); eq(m4.tone, 'ok', '没有策略时按实际语气'); eq(m4.desc, '未读取到 WebRTC 策略。', '没有策略时说明写实情');
  eq(BI.webrtcDisplay(polDef, null).desc, '控制 WebRTC 可向网站暴露多少本地地址。', '没有实际结果时说明写该策略的作用');
  eq(BI.webrtcDisplay(null, null), null, '两者都没有时不显示');

  // 能力探测：有 API 才为 true，硬件加速跟随 GPU 判定
  ctx.LanguageModel = function () {};
  ctx.Translator = function () {};
  ctx.navigator = {
    language: 'zh-CN', languages: ['zh-CN'], gpu: {}, credentials: {}, ml: {}, xr: {},
    storage: { getDirectory: function () {} }, usb: {}, serial: {}, hid: {}, bluetooth: {},
    mediaDevices: { getDisplayMedia: function () {} }, install: function () {}
  };
  ctx.document = { modelContext: {} };
  ctx.window.showOpenFilePicker = function () {};
  ctx.HTMLScriptElement = { supports: function (k) { return k === 'speculationrules'; } };
  ctx.WebAssembly = { instantiate: function () {} };
  ctx.PublicKeyCredential = function () {};
  ctx.VideoEncoder = function () {};
  ctx.VideoDecoder = function () {};
  ctx.RTCPeerConnection = function () {};
  ctx.WebTransport = function () {};
  ctx.WebSocketStream = function () {};
  ctx.IdentityCredential = function () {};
  ctx.DigitalCredential = function () {};
  ctx.AudioContext = function () {};
  var flags = BI.featuresSync();
  ok(flags.prompt && flags.aiTasks && flags.webnn && flags.webmcp && flags.webgpu && flags.wasm && flags.webcodecs &&
     flags.webrtc && flags.screen && flags.webtransport && flags.wsstream && flags.speculation && flags.fsa && flags.opfs && flags.xr &&
     flags.passkeys && flags.fedcm && flags.digitalCred &&
     flags.usb && flags.serial && flags.hid && flags.bluetooth && flags.webaudio && flags.install,
     '二十四项先进支持全部探测为真');
  eq(BI.FEATURES.length, 24, '先进支持共 24 项');
  eq(BI.FEATURES.filter(function (f) { return f.kind === 'w3c'; }).length, 12, 'W3C 标准 12 项');
  eq(BI.FEATURES.filter(function (f) { return f.kind === 'google'; }).length, 12, 'Google 主导 / 社区草案 12 项');
  eq(BI.FEATURE_FOLDERS.length, 1, '可折叠分组 1 个');
  eq(BI.FEATURE_FOLDERS[0].title, 'Connected Devices', '分组标题 Connected Devices');
  eq(BI.FEATURES.filter(function (f) { return f.group === 'connected'; }).length, 5, 'Connected Devices 下含 5 个独立 API');
  var ft = BI.FEATURES.map(function (f) { return f.title; });
  eq(ft.filter(function (t, i) { return ft.indexOf(t) !== i; }).length, 0, '先进支持名称互不重复');
  delete ctx.LanguageModel; delete ctx.Translator; delete ctx.navigator.gpu; delete ctx.navigator.ml; delete ctx.navigator.xr;
  delete ctx.navigator.storage; delete ctx.navigator.usb; delete ctx.navigator.serial; delete ctx.navigator.hid; delete ctx.navigator.bluetooth;
  delete ctx.navigator.mediaDevices; delete ctx.navigator.install;
  delete ctx.document.modelContext; delete ctx.window.showOpenFilePicker;
  delete ctx.HTMLScriptElement; delete ctx.RTCPeerConnection; delete ctx.WebTransport; delete ctx.WebSocketStream;
  delete ctx.IdentityCredential; delete ctx.DigitalCredential; delete ctx.AudioContext;
  var flags2 = BI.featuresSync({ accel: true });
  eq(flags2.prompt, false, '没有 Prompt API 时为 false');
  eq(flags2.aiTasks, false, '没有内置 AI 任务 API 时为 false');
  eq(flags2.webnn, false, '没有 WebNN 时为 false');
  eq(flags2.webmcp, false, '没有 WebMCP 时为 false');
  eq(flags2.webgpu, false, '没有 WebGPU 时为 false');
  eq(flags2.webrtc, false, '没有 WebRTC 时为 false');
  eq(flags2.screen, false, '没有屏幕捕获时为 false');
  eq(flags2.webtransport, false, '没有 WebTransport 时为 false');
  eq(flags2.wsstream, false, '没有 WebSocketStream 时为 false');
  eq(flags2.speculation, false, '没有推测规则时为 false');
  eq(flags2.opfs, false, '没有 OPFS 时为 false');
  eq(flags2.xr, false, '没有 WebXR 时为 false');
  eq(flags2.fedcm, false, '没有 FedCM 时为 false');
  eq(flags2.digitalCred, false, '没有数字凭证时为 false');
  eq(flags2.usb, false, '没有 WebUSB 时为 false');
  eq(flags2.serial, false, '没有 Web Serial 时为 false');
  eq(flags2.hid, false, '没有 WebHID 时为 false');
  eq(flags2.bluetooth, false, '没有 Web Bluetooth 时为 false');
  eq(flags2.install, false, '没有 Web Install 时为 false');
});

t('关于 · 隐私状态检测：读 chrome.privacy，读不到的项跳过', function () {
  var B = readExt('browser-info.js');
  var vm = require('vm');
  function set(v) { return { get: function (o, cb) { cb({ value: v, levelOfControl: 'controllable_by_this_extension' }); } }; }
  var ctx = {
    window: {},
    navigator: { language: 'zh-CN', languages: ['zh-CN'], globalPrivacyControl: false },
    setTimeout: setTimeout,
    chrome: {
      privacy: {
        services: {
          safeBrowsingExtendedReportingEnabled: set(false),
          searchSuggestEnabled: set(true),
          spellingServiceEnabled: set(false),
          translationServiceEnabled: set(false),
          alternateErrorPagesEnabled: set(true),
          safeBrowsingEnabled: set(true),
          autofillAddressEnabled: set(true),
          autofillCreditCardEnabled: set(true),
          passwordSavingEnabled: set(true)
        },
        network: { networkPredictionEnabled: set(true), webRTCIPHandlingPolicy: set('default') },
        websites: {
          doNotTrackEnabled: set(false), thirdPartyCookiesAllowed: set(false),
          referrersEnabled: set(true), hyperlinkAuditingEnabled: set(true), protectedContentEnabled: set(false),
          topicsEnabled: set(false), fledgeEnabled: set(false), adMeasurementEnabled: set(false)
        }
      }
    }
  };
  vm.runInNewContext(B, ctx);
  var BI = ctx.window.BrowserInfo;
  return BI.privacyChecks().then(function (items) {
    eq(items.length, 20, '20 项都能读到（WebRTC 策略与实测合并为 1 项，无实测时仍保留策略项）');
    eq(items.map(function (x) { return x.group; }).join(','), 'report,report,report,report,report,report,track,track,track,track,track,track,track,ads,ads,ads,local,local,local,local', '隐私项按用途归入四组');
    eq(BI.PRIVACY_GROUPS.map(function (g) { return g.title; }).join(','), '遥测与网络服务,连接与追踪,隐私沙盒广告,浏览器数据与防护', '分组标题');
    eq(byId('alternerr').value, '已开启', '使用网络服务协助解决导航错误');
    eq(byId('referrer').value, '已发送', 'referer 标头发送中'); eq(byId('referrer').tone, 'warn', '发送 referer 标头需留意');
    eq(byId('hyperping').tone, 'warn', '超链接审核开启需留意');
    eq(byId('protected').value, '已关闭', '受保护内容的标识符关闭'); eq(byId('protected').tone, 'ok', '关闭标识符为隐私友好');
    eq(byId('safe').value, '已开启', '安全浏览开启'); eq(byId('safe').tone, 'ok', '安全浏览开启为保护状态');
    eq(byId('addrfill').tone, 'warn', '保存并填写地址开启需留意');
    eq(byId('cardfill').tone, 'warn', '保存并填写付款方式开启需留意');
    eq(byId('pwd').tone, 'warn', '提示保存密码开启需留意');
    function byId(id) { return items.filter(function (x) { return x.id === id; })[0]; }
    eq(byId('sber').value, '已关闭', '安全浏览扩展报告关闭'); eq(byId('sber').tone, 'ok', '关闭为隐私友好'); ok(byId('sber').title === '安全浏览扩展报告' && /浏览器提供商/.test(byId('sber').desc) && !/Google/.test(B) && !/增强型保护/.test(B), '名称与浏览器设置统一为「安全浏览扩展报告」，不与安全浏览保护级别混淆，描述不写死 Google');
    eq(byId('suggest').value, '已开启', '搜索联想开启'); eq(byId('suggest').tone, 'warn', '开启需留意');
    eq(byId('webrtc').title, 'WebRTC IP 处理策略', 'WebRTC 合并项用策略原名'); eq(byId('webrtc').value, '默认策略', '无实测时退回策略值'); eq(byId('webrtc').tone, 'warn', '默认策略需留意');
    eq(byId('dnt').value, '未开启', 'DNT 未开启'); eq(byId('dnt').tone, 'neutral', 'DNT 未开启为中性');
    eq(byId('gpc').value, '未开启', 'GPC 未开启'); eq(byId('gpc').tone, 'neutral', 'GPC 未开启为中性');
    eq(byId('cookies').value, '已阻止', '第三方 Cookie 已阻止'); eq(byId('cookies').tone, 'ok', '已阻止为隐私友好');
    eq(items.filter(function (x) { return x.tone === 'warn'; }).length, 9, '宽松项计数：搜索建议 / 预加载网页 / 导航错误 / WebRTC / referer / 超链接审核 / 地址与付款方式填充 / 提示保存密码');
    ok(byId('suggest').title === '改进搜索建议' && byId('translate').title === '使用翻译服务' && byId('netpred').title === '预加载网页' && byId('topics').title === '广告主题' && byId('fledge').title === '网站建议的广告' && byId('dnt').title === '随浏览流量发送“请勿追踪”请求' && byId('gpc').title === '全球隐私控制（GPC）' && byId('protected').title === '受保护内容的标识符' && byId('hyperping').title === '使用超链接审核' && byId('pwd').title === '提示保存密码' && byId('cardfill').title === '保存并填写付款方式', '隐私项名称与 Chrome 设置用词一致');
    ok(items.every(function (x) { return x.title && x.desc && x.value && x.tone; }), '每项都有名称、说明、状态与语气');
    var titles = items.map(function (x) { return x.title; });
    eq(titles.filter(function (t, i) { return titles.indexOf(t) !== i; }).length, 0, '隐私项名称互不重复');
    ok(!/网页翻译服务|预加载页面|获取受保护内容的唯一标识符|全局隐私控制|WebRTC 本地 IP|增强型保护/.test(B), '不再保留歧义或自造的旧名称');
    // 只提供 DNT 设置、且浏览器没有 GPC 属性时：其余项直接省略，只留 DNT
    ctx.chrome.privacy = { websites: { doNotTrackEnabled: set(true) } };
    ctx.navigator.globalPrivacyControl = undefined;
    return BI.privacyChecks();
  }).then(function (items) {
    eq(items.map(function (x) { return x.id; }).join(','), 'dnt', '读不到的隐私项被移除；GPC 属性不存在时不显示、不当作未开启');
    eq(items[0].value, '已开启', 'DNT 开启'); eq(items[0].tone, 'ok', 'DNT 开启为隐私友好');
    // GPC 属性为布尔值时才显示
    ctx.navigator.globalPrivacyControl = false;
    return BI.privacyChecks();
  }).then(function (items) {
    eq(items.map(function (x) { return x.id; }).join(','), 'dnt,gpc', 'GPC 属性存在时正常显示');
    eq(items[1].value, '未开启', 'GPC 未开启'); eq(items[1].tone, 'neutral', 'GPC 未开启为中性');
  });
});

t('关于页：显示开发者名称，不再显示功能项', function () {
  var O = readExt('prism-options.html');
  // 从 section 本体开始取（导航里的 <a data-page="about"> 在更前面，会截到别的卡片）
  var i = O.indexOf('<section class="page" data-page="about">');
  ok(i > 0, '取到关于页 section');
  var card = O.slice(i, O.indexOf('</section>', i));

  ok(/<span>开发者<\/span><span>Pro Max S Ultra<\/span>/.test(card), '显示开发者名称');
  ok(!/<span>功能<\/span>/.test(card), '不再显示「功能」项');
  // 名称与版本保留，且版本仍由脚本按 manifest 填充
  ok(/<span>名称<\/span><span>Overseas<\/span>/.test(card), '名称仍在');
  ok(/<span>版本<\/span><span id="extVersion">/.test(card), '版本仍在且可动态填充');
});

t('Bing 类别：加入地图与学术', function () {
  var vm = require('vm');
  var ctx = { window: {}, URLSearchParams: URLSearchParams, encodeURIComponent: encodeURIComponent };
  vm.runInNewContext(readExt('engines.js'), ctx);
  var bing = ctx.window.OverseasEngines.engines.bing;
  var keys = Object.keys(bing.categories);

  eq(keys.join(','), 'web,images,videos,maps,academic,dict', '六个类别按站内顺序');
  eq(bing.categories.maps.label, '地图', '地图文案');
  eq(bing.categories.academic.label, '学术', '学术文案');
  eq(bing.categories.maps.base, 'https://cn.bing.com/maps?q=', '地图地址');
  eq(bing.categories.academic.base, 'https://cn.bing.com/academic/search?q=', '学术地址');
  ok(bing.categories.maps.placeholder.indexOf('{name}') >= 0, '地图占位符引用服务名');
  ok(bing.categories.academic.placeholder.indexOf('{name}') >= 0, '学术占位符引用服务名');
  eq(bing.categories.dict.noTranslate, true, '词典不参与翻译（由分类字段声明，不写死键名）');

  // 分类只有一个来源：HTML 里不再复制按钮，脚本按配置键序生成
  var H = readExt('newtab.html');
  var N = readExt('newtab.js');
  eq((H.match(/data-cat="/g) || []).length, 0, 'HTML 不复制分类按钮');
  ok(/Object\.keys\(e\.categories\)/.test(N), '键序即界面顺序');
});

t('多语言搜索：文字放不下就整段隐藏，不做缩写', function () {
  var H = readExt('newtab.html');
  var J = readExt('newtab.js');

  // 原语：容器 .fit-row + 文字块 .fit-label，组件不算宽度、不写断点
  ok(/<span class="lang-label fit-label">多语言搜索<\/span>/.test(H), '文字块标了 .fit-label');
  ok(H.indexOf('<div class="search-tools fit-row">') >= 0, '行标了 .fit-row');
  ok(H.indexOf('.fit-row.is-compact .fit-label { display: none; }') >= 0, '收起规则由原语提供');
  ok(/aria-label="多语言搜索"/.test(H), '开关有无障碍名称');

  ok(/function fitOptionalText\(row\)/.test(J), '有通用的收放函数');
  ok(/function naturalWidth\(el\)/.test(J), '按 max-content 量每个子块的自然宽');
  ok(/el\.style\.width = 'max-content'/.test(J), '量的是"想要多宽"，不是被挤压后的宽');
  ok(/fitOptionalText\(searchToolsEl\);\s*var overflow = catNavEl\.scrollWidth/.test(J),
    '量溢出之前先定文字收放');
  ok(H.indexOf('@container') < 0, '不依赖容器查询断点');

  // 不再用缩写顶替
  ok(H.indexOf('content: "多语"') < 0, '没有「多语」缩写');
  ok(!/font-size:\s*0;/.test(H), '没有用 font-size:0 压字');

  // 展开/收起会改变这一行宽度，类别栏箭头要重新判断
  ok(/if \(wasOn !== langSearch\) setTimeout\(syncCatLayout, 260\)/.test(J),
    '开关后重新判断类别是否溢出');
});

t('图标：引擎用 SVG，扩展图标为 PNG 且不得有位图残留', function () {
  var fs = require('fs'), path = require('path');
  var dir = path.join(__dirname, '..', 'icons');
  var read = function (f) { return fs.readFileSync(path.join(dir, f), 'utf8'); };

  // 引擎图标改为 SVG
  ['quark.svg', 'yuanbao.svg', 'douyin.svg'].forEach(function (f) {
    ok(fs.existsSync(path.join(dir, f)), '引擎图标 ' + f + ' 在包内');
  });
  ['quark-96.png', 'yuanbao-72.png', 'douyin-96.png'].forEach(function (f) {
    ok(!fs.existsSync(path.join(dir, f)), '已移除位图 ' + f);
  });

  // SVG 不得带白色背景块，否则深色模式下是一块白板
  ['quark.svg', 'yuanbao.svg', 'douyin.svg'].forEach(function (f) {
    var svg = read(f);
    ok(!/M0 0H1024V1024H0Z/.test(svg), f + ' 没有整幅白色背景');
    ok(/viewBox="0 0 1024 1024"/.test(svg), f + ' 使用统一视口');
    ok(/fill-rule="evenodd"|fill="#00CC70"/.test(svg), f + ' 保留镂空或实心结构');
  });

  // 夸克的白洞必须是镂空（evenodd），元宝的白区是实心白
  ok(/fill-rule="evenodd"/.test(read('quark.svg')), '夸克内嵌形状为镂空');
  ok(/fill="#fff"/.test(read('yuanbao.svg')), '元宝白区为实心白');

  // 扩展图标仍为 PNG（manifest 不支持 SVG）
  ['16', '32', '48', '128'].forEach(function (n) {
    ok(fs.existsSync(path.join(dir, 'prism-' + n + '.png')), '扩展图标 prism-' + n + '.png 在包内');
  });
});

t('AI 页：卡片级操作与页面级操作各自归位', function () {
  var H = readExt('prism-options.html');
  var J = readExt('prism-options.js');

  // 测试按钮与它的状态在卡片内
  var card = H.slice(H.indexOf('data-page="ai"'), H.indexOf('</section>', H.indexOf('data-page="ai"')));
  ok(/class="card-actions"[\s\S]{0,200}id="test"/.test(card), '测试连接在卡片内');
  ok(/class="card-actions"[\s\S]{0,300}id="status"/.test(card), '测试状态在卡片内');

  // 保存与它的状态在页面底部
  var actions = H.slice(H.indexOf('class="actions"', H.indexOf('data-page="ai"')));
  ok(/class="actions"[\s\S]{0,160}id="save"/.test(actions), '保存在页面底部');
  ok(/class="actions"[\s\S]{0,200}id="statusSave"/.test(actions), '保存状态在保存按钮旁');

  // 保存流程只写 statusSave，测试流程只写 status
  ok(/setStatus\('statusSave', problem/.test(J), '保存校验反馈到保存状态');
  ok(/setStatus\('statusSave', err \|\| '已保存'/.test(J), '保存结果反馈到保存状态');
  ok(/if \(problem\) \{\s*setStatus\('status', problem, 'err'\);\s*return;/.test(J), '测试校验仍用卡片内状态');
  ok(/setStatus\('status', '已连接：/.test(J), '测试结果仍在卡片内状态');

  // 主按钮不再加粗（否则并排时显得更高）
  var css = H.slice(H.indexOf('button.primary {'), H.indexOf('button.primary {') + 200);
  ok(!/font-weight/.test(css), '主按钮与次要按钮同字重');
});

t('样式令牌：所有界面只引用 ui-tokens.css', function () {
  var T = readExt('ui-tokens.css');
  var PAGES = ['prism-options.html', 'prism-popup.html', 'permission.html', 'newtab.html'];

  // 1) 每个界面都必须引入令牌文件
  PAGES.forEach(function (f) {
    ok(/<link rel="stylesheet" href="ui-tokens.css">/.test(readExt(f)), f + ' 引入 ui-tokens.css');
  });

  // 2) 设置类页面不再自带 :root（否则又会各写一份）
  ['prism-options.html', 'prism-popup.html'].forEach(function (f) {
    ok(!/:root\s*\{/.test(readExt(f)), f + ' 不自带 :root');
  });

  // 3) 关键令牌必须存在
  ['--ui-gap-title: 12px', '--ui-gap-para: 8px', '--ui-gap-block: 20px',
   '--ui-gap-attach: 8px', '--ui-fs-body: 14px', '--ui-fs-caption: 12px',
   '--ui-control-h: 32px', '--ui-radius-card: 8px'].forEach(function (line) {
    ok(T.indexOf(line) >= 0, '定义 ' + line.split(':')[0]);
  });

  // 4) 引用完整性：页面用到的每个 --ui-* 都必须已定义（拼错会静默失效）
  var defined = {};
  (T.match(/--ui-[a-z0-9-]+(?=\s*:)/g) || []).forEach(function (k) { defined[k] = 1; });
  PAGES.forEach(function (f) {
    var used = readExt(f).match(/var\(--ui-[a-z0-9-]+\)/g) || [];
    var missing = used.map(function (u) { return u.slice(4, -1); })
                      .filter(function (k) { return !defined[k]; });
    eq(missing.join(','), '', f + ' 引用的令牌均已定义');
  });

  // 5) 字号与行高不得写死（几何常量不在此列）
  ['prism-options.html', 'prism-popup.html', 'permission.html'].forEach(function (f) {
    var css = readExt(f);
    ok(!/font-size:\s*\d+px/.test(css), f + ' 字号走令牌');
    ok(!/line-height:\s*\d+px/.test(css), f + ' 行高走令牌');
  });

  // 6) 曾经两页各有一份、值还不同的颜色：统一后只允许一份
  ok(/#107c5a/.test(T), '成功色定义在令牌文件');
  ok(!/#0f7b0f/.test(readExt('prism-popup.html')), '面板不再保留自己的成功色');
});

t('标题到内容必须比段落之间更远', function () {
  var O = readExt('prism-options.html');
  var T = readExt('ui-tokens.css');
  // 标题 → 首块内容
  ok(/\.lead \{[^}]*margin: var\(--ui-gap-title\) 0 var\(--ui-gap-card\)/.test(O), '卡片说明用标题间距');
  ok(/\.card h2 \+ \.row \{ margin-top: var\(--ui-gap-title\); \}/.test(O), '标题后控件行用标题间距');
  ok(/\.kv:first-of-type \{ padding-top: 0; \}/.test(O), '列表首行上内边距归零，不与 margin 叠加');
  // 段落之间
  ok(/\.note \+ \.note \{ margin-top: var\(--ui-gap-para\); \}/.test(O), '并列说明用段间距');
  // 核心原则：标题间距必须严格大于段间距（从令牌取值比较，不是恒真断言）
  var titleGap = +(T.match(/--ui-gap-title:\s*(\d+)px/) || [])[1];
  var paraGap = +(T.match(/--ui-gap-para:\s*(\d+)px/) || [])[1];
  ok(titleGap > paraGap, '标题间距 ' + titleGap + 'px 必须大于段间距 ' + paraGap + 'px');
  // 块间距必须大于标题间距，否则字段和标题混在一起
  var blockGap = +(T.match(/--ui-gap-block:\s*(\d+)px/) || [])[1];
  ok(blockGap > titleGap, '块间距 ' + blockGap + 'px 必须大于标题间距 ' + titleGap + 'px');
});

t('样式令牌：所有界面只引用 ui-tokens.css', function () {
  var T = readExt('ui-tokens.css');
  var PAGES = ['prism-options.html', 'prism-popup.html', 'permission.html', 'newtab.html'];

  // 1) 每个界面都必须引入令牌文件
  PAGES.forEach(function (f) {
    ok(/<link rel="stylesheet" href="ui-tokens.css">/.test(readExt(f)), f + ' 引入 ui-tokens.css');
  });

  // 2) 设置类页面不再自带 :root（否则又会各写一份）
  ['prism-options.html', 'prism-popup.html'].forEach(function (f) {
    ok(!/:root\s*\{/.test(readExt(f)), f + ' 不自带 :root');
  });

  // 3) 关键令牌必须存在
  ['--ui-gap-title: 12px', '--ui-gap-para: 8px', '--ui-gap-block: 20px',
   '--ui-gap-attach: 8px', '--ui-fs-body: 14px', '--ui-fs-caption: 12px',
   '--ui-control-h: 32px', '--ui-radius-card: 8px'].forEach(function (line) {
    ok(T.indexOf(line) >= 0, '定义 ' + line.split(':')[0]);
  });

  // 4) 引用完整性：页面用到的每个 --ui-* 都必须已定义（拼错会静默失效）
  var defined = {};
  (T.match(/--ui-[a-z0-9-]+(?=\s*:)/g) || []).forEach(function (k) { defined[k] = 1; });
  PAGES.forEach(function (f) {
    var used = readExt(f).match(/var\(--ui-[a-z0-9-]+\)/g) || [];
    var missing = used.map(function (u) { return u.slice(4, -1); })
                      .filter(function (k) { return !defined[k]; });
    eq(missing.join(','), '', f + ' 引用的令牌均已定义');
  });

  // 5) 字号与行高不得写死（几何常量不在此列）
  ['prism-options.html', 'prism-popup.html', 'permission.html'].forEach(function (f) {
    var css = readExt(f);
    ok(!/font-size:\s*\d+px/.test(css), f + ' 字号走令牌');
    ok(!/line-height:\s*\d+px/.test(css), f + ' 行高走令牌');
  });

  // 6) 曾经两页各有一份、值还不同的颜色：统一后只允许一份
  ok(/#107c5a/.test(T), '成功色定义在令牌文件');
  ok(!/#0f7b0f/.test(readExt('prism-popup.html')), '面板不再保留自己的成功色');
});



t('排版一致性：同语义的距离、字号与令牌必须统一', function () {
  var O = readExt('prism-options.html');
  var P = readExt('prism-popup.html');
  var PM = readExt('permission.html');
  var N = readExt('newtab.html');
  var css = function (x) { return x.slice(x.indexOf('<style>'), x.indexOf('</style>')); };

  // 字号：不得写死，且令牌值不低于最小可读 12px、不含体系外的 13px
  var T = readExt('ui-tokens.css');
  var TOKEN_SIZES = (T.match(/--ui-fs-[a-z]+:\s*(\d+)px/g) || []).map(function (x) { return +x.match(/(\d+)/)[1]; });
  ok(TOKEN_SIZES.length > 0 && TOKEN_SIZES.every(function (x) { return x >= 12; }), '令牌字号不低于 12px');
  ok(TOKEN_SIZES.indexOf(13) < 0, '令牌里没有 13px');
  [['options', O], ['popup', P], ['permission', PM]].forEach(function (pair) {
    ok(!/font-size:\s*\d+px/.test(css(pair[1])), pair[0] + ' 字号全部来自令牌');
  });

  // 12px 说明文字行高统一 18px（中文 1.5 倍），不再有 16/18/21 三种
  ok(/\.hint \{[^}]*line-height: var\(--ui-lh-caption\)/.test(O), 'hint 用说明行高令牌');
  ok(/\.lead \{[^}]*line-height: var\(--ui-lh-caption\)/.test(O), 'lead 用说明行高令牌');
  ok(/\.note \{[^}]*line-height: var\(--ui-lh-caption\)/.test(O), 'note 用说明行高令牌');
  ok(/\.edge-result-note \{[^}]*line-height: var\(--ui-lh-caption\)/.test(O), 'Edge 结果说明用同一行高令牌');

  // 贴附距离：同一令牌
  ok(/\.hint \{[^}]*margin-top: var\(--ui-gap-attach\)/.test(O), 'hint 贴附用同一令牌');
  var headCss = O.slice(O.indexOf('.edge-result-head'), O.indexOf('.edge-result-head') + 220);
  ok(/margin-bottom: var\(--ui-gap-attach\)/.test(headCss), '结果标题贴附用同一令牌');

  // 控件高度：同一令牌
  ok(/\.edge-switch \{\s*height: var\(--ui-btn-h\)/.test(O), '切换按钮用按钮高度令牌');
  ok(/min-height: var\(--ui-btn-h\)/.test(N) && /\.sc-actions button \{[^}]*border-radius: var\(--ui-btn-radius\)/.test(N) && /\.sc-actions button \{[^}]*font-weight: var\(--ui-btn-weight\)/.test(N), '快捷方式弹窗按钮用按钮令牌（高度/圆角/字重）');
  ok(/height: var\(--ui-btn-h\)/.test(PM) && /border-radius: var\(--ui-btn-radius\)/.test(PM), '权限页主按钮走按钮令牌');
  // Bing 复刻区（.cat-bar 等）跟随 Bing 自身样式，只查自绘控件
  var scCss = N.slice(N.indexOf('.sc-modal'), N.indexOf('.sc-foot-note') + 400);
  ok(scCss.indexOf('.sc-actions') > 0, '取到快捷方式弹窗样式段');
  ok(!/height: 30px|min-height: 34px/.test(O + PM + scCss), '自绘控件没有 30/34 中间高度');

  // 颜色：只在令牌文件里定义一次，页面不得重复写值
  ok(/--ui-text: #242424/.test(T), '主文字色定义在令牌');
  ok(/--ui-text-2: #616161/.test(T), '次级文字色定义在令牌');
  ok(/--ui-stroke: rgba\(0, 0, 0, 0\.08\)/.test(T), '描边定义在令牌');
  [['options', O], ['popup', P], ['permission', PM]].forEach(function (pair) {
    ok(!/#242424|#616161/.test(pair[1]), pair[0] + ' 不重复定义文字色');
  });

  // 面板行内边距上下对称
  ok(/padding: var\(--ui-row-pad-y\) calc\(var\(--ui-gap-card\) - var\(--ui-row-gutter\)\);/.test(P), '面板行内边距上下对称且走组件令牌');
  ok(!/padding: var\(--ui-gap-title\) var\(--ui-gap-card\) var\(--ui-gap-attach\)/.test(P), '面板无不对称行内边距');

  ok(/box-shadow: var\(--ui-card-shadow\)/.test(PM) && /border-radius: var\(--ui-card-radius\)/.test(PM), '权限页卡片走卡片令牌，深浅色由令牌接管');
});

t('来源说明图标按原比例显示', function () {
  var H = readExt('newtab.html');
  var css = H.slice(H.indexOf('.sug li.tag img'), H.indexOf('.sug li.tag b {'));
  ok(/width: 14px;/.test(css) && /height: 14px;/.test(css), '统一 14×14 容器');
  ok(/object-fit: contain;/.test(css), '容器内按原比例缩放，不拉伸');
});

t('AI抖音：预置引擎 + 分类参数', function () {
  var N = readExt('newtab.js');
  var E = readExt('engines.js');
  var OH = readExt('prism-options.html');
  var OJ = readExt('prism-options.js');
  ok(/douyin: \{/.test(E) && /so\.douyin\.com\/s\?keyword=/.test(E), 'AI抖音引擎与搜索地址在配置表内');
  ok(/general: \{ label: '综合'/.test(E) && /ai_search: \{ label: 'AI搜索'/.test(E), '五个分类齐全');
  ok(/live: \{ label: '直播'/.test(E) && /user: \{ label: '用户'/.test(E), '分类文案齐全');
  ok(/var cat = e\.categories\[currentCat\] \? currentCat : catKeys\(e\)\[0\]/.test(N) && /e\.suffix\(cat\)/.test(N), '提交时只传生效分类');
  ok(/suffix: function \(cat\)/.test(E) && /return '&pd=' \+ \(cat \|\| 'general'\);/.test(E), '分类写 pd');
  ok(!/in_tfs|douyinNoLogin/.test(E + N), '不附加任何登录 / 风控相关参数');
  ok(/aweme\/v1\/m_web\/search\/sug/.test(E), 'AI抖音联想接口在表内');
  ok(/sug_list/.test(E) && /\[i\]\.content/.test(E), '按 sug_list[].content 解析联想');
  ok(/app_name: 'website_douyin_search'/.test(E) && /aid: '581610'/.test(E), '联想接口参数完整');
  ok(/label: 'AI抖音'/.test(E), '设置页显示名统一为 AI抖音');
  ok(/placeholder: '在 \{name\}中搜索'/.test(E), '综合占位符用 {name}（拉丁开头保留空格）');
  ok(/<select id="newtabEngine"><\/select>/.test(OH) && /<select id="newtabSuggest"><\/select>/.test(OH), '下拉留空，由配置生成');
  ok(/fillSelect\('newtabEngine', EC\.searchIds/.test(OJ) && /fillSelect\('newtabSuggest', EC\.suggestIds/.test(OJ), '设置页从共享配置生成选项');
  var body = (OJ.match(/function pickFrom\(ids, v\) \{([\s\S]*?)\}/) || [])[1];
  var pick = new Function('ids', 'v', body);
  eq(pick(['bing', 'douyin'], 'douyin'), 'douyin', '保存 AI抖音 不会被写回 bing');
  eq(pick(['bing'], 'douyin'), 'bing', '不在能力列表则回落首项');
  var M = JSON.parse(readExt('manifest.json'));
  ok((M.host_permissions || []).some(function (h) { return h.indexOf('so.douyin.com') >= 0; }), 'AI抖音联想域名已授权');
  ok(!/id="douyinNoLogin"/.test(OH) && !/id="douyinNoLogin"/.test(readExt('prism-popup.html')), '不再有 AI抖音免登录开关');
  ok(require('fs').existsSync(require('path').join(__dirname, '..', 'icons', 'douyin.svg')), 'AI抖音图标在包内');
});

t('工具栏面板覆盖所有可直接开关的功能', function () {
  var OH = readExt('prism-options.html');
  var P = readExt('prism-popup.html');
  ['showShortcuts', 'edgeStoreInject'].forEach(function (id) {
    ok(new RegExp('id="' + id + '"').test(OH), '设置页有 ' + id);
    ok(new RegExp('id="' + id + '"').test(P), '工具栏面板有 ' + id);
  });
  ok(!/quarkNoLogin|douyinNoLogin|免登录/.test(OH + P), '设置页与面板不含免登录开关');
});

t('扩展搜索：已移除 Bing 版本切换旁的夸克入口', function () {
  var C = readExt('prism-content.js');
  ok(!/est_quark/.test(C), '内容脚本不再注入入口');
  ok(!/mountQuarkSwitch/.test(C), '相关函数已移除');
  var CSS = readExt('prism-content.css');
  ok(!/#est_quark/.test(CSS), '样式已移除');
  var H = readExt('prism-options.html');
  ok(!/id="quarkJump"/.test(H), '设置项已移除');
});

/* ---------- 接口形态：Chat Completions 与 Responses 双支持 ---------- */
t('接口形态：以 /responses 结尾走 Responses，其余走 Chat', function () {
  eq(prism.apiKind('https://api.openai.com/v1/responses'), 'responses', '/responses 应识别为 Responses');
  eq(prism.apiKind('https://api.openai.com/v1/responses/'), 'responses', '尾部斜杠也应识别');
  eq(prism.apiKind('https://api.openai.com/v1/chat/completions'), 'chat', 'chat 端点');
  eq(prism.apiKind('https://api.deepseek.com/v1'), 'chat', 'base URL 默认 chat');
});

t('模型列表地址：去掉具体端点后拼 /models', function () {
  eq(prism.modelsUrl('https://api.deepseek.com/v1/chat/completions'), 'https://api.deepseek.com/v1/models', 'chat 端点');
  eq(prism.modelsUrl('https://api.openai.com/v1/responses'), 'https://api.openai.com/v1/models', 'responses 端点');
  eq(prism.modelsUrl('https://api.deepseek.com/v1'), 'https://api.deepseek.com/v1/models', 'base URL');
});

t('Responses 响应解析：output 里取 message 的 output_text', function () {
  var data = { output: [
    { type: 'reasoning', summary: [] },
    { type: 'message', role: 'assistant', content: [
      { type: 'output_text', text: '你好' },
      { type: 'output_text', text: '世界' }
    ] }
  ] };
  eq(prism.responsesText(data), '你好世界', '应拼接多段 output_text');
  eq(prism.responsesText({ output_text: '直接给' }), '直接给', '优先用 output_text 便利字段');
  eq(prism.responsesText({}), '', '空响应返回空串');
});

t('Responses 请求构造：system 转 instructions，其余转 input', function () {
  var p = prism.responsesPayload({ model: 'gpt-4o-mini' }, [
    { role: 'system', content: '规则A' },
    { role: 'user', content: '问题' }
  ]);
  eq(p.model, 'gpt-4o-mini', '模型透传');
  eq(p.instructions, '规则A', 'system 应转成 instructions');
  eq(p.input.length, 1, 'system 不应出现在 input 里');
  eq(p.input[0].role, 'user', 'user 保留');
  ok(!('temperature' in p), 'Responses 不带自定义 temperature（部分模型会 400）');
});

t('Chat Completions 解析仍可用（回归）', function () {
  eq(prism.chatText({ choices: [{ message: { content: '好的' } }] }), '好的', '字符串内容');
  eq(prism.chatText({ choices: [{ message: { content: [{ text: 'A' }, { text: 'B' }] } }] }), 'AB', '分段内容');
  eq(prism.chatText({}), '', '空响应返回空串');
});

/* ---------- 信息架构锁：AI 与 Prism 是两个同级顶级项 ----------
 * 用户定的边界：AI = 全局模型配置（所有 AI 功能共用），Prism = 其中一个功能。
 * 不要把 Prism 挂在 AI 下面，也不要把模型字段塞回 prismConfig。 */
function readExt(name) {
  return require('fs').readFileSync(require('path').join(__dirname, '..', name), 'utf8');
}

t('IA 锁：设置页侧栏的 AI 与 Prism 是并列顶级项', function () {
  var H = readExt('prism-options.html');
  var nav = H.slice(H.indexOf('<nav class="tabs"'), H.indexOf('</nav>'));
  ok(/data-page="ai"/.test(nav), '顶栏导航应有顶级项 AI');
  ok(/data-page="prism"/.test(nav), '顶栏导航应有顶级项 Prism');
  // 两个顶级项之间不允许出现嵌套结构（子菜单）
  ok(!/<ul|<li|class="sub-nav"/.test(nav), '顶栏导航不应出现子菜单嵌套');
  var aiIdx = nav.indexOf('data-page="ai"');
  var siIdx = nav.indexOf('data-page="prism"');
  ok(aiIdx >= 0 && siIdx > aiIdx, 'AI 在前、Prism 在后，两层同深度');
  // 页面主体同样必须是两个独立 section
  ok(/<section[^>]*data-page="ai"[^>]*>/.test(H), 'AI 应有独立分区');
  ok(/<section[^>]*data-page="prism"[^>]*>/.test(H), 'Prism 应有独立分区');
});

t('IA 锁：弹窗只放能当场开关的功能，不放配置入口', function () {
  var H = readExt('prism-popup.html');
  var cards = (H.match(/class="top-card"/g) || []).length;
  eq(cards, 3, '弹窗三张卡：Prism + 新标签页 + 增强功能');
  ok(!/id="openModel"/.test(H), '不应有模型接口入口');
  ok(!/id="modelSummary"/.test(H), '不应显示模型摘要');
  ok(/id="enabled"/.test(H), 'Prism 开关在弹窗里');
  ok(/id="deepEnabled"/.test(H), 'DeepGlean 开关在弹窗里');
  ok(/id="showShortcuts"/.test(H), '快捷方式开关在弹窗里');
  ok(/id="edgeStoreInject"/.test(H), '无感下载开关在弹窗里');
  ok(!/quarkNoLogin|douyinNoLogin|免登录/.test(H), '弹窗没有免登录开关');
  ok(/id="openOptions"/.test(H), '底部保留「打开设置」');
});

t('存储锁：模型字段写 aiConfig，密钥只写 providerKeys', function () {
  var OPT = readExt('prism-options.js');
  ok(/chrome\.storage\.local\.set\(\{\s*aiConfig:/.test(OPT), '保存 AI 时必须写 aiConfig');
  ok(/providerKeys: KEYS/.test(OPT), '保存时同时写 providerKeys');
  ok(!/aiConfig: ai\b/.test(OPT), 'aiConfig 不再整体写入（密钥会跟着进配置）');
  ok(/prismDeepConfig: deep, providerKeys: KEYS/.test(OPT), '保存 Prism 时一并写 providerKeys');
  var siFn = OPT.slice(OPT.indexOf('function collectSI'));
  siFn = siFn.slice(0, siFn.indexOf('function collectDeep'));
  ok(!/provider|endpoint|key|model/.test(siFn), 'collectSI 不应再包含任何模型字段');
});

t('存储锁：密钥只在 providerKeys，功能配置里不存 key', function () {
  var OPT = readExt('prism-options.js');
  var BG = readExt('prism-background.js');
  ok(/withKey\([^;]*'model'/.test(OPT), 'AI 保存应写 model 格');
  ok(/withKey\([^;]*'voice'/.test(OPT), '语音保存应写 voice 格');
  ok(/withKey\([^;]*'fetch'/.test(OPT), '抓取保存应写 fetch 格');
  ok(/voiceConfig: \{ provider: v \}/.test(OPT), 'voiceConfig 只存所选服务商');
  ok(/providerKeys: keys\.table/.test(BG), '后台迁移应回写 providerKeys');
  ok(/delete deep\.fetchKey/.test(BG), '抓取 Key 不得留在合并视图');
  ok(!/modelIsDeepSeek/.test(BG), '不得再有「模型也是 DeepSeek 就复用」的判断');
});

t('文案锁：语音密钥不提「AI」，也没有留空借用规则', function () {
  var OPT = readExt('prism-options.js');
  var H = readExt('prism-options.html');
  var hint = OPT.slice(OPT.indexOf('function syncVoiceHint'));
  hint = hint.slice(0, hint.indexOf('function saveVoice'));
  ok(hint.indexOf('「AI」') < 0, '语音提示不得指向 AI 页');
  ok(hint.indexOf('留空时') < 0, '不得写「留空时使用…」这类回退规则');
  ok(H.indexOf('复用 DeepSeek 模型 Key') < 0, '抓取占位符不得承诺复用');
  ok(!/reuseAiKey/.test(OPT + H + readExt('voice.js')), '代码与页面都不再有 reuseAiKey');
});

t('存储锁：后台读 aiConfig 并做旧版迁移，合并视图字段不变', function () {
  var BG = readExt('prism-background.js');
  ok(/var READ_KEYS = \['aiConfig', 'prismConfig', 'prismDeepConfig', 'providerKeys'\]\.concat\(LEGACY_KEYS\)/.test(BG), '后台应读配置与密钥表并兼容旧键');
  ok(/function migrateStorage\(\)/.test(BG), '应有旧键迁移');
  ok(/remove\(LEGACY_KEYS/.test(BG), '迁移后应删除旧键');
  ok(/var AI_DEFAULTS = \{/.test(BG), '应有独立的 AI 默认值');
  ok(/Object\.assign\(\{\}, ai, base, deep, \{ keys: keys\.table \}\)/.test(BG), '合并视图应含 ai + si + deep + 密钥表');
});

/* ---------- 全面检查回归（v5.19.3）：配置合并、迁移、请求上限、命令转义 ---------- */
function freshPrism(storage, options) {
  // 用独立 vm 上下文加载后台脚本：自带存储桩，与顶部 require 的实例互不影响
  var vm = require('vm');
  var writes = [];
  var removed = [];
  var state = { setFails: !!(options && options.setFailsAtStart) };
  var onMsg = null;
  var sandbox = {
    chrome: {
      runtime: { id: 'test-ext', onMessage: { addListener: function (fn) { onMsg = fn; } } },
      storage: {
        local: {
          get: function (keys, cb) {
            var out = {};
            (Array.isArray(keys) ? keys : [keys]).forEach(function (k) {
              if (storage[k] !== undefined) out[k] = JSON.parse(JSON.stringify(storage[k]));
            });
            setTimeout(cb, 0, out);
          },
          set: function (obj, cb) {
            if (state.setFails) { if (cb) setTimeout(cb, 0); return; }
            writes.push(obj);
            Object.keys(obj).forEach(function (k) { storage[k] = JSON.parse(JSON.stringify(obj[k])); });
            if (cb) setTimeout(cb, 0);
          },
          remove: function (keys, cb) {
            removed = removed.concat(keys);
            // 与真实存储一致：删除后不再可读
            keys.forEach(function (k) { delete storage[k]; });
            if (cb) setTimeout(cb, 0);
          }
        }
      }
    },
    AbortController: AbortController,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    // 默认永不返回，模拟接口悬挂；需要正常返回的用例通过 options.fetch 覆盖
    fetch: (options && options.fetch) || function () { return new Promise(function () {}); },
    console: console
  };
  vm.createContext(sandbox);
  // 后台通过 importScripts 加载密钥表；沙箱里先跑一遍，等价于扩展里的加载顺序
  vm.runInContext(
    require('fs').readFileSync(require('path').join(__dirname, '..', 'keys.js'), 'utf8'),
    sandbox, { filename: 'keys.js' }
  );
  vm.runInContext(
    require('fs').readFileSync(require('path').join(__dirname, '..', 'prism-background.js'), 'utf8'),
    sandbox, { filename: 'prism-background.js' }
  );
  return {
    api: sandbox.__prism,
    listener: function (msg, sender, cb) { return onMsg ? onMsg(msg, sender, cb) : undefined; },
    writes: writes,
    removed: removed,
    failSets: function () { state.setFails = true; },
    allowSets: function () { state.setFails = false; }
  };
}

t('withLegacy：新旧键同时存在时逐字段合并，新键优先', function () {
  var r = prism.withLegacy({
    siConfig: { enabled: true, maxPoints: 4 },
    prismConfig: { maxPoints: 8 }
  });
  eq(r.prismConfig.enabled, true, '新键缺失的字段从旧键补齐');
  eq(r.prismConfig.maxPoints, 8, '同名字段以新键为准');
  eq(r.siConfig.maxPoints, 4, '不改动传入的旧键对象');
  var d = prism.withLegacy({ siDeepConfig: { deepEnabled: true }, prismDeepConfig: { deepCount: 2 } });
  eq(d.prismDeepConfig.deepEnabled, true, '深度配置同样合并');
});

t('migrateStorage：合并后写入，成功才删除旧键，之后不再重复写', function () {
  var env = freshPrism({ siConfig: { enabled: true, maxPoints: 3 }, prismConfig: { maxPoints: 5 } });
  return new Promise(function (ok) {
    // 脚本加载时已自动迁移一次；这里模拟后台被再次唤醒
    env.api.migrateStorage();
    setTimeout(function () {
      eq(env.writes.length, 1, '只应写入一次，后台再次唤醒不重复写');
      eq(env.writes[0].prismConfig.enabled, true, '迁移结果含旧键字段');
      eq(env.writes[0].prismConfig.maxPoints, 5, '迁移结果保留新键值');
      ok(env.removed.indexOf('siConfig') >= 0, '写入成功后删除旧键');
      ok();
    }, 40);
  });
});

t('migrateStorage：写入失败时保留旧键，下次启动可重试', function () {
  var env = freshPrism({ siConfig: { enabled: true } }, { setFailsAtStart: true });
  return new Promise(function (ok) {
    ok(env.writes.length === 0, '写入失败不应产生记录');
    eq(env.removed.length, 0, '写入失败不得删除旧键');
    // 用户后来腾出空间：恢复写入后再迁移一次即可成功
    env.allowSets();
    env.api.migrateStorage();
    setTimeout(function () {
      eq(env.writes.length, 1, '恢复后应能完成迁移');
      ok(env.removed.indexOf('siConfig') >= 0, '成功后删除旧键');
      ok();
    }, 40);
  });
});

t('migrateStorage：没有旧键时不产生任何写入', function () {
  var env = freshPrism({ prismConfig: { enabled: true } });
  return new Promise(function (ok) {
    env.api.migrateStorage();
    setTimeout(function () {
      eq(env.writes.length, 0, '无旧键不应写入');
      ok();
    }, 40);
  });
});

t('fetchWithTimeout：请求悬挂时在限定时间内结束', function () {
  var env = freshPrism({});
  var p = env.api.fetchWithTimeout('https://example.com', {}, 20, '超时提示');
  return p.then(function () { throw new Error('不应成功'); }, function (e) {
    eq(e.message, '超时提示', '超时应给出指定文案');
  });
});

t('callModel：接口悬挂时回调错误而不是永久等待', function () {
  var env = freshPrism({});
  env.api.TIMEOUTS.model = 30; // 缩短时限，验证的是「会结束」而不是等满 45 秒
  return new Promise(function (ok, fail) {
    var timer = setTimeout(function () { fail(new Error('2 秒内未回调')); }, 2000);
    env.api.callModel({ endpoint: 'https://api.example.com/v1/chat/completions', key: 'k', model: 'm' },
      [{ role: 'user', content: 'hi' }],
      function (err) { clearTimeout(timer); ok(err && /超时/.test(err), '应回调超时错误'); ok(); });
  });
});

t('callModel：接口正常返回时超时机制不影响结果', function () {
  var respond = { json: function () { return Promise.resolve({ choices: [{ message: { content: '好的' } }] }); }, ok: true };
  var env = freshPrism({},
    { fetch: function () { return Promise.resolve(respond); } });
  return new Promise(function (ok, fail) {
    var timer = setTimeout(function () { fail(new Error('未回调')); }, 2000);
    env.api.callModel({ endpoint: 'https://api.example.com/v1/chat/completions', key: 'k', model: 'm' },
      [{ role: 'user', content: 'hi' }],
      function (err, text) {
        clearTimeout(timer);
        eq(err, null, '不应报错');
        eq(text, '好的', '应返回模型内容');
        ok();
      });
  });
});

function dlCommandFor(windows, url, file) {
  // 取出页面里的命令拼接函数，在隔离作用域里执行，得到真实输出
  var src = readExt('prism-options.js');
  var start = src.indexOf('function isWindows()');
  var end = src.indexOf('// 文件名要扩展名和版本');
  if (start < 0 || end < 0) throw new Error('未找到下载命令函数');
  var body = src.slice(start, end);
  return new Function('isWindowsResult', 'url', 'file',
    body.replace('function isWindows() { return /Windows/i.test(navigator.userAgent || \'\'); }',
      'function isWindows() { return isWindowsResult; }')
      + '\nreturn dlCommand(url, file);')(windows, url, file);
}
t('下载命令：文件名与地址中的特殊字符不会破坏命令', function () {
  var file = "My' Add-on $name`whoami`.crx";
  var ps = dlCommandFor(true, 'https://x/a?b=1', file);
  ok(ps.indexOf("Invoke-WebRequest -Uri ") === 0, 'PowerShell 命令前缀');
  ok(/ -OutFile 'My'' Add-on \$name`whoami`\.crx'$/.test(ps), '单引号按 PowerShell 规则加倍，$ 与反引号保持字面量');
  ok(/-Uri 'https:\/\/x\/a\?b=1'/.test(ps), '地址同样用字面量引号包裹');
  var sh = dlCommandFor(false, 'https://x/a?b=1', file);
  ok(sh.indexOf("curl -L -o ") === 0, 'curl 命令前缀');
  ok(/ 'https:\/\/x\/a\?b=1'$/.test(sh), '地址在末尾且被单引号包裹');
  ok(sh.indexOf("'\"'\"'") > 0, "文件名中的单引号按 POSIX 规则拼接");
  // 交给真实的 /bin/sh 解析：把 curl 换成只回显参数的桩，验证文件名原样到达、$ 与反引号未被执行
  var exec = require('child_process').spawnSync('/bin/sh', ['-c', 'curl() { printf "%s\\n" "$@"; }; ' + sh], { encoding: 'utf8' });
  eq(exec.status, 0, '命令应能被 shell 正常解析');
  eq(exec.stdout, ['-L', '-o', file, 'https://x/a?b=1'].join('\n') + '\n', '解析后的参数应与原值完全一致');
});

/* ---------- 页面与样式完整性 ---------- */
(function () {
  function undefinedVars(css) {
    var defined = new Set();
    var re = /--[a-zA-Z0-9-]+\s*:/g, m;
    while ((m = re.exec(css))) defined.add(m[0].replace(/\s*:$/, '').trim());
    var missing = new Set();
    var re2 = /var\(\s*(--[a-zA-Z0-9-]+)/g;
    while ((m = re2.exec(css))) if (!defined.has(m[1])) missing.add(m[1]);
    return missing;
  }
  ['prism-options.html', 'prism-popup.html', 'permission.html'].forEach(function (f) {
    t('样式完整性：' + f + ' 没有未定义的 CSS 变量', function () {
      var src = readExt(f);
      var css = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(function (x) { return x[1]; }).join('\n');
      var missing = undefinedVars(readExt('ui-tokens.css') + '\n' + css);
      eq(missing.size, 0, '未定义的变量：' + Array.from(missing).join(', '));
    });
  });
})();

t('设置页：侧栏链接可聚焦并标注当前页', function () {
  var JS = readExt('prism-options.js');
  ok(/a\.setAttribute\('href', '#' \+ page\)/.test(JS), '侧栏项应有 href 以进入 Tab 序列');
  ok(/x\.setAttribute\('aria-current', selected \? 'page' : 'false'\)/.test(JS), '应标注当前页');
  ok(/e\.preventDefault\(\);\s*if \(history\.replaceState\)/.test(JS), '点击不跳转，由脚本切换分区');
});

t('设置页：开关具备无障碍名称', function () {
  var H = readExt('prism-options.html');
  ok(!/id="adblockModal"/.test(H), '不再保留夸克提示弹窗');
  ok(/id="edgeStoreInject" aria-label="无感下载"/.test(H) && /id="showShortcuts" aria-label="快捷方式"/.test(H), '设置页开关有无障碍名称');
  var P = readExt('prism-popup.html');
  ok(/id="enabled" aria-label="Prism"/.test(P) && /id="deepEnabled" aria-label="深度概览"/.test(P), '弹窗 Prism 开关有无障碍名称');
  ok(/id="edgeStoreInject" aria-label="无感下载"/.test(P) && /id="showShortcuts" aria-label="快捷方式"/.test(P), '弹窗功能开关有无障碍名称');
});

t('内容页：关闭功能或切换查询后，旧请求结果不再写回', function () {
  var C = readExt('prism-content.js');
  ok(/var requestId = \+\+state\.requestId;/.test(C), '每次生成分配请求序号');
  ok(/if \(requestId !== state\.requestId \|\| !state\.enabled\) return;/.test(C), '回调先核对序号与开关状态');
  ok(/msg\.type !== 'prism:configChanged'/.test(C), '仍监听配置变更');
});

t('通知内容页：不依赖标签页 URL 判断是否为搜索页', function () {
  // manifest 未申请 tabs 权限，tabs[0].url 多数情况下为空，按 URL 过滤会让通知发不出去
  var P = readExt('prism-popup.js');
  var O = readExt('prism-options.js');
  ok(!/bing\\\.\[a-z\.\]\+\\\\\/search/.test(P) && !/\/bing\\\.\[a-z\.\]\+\\\/search\//.test(P), '弹窗不应按 URL 过滤通知对象');
  ok(!/\/bing\\\.\[a-z\.\]\+\\\/search\//.test(O), '设置页不应按 URL 过滤通知对象');
});

t('语音搜索：授权未返回前重复点击不会启动第二个会话', function () {
  var N = readExt('newtab.js');
  ok(/var starting = false;/.test(N), '应有启动中标记');
  ok(/if \(sess \|\| starting\) return;/.test(N), '启动入口防重入');
  ok(/if \(starting\) return;/.test(N), '麦克风按钮在启动中不重复触发');
});

/* ---------- 本地模型免 Key（v5.19.4） ---------- */
t('keyOptionalEndpoint：本机、内网与本地主机名不要求 Key', function () {
  ['http://localhost:1234/v1', 'http://127.0.0.1:11434/v1', 'http://[::1]:1234/v1',
   'http://10.0.0.5:1234/v1', 'http://192.168.1.10:1234/v1', 'http://172.16.0.1:1234/v1',
   'http://172.31.255.254:1234/v1',
   'http://ollama:11434/v1', 'http://my-server:8080/v1', 'http://mac.local:1234/v1',
   'http://host.docker.internal:11434/v1', 'http://100.101.102.103:11434/v1',
   'http://[fd00::1]:11434/v1'].forEach(function (u) {
    eq(prism.keyOptionalEndpoint(u), true, u + ' 应视为本地');
  });
  eq(prism.keyOptionalEndpoint('https://api.deepseek.com/v1/chat/completions', 'lmstudio'), true,
    'LM Studio / Ollama 供应商不要求 Key');
  eq(prism.keyOptionalEndpoint('http://example.com/v1', 'lmstudio'), true,
    'LM Studio / Ollama 填任意地址也不要求 Key');
});

t('keyOptionalEndpoint：公网与非法地址仍要求 Key', function () {
  ['https://api.deepseek.com/v1/chat/completions', 'https://api.openai.com/v1',
   'http://172.32.0.1:1234/v1', 'http://8.8.8.8/v1', 'http://[2001:db8::1]/v1', '', 'not-a-url'].forEach(function (u) {
    eq(prism.keyOptionalEndpoint(u), false, u + ' 不应视为本地');
  });
});

t('modelConfigProblem：缺项按顺序给出可执行文案，http 地址允许保存与调用', function () {
  eq(prism.modelConfigProblem({ endpoint: '', model: 'm', key: 'k' }), '未填 API 地址');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.deepseek.com/v1/chat/completions', model: '', key: 'k' }), '未填模型名称');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'm' }), '未填 API Key');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'm', key: 'sk-1' }), '');
  eq(prism.modelConfigProblem({ endpoint: 'http://localhost:1234/v1', model: 'qwen', key: '' }), '',
    '本地地址不填 Key 也应通过');
  eq(prism.modelConfigProblem({ endpoint: 'http://127.0.0.1:1234/v1', model: 'm', key: 'sk-1' }), '',
    '本机 http 有 Key 允许');
  eq(prism.modelConfigProblem({ endpoint: 'http://192.168.1.10:1234/v1', model: 'm', key: 'sk-1' }), '',
    '局域网 http 带 Key 允许');
  eq(prism.modelConfigProblem({ endpoint: 'http://192.168.1.10:1234/v1', model: 'm' }), '',
    '局域网地址不带 Key 也允许');
  eq(prism.modelConfigProblem({ endpoint: 'http://my-nas:1234/v1', model: 'm' }), '',
    '主机名地址不带 Key 也允许');
  eq(prism.modelConfigProblem({ endpoint: 'http://example.com:1234/v1', model: 'm', key: '' }), '未填 API Key',
    '公网 http 不填 Key 仍提示 Key');
  eq(prism.modelConfigProblem({ endpoint: 'http://example.com:1234/v1', model: 'm', key: 'sk-1' }), '',
    'http 地址带 Key 允许（自建服务）');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.example.com/v1', model: 'm', key: 'sk-1' }), '',
    '远程 https 允许');
  eq(prism.modelConfigProblem({ endpoint: 'http://api.example.com/v1', model: 'm', key: 'sk-1', provider: 'lmstudio' }), '',
    'LM Studio / Ollama 的 http 地址无论有无 Key 都允许');
  ok(!('insecureRemoteEndpoint' in prism) && !('loopbackEndpoint' in prism), '不再以 https 拦截 http 地址');
});

t('内容脚本 safeUrl / safeLink：只放行 http(s)', function () {
  eq(sic.safeLink('https://example.com/a?b=1'), 'https://example.com/a?b=1', 'https 原样通过');
  eq(sic.safeLink('http://example.com/'), 'http://example.com/', 'http 通过');
  eq(sic.safeLink('javascript:alert(1)'), '#', 'javascript: 回退 #');
  eq(sic.safeLink('data:text/html,<script>1</script>'), '#', 'data: 回退 #');
  eq(sic.safeLink(''), '#', '空地址回退 #');
  eq(sic.safeUrl('javascript:alert(1)'), '', '图标 javascript: 置空');
  eq(sic.safeUrl('https://example.com/favicon.ico'), 'https://example.com/favicon.ico', '图标 https 通过');
});

t('清单语言：默认语言为简体中文，名称与描述走本地化消息', function () {
  var M = JSON.parse(readExt('manifest.json'));
  eq(M.default_locale, 'zh_CN', '默认语言声明为 zh_CN');
  eq(M.name, '__MSG_extName__', '名称引用本地化消息');
  eq(M.description, '__MSG_extDescription__', '描述引用本地化消息');
  eq(M.action && M.action.default_title, '__MSG_extName__', '工具栏标题引用本地化消息');
  var dirs = require('fs').readdirSync(require('path').join(__dirname, '..', '_locales'));
  eq(dirs.join(','), 'zh_CN', '仅声明简体中文语言包');
  var msgs = JSON.parse(readExt('_locales/zh_CN/messages.json'));
  eq(msgs.extName && msgs.extName.message, 'Overseas', 'extName 消息存在');
  ok(msgs.extDescription && msgs.extDescription.message.length > 0, 'extDescription 消息存在');
  ok(msgs.extDescription.message.length <= 132, '描述不超过 132 字符');
});

t('安全加固：书签协议、后台 sender、DNR 作用域与 Edge ID', function () {
  var N = readExt('newtab.js');
  var B = readExt('prism-background.js');
  var O = readExt('prism-options.js');
  var E = readExt('edge-store.js');
  ok(/var real = \/\^https\?:\\\/\\\/\/i\.test\(base\)/.test(N), '书签读取侧校验 real 为 http(s)');
  ok(/if \(icon && !\/\^https\?:\\\/\\\/\/i\.test\(icon\)\) icon = ''/.test(N), '书签图标读取侧也校验协议');
  ok(/function trustedSender\(sender\)/.test(B) && /sender\.id !== chrome\.runtime\.id/.test(B), '后台校验消息 sender.id');
  ok(!/installIndexOriginRule\(false\)/.test(N), 'DNR 不再退回纯 urlFilter');
  ok(/return false;/.test(N.slice(N.indexOf('installIndexOriginRule(true)'), N.indexOf('installIndexOriginRule(true)') + 900)), 'initiator 规则失败按未就绪处理');
  ok(/function deepKeyProblem\(deep\)/.test(O) && !/deepKeyWarning/.test(O), '抓取 Key 校验已改名并保存前阻断');
  ok(/var deepProblem = deepKeyProblem\(deep\);\s*if \(deepProblem\)[\s\S]{0,600}chrome\.storage\.local\.set\(/.test(O),
    '抓取 Key 校验发生在写入前');
  ok(/ID_RE\.test\(attr\)/.test(E) && /!ID_RE\.test\(id\)/.test(E), 'Edge 回退与点击捕获都校验 ID');
  ok(E.indexOf('已绕过') < 0 && E.indexOf('通过Overseas取得支持') > 0, '不兼容标注改为「通过Overseas取得支持」');
});

t('安全加固：内容脚本不再直读存储，配置经后台消息取，只回开关', function () {
  var C = readExt('prism-content.js');
  var E = readExt('edge-store.js');
  var BG = readExt('prism-background.js');
  var M = JSON.parse(readExt('manifest.json'));
  var O = readExt('prism-options.js');

  ok(!/chrome\.storage\./.test(C) && !/chrome\.storage\./.test(E), '两个内容脚本都不直接读存储');
  ok(/chrome\.storage\.local\.setAccessLevel/.test(BG) && /accessLevel: 'TRUSTED_CONTEXTS'/.test(BG), '后台把 storage.local 限制到可信上下文');
  ok(/type: 'prism:getConfig'/.test(C) && /type: 'ext:getConfig'/.test(E), '内容脚本改向后台要所需开关');
  ok(/msg\.type === 'prism:getConfig'/.test(BG) && /sendResponse\(\{ enabled: !!cfg\.enabled \}\)/.test(BG), 'prism:getConfig 只回 enabled 布尔值');
  ok(/msg\.type === 'ext:getConfig'/.test(BG) && /function contentExtConfig/.test(BG) && /\{ edgeStoreInject: cfg\.edgeStoreInject !== false \}/.test(BG), 'ext:getConfig 只回 edgeStoreInject 布尔值');
  ok(/type: 'ext:configChanged'/.test(BG) && /'ext:configChanged'/.test(E), '开关变更由后台推送 ext:configChanged');
  ok(/base-uri 'self'/.test(M.content_security_policy.extension_pages), 'CSP 补 base-uri self');

  ok(/function safeLink\(u\)/.test(C) && /function safeUrl\(u\)/.test(C) && /a\.href = safeLink\(/.test(C) && !/a\.href = s\.url/.test(C) && !/a\.href = s \? s\.url/.test(C), '来源链接与图标只放行 http(s)');
  ok(/createElement\('option'\)/.test(O) && /opt\.textContent = voiceLabel\(id\)/.test(O) && /customOpt\.textContent = '自定义'/.test(O) && !/voiceProvider'\)\.innerHTML = html/.test(O), '语音下拉改用 DOM + textContent 构建，不拼 HTML');
});

t('后台配置消息：只回开关布尔值，外部 sender 不回', function () {
  var env = freshPrism({
    prismConfig: { enabled: true, maxPoints: 6 },
    extSearchConfig: { edgeStoreInject: true, showShortcuts: true },
    aiConfig: { provider: 'deepseek' },
    providerKeys: { deepseek: { model: 'sk-secret' } }
  });
  return new Promise(function (done) {
    var got = [];
    env.listener({ type: 'prism:getConfig' }, { id: 'test-ext' }, function (r) { got.push(r); });
    env.listener({ type: 'ext:getConfig' }, { id: 'test-ext' }, function (r) { got.push(r); });
    env.listener({ type: 'prism:getConfig' }, { id: 'other-ext' }, function () { got.push('UNTRUSTED'); });
    setTimeout(function () {
      eq(JSON.stringify(got[0]), JSON.stringify({ enabled: true }), 'prism:getConfig 只回 enabled');
      eq(JSON.stringify(got[1]), JSON.stringify({ edgeStoreInject: true }), 'ext:getConfig 只回 edgeStoreInject');
      eq(got.filter(function (x) { return x === 'UNTRUSTED'; }).length, 0, '外部 sender 不回消息');
      ok(JSON.stringify(got).indexOf('sk-secret') < 0 && JSON.stringify(got).indexOf('showShortcuts') < 0, '不回传密钥与完整配置');
      done();
    }, 30);
  });
});

t('翻译接口：DNR 只移自身发往 index-translate 的 Origin，报错不提「风控」', function () {
  var N = readExt('newtab.js');
  var rule = N.slice(N.indexOf('function indexOriginRule'), N.indexOf('function installIndexOriginRule'));
  ok(/urlFilter: '\|\|index-translate\.bilibili\.com\^'/.test(rule), '规则只匹配该接口');
  ok(/requestMethods: \['post'\]/.test(rule), '只匹配 POST');
  ok(/condition\.initiatorDomains = \[chrome\.runtime\.id\]/.test(rule), '限定本扩展自身发起');
  eq((rule.match(/requestHeaders: \[/g) || []).length, 1, '只改一个请求头');
  ok(/header: 'Origin', operation: 'remove'/.test(rule), '动作只有移除 Origin 头');
  ok(N.indexOf('风控') < 0, '代码与报错不再声称规避风控');
  ok(N.indexOf('翻译服务暂时拒绝请求，请稍后重试') > 0, '412 提示为中性描述');
});

t('设置页：保存与测试都走同一套 AI 配置校验', function () {
  var JS = readExt('prism-options.js');
  var B = readExt('prism-background.js');
  var H = readExt('prism-options.html');
  ok(/function keyOptional\(ai\)/.test(JS) && /function localHost\(host\)/.test(JS), '应有本地服务判定函数');
  ok(/function localHost\(host\)/.test(B) && /\.local\$\/\.test\(h\)/.test(JS) && /host\.docker\.internal/.test(JS), '应识别 localhost、私网、mDNS 与容器短名');
  var calls = (JS.match(/var problem = aiProblem\(ai\);/g) || []).length;
  eq(calls, 2, '保存与测试连接各校验一次');
  ok(/if \(ai\.endpoint && \(ai\.key \|\| keyOptional\(ai\)\)\)/.test(JS), '自动获取模型列表也应允许无 Key');
  ok(/if \(!ai\.key && !keyOptional\(ai\)\)/.test(JS), '获取模型按钮按同一规则校验');
  ok(!/请使用 HTTPS/.test(JS) && !/请使用 HTTPS/.test(B) && !/insecureRemoteEndpoint/.test(B), '不再以 HTTPS 拦截模型 API 地址');
  ok(/config: \{ provider: ai\.provider, endpoint: ai\.endpoint, key: ai\.key \}/.test(JS), '获取模型列表把供应商一并带给后台（LM Studio / Ollama 免 Key 生效）');
  ok(/本地或内网服务可填 http:\/\/ 地址/.test(H), 'API 地址提示说明本地 / 内网服务可填 http://');
  ok(/connect-src 'self' https: http: wss: ws:;/.test(readExt('manifest.json')), 'CSP 的 connect-src 放行 ws:（本地流式语音）');
});

/* ---------- 快捷方式保存的防重入与失败提示（v5.19.4） ---------- */
t('快捷方式：保存按钮有防重入，写入期间不能关闭弹窗', function () {
  var N = readExt('newtab.js');
  eq((N.match(/var saving = false;/g) || []).length, 1, 'saving 标记只声明一次');
  // 分段检查：同一行 if (saving) return 在两处都要有，不能用全文搜索代替
  var closeFn = N.slice(N.indexOf('function closeEditor()'), N.indexOf('function setSaving(on)'));
  var saveFn = N.slice(N.indexOf("saveBtn.addEventListener('click'"), N.indexOf("delBtn.addEventListener('click'"));
  ok(/if \(saving\) return;/.test(closeFn), '关闭函数在写入中拦截');
  ok(/if \(saving\) return;/.test(saveFn), '保存入口防重入');
  ok(/saveBtn\.disabled = on;/.test(N), '写入期间禁用保存按钮');
  ok(/保存中…/.test(N), '写入期间给出可见反馈');
});

t('快捷方式：书签写入失败会提示而不是静默关闭', function () {
  var N = readExt('newtab.js');
  ok(/if \(chrome\.runtime\.lastError\) \{ failed\(\); return; \}/.test(N), '保存失败走 failed 分支');
  ok(/保存失败，请重试/.test(N), '保存失败提示');
  ok(/function removeItem\(item, onFail, onDone\)/.test(N), '删除支持成功与失败两个回调');
  ok(/删除失败，请重试/.test(N), '删除失败提示');
  ok(/if \(!editing \|\| saving\) return;/.test(N), '删除同样不能与保存并发');
});

t('快捷方式：新目录建在「其他书签」下，不再占用书签栏', function () {
  var N = readExt('newtab.js');
  ok(!/var parent = '1'/.test(N), '不应再把默认父节点写成书签栏');
  ok(/title === '其他书签' \|\| roots\[i\]\.title === 'Other bookmarks'/.test(N), '优先按标题找其他书签');
  ok(/roots\[j\]\.id === '2'/.test(N), '标题缺失时按固定 ID 2 找');
});

t('快捷方式：列数与行数按屏幕自适应，不写死 8×2', function () {
  var N = readExt('newtab.js');
  var H = readExt('newtab.html');
  ok(/function shortcutLayout\(\)/.test(N), '应有布局计算函数');
  ok(/Math\.max\(2, Math\.min\(8, cols\)\)/.test(N), '列数限制在 2–8 之间');
  ok(/available >= rowH \* 2 \+ gap \? 2 : 1/.test(N), '行数按剩余高度在 1–2 之间选择');
  ok(/var cap = Math\.min\(available, rows \* rowH/.test(N), '可见高度最多两行');
  ok(/list\.forEach\(function \(item, idx\)/.test(N), '全部渲染，超出两行的部分滚动而不是隐藏');
  ok(/Math\.min\(layout\.cap, contentH \+ 8\)/.test(N), '内容不足时按真实高度收口，并留行盒余量');
  ok(/window\.addEventListener\('resize'/.test(N) && /paintShortcuts\(\);/.test(N), '窗口变化时重排');
  ok(!/MAX_SHORTCUTS/.test(N), '不应保留写死的 16 个上限');
  ok(/wrap\.scrollHeight/.test(N), '需要读取真实内容高度');
  ok(/--sc-cols: 8;/.test(H), 'CSS 默认列数作为脚本未运行时的兜底');
  ok(/calc\(\(100% - \(var\(--sc-cols\) - 1\) \* var\(--sc-gap\)\) \/ var\(--sc-cols\)\)/.test(H), '磁贴宽度按动态列数均分');
  ok(/height: auto;/.test(H) && /min-height: clamp\(74px, 12\.5vmin, 100px\)/.test(H), '磁贴高度随名称换行自适应');
  ok(/max-width: 100px;/.test(H), '磁贴不超过原有最大尺寸');
});

/* ---------- 外观风格：Auto / Fluent / Chrome / Acorn ---------- */
t('外观风格：注册表、浏览器自动匹配与首帧应用', function () {
  var vm = require('vm'), fs = require('fs'), path = require('path');
  var src = fs.readFileSync(path.join(__dirname, '..', 'theme.js'), 'utf8');

  function boot(opts) {
    opts = opts || {};
    var state = {
      store: opts.store || {},
      ls: opts.ls || {},
      ua: opts.ua || '',
      brands: opts.brands || [],
      attrs: {},
      listeners: []
    };
    var ctx = {
      document: { documentElement: { setAttribute: function (k, v) { state.attrs[k] = v; }, getAttribute: function (k) { return state.attrs[k]; } } },
      localStorage: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(state.ls, k) ? state.ls[k] : null; },
        setItem: function (k, v) { state.ls[k] = String(v); }
      },
      navigator: { userAgent: state.ua, userAgentData: { brands: state.brands } },
      chrome: {
        runtime: { lastError: null },
        storage: {
          local: { get: function (k, cb) { cb(JSON.parse(JSON.stringify(state.store))); } },
          onChanged: { addListener: function (fn) { state.listeners.push(fn); } }
        }
      }
    };
    ctx.window = ctx;
    vm.runInNewContext(src, ctx);
    return { T: ctx.OverseasTheme, state: state };
  }

  var CHROME_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36';
  var EDGE_UA = CHROME_UA + ' Edg/132.0.0.0';
  var FIREFOX_UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
  var HARMONY_PC_UA = 'Mozilla/5.0 (PC; HarmonyOS 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36 ArkWeb/4.1.6.1 HuaweiBrowser/5.1.8.311';
  var LADYBIRD_UA = 'Mozilla/5.0 (X11; Linux x86_64) Ladybird/2026.51.2 AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';

  var a = boot({ ua: EDGE_UA });
  var T = a.T;
  ok(T && Array.isArray(T.IDS), '导出 OverseasTheme');
  eq(T.IDS.join(','), 'fluent,chrome,acorn,immersive', '四种具体风格');
  eq(T.PREFERENCES.join(','), 'auto,fluent,chrome,acorn,immersive', '偏好含 Auto 与四种手动风格');
  eq(T.THEMES.map(function (x) { return x.name; }).join(','), 'Fluent,Chrome,Acorn,Immersive Live', '注册表名称');
  eq(T.THEMES[3].id, 'immersive', 'Immersive Live 的内部 id');
  ok(T.THEMES.every(function (x) { return /。$/.test(x.desc); }), '上方介绍均为单句且带句号');
  ok(T.THEMES.every(function (x) { return x.desc.indexOf('：') < 0 && x.desc.indexOf(':') < 0; }), '介绍不使用冒号');
  ok(T.THEMES.every(function (x) { return !/[A-Za-z]{2,} (Fluent|Refresh|Project)/.test(x.desc); }), '上方介绍只写特征，不再重复体系名');
  ok(T.THEMES[0].desc.indexOf('Mica') >= 0 && T.THEMES[1].desc.indexOf('Material You') >= 0
    && T.THEMES[2].desc.indexOf('暖光渐变') >= 0 && T.THEMES[3].desc.indexOf('通透材质') >= 0, '四种风格介绍写官方视觉特征');
  eq(T.OPTIONS[0].desc, '依据浏览器特征自动匹配。', 'Auto 用一句简明说明');
  ok(T.THEMES.every(function (x) { return x.id && x.name && x.desc && x.design && /^<svg[\s>]/.test(x.logo); }), '注册表每项有 id/name/desc/design/logo');
  ok(T.THEMES.every(function (x) { return /^#[0-9A-Fa-f]{6}$/.test(x.brand) || /^linear-gradient\(/.test(x.brand); }), '注册表每项有品牌色 brand（纯色或渐变）');
  eq(T.THEMES[0].brand, '#0078D4', 'Fluent 品牌色');
  ok(/^linear-gradient\(/.test(T.THEMES[1].brand) && T.THEMES[1].brand.indexOf('#4285F4') > 0 && T.THEMES[1].brand.indexOf('#34A853') > 0, 'Chrome 用 Gemini 时代的 Google 炫彩渐变');
  eq(T.THEMES[2].brand, '#7844F0', 'Acorn 用 Firefox/Acorn 的紫色');
  eq(T.THEMES[3].brand, '#CF0A2C', 'Immersive Live 用华为红');
  eq(T.THEMES.map(function (x) { return x.design; }).join('|'), 'Microsoft Fluent 2|Material Design 3|Firefox Project Nova|HarmonyOS 7 沉浸光感', '四种风格各自对应官方设计体系名');
  eq(T.designSuffix('Microsoft Fluent 2'), ' 设计语言', '英文体系名后加空格 + 设计语言');
  eq(T.designSuffix('Firefox Project Nova'), ' 设计语言', 'Project Nova 追加设计语言');
  eq(T.designSuffix('Material Design 3'), '', '全名含 Design 时不再追加设计语言');
  eq(T.designSuffix('HarmonyOS 7 沉浸光感'), '设计语言', '中文结尾的体系名直接接设计语言');
  eq(T.designSuffix('某设计体系'), '', '全名含「设计」时不再追加设计语言');
  ok(T.THEMES.every(function (x) { return x.logo.indexOf('class="theme-logo-svg"') > 0; }), 'Logo SVG 带统一类名');
  eq(T.OPTIONS[0].id, 'auto', 'Auto 排在卡片首位');
  eq(T.OPTIONS[0].name, 'Auto', 'Auto 名称');
  eq(T.DEFAULT, 'auto', '默认偏好为 Auto');
  eq(T.normalize('nope'), 'auto', '未知值回退 Auto');
  eq(T.normalize('chrome'), 'chrome', '手动风格保留');
  eq(T.themeName('acorn'), 'Acorn', 'themeName 读注册表');
  eq(T.themeName('auto'), 'Auto', 'themeName 支持 Auto');

  // 自动匹配：Edge → Fluent，其他 Blink → Chrome，Gecko → Acorn（静默保留），华为鸿蒙 → Immersive Live
  eq(T.detectEngine(EDGE_UA), 'edge', '识别 Edge UA');
  eq(T.detectEngine(HARMONY_PC_UA), 'harmony', '识别鸿蒙 PC 华为浏览器 UA（HuaweiBrowser/ArkWeb/HarmonyOS）');
  eq(T.detectEngine('Mozilla/5.0 (PC; OpenHarmony 7.0; Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36 ArkWeb/7.0.0.111 HuaweiBrowser/6.1.9.323'), 'harmony', '识别 OpenHarmony 7 PC UA');
  eq(T.detectEngine('', [{ brand: 'HuaweiBrowser', version: '6.1' }, { brand: 'Chromium', version: '144' }]), 'harmony', 'UA-CH 品牌识别华为浏览器');
  eq(T.detectEngine('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 HBPC/11.0.2.302'), 'blink', '旧 Windows 版 HBPC 不当作鸿蒙');
  eq(T.resolve('auto'), 'fluent', 'Edge 下 Auto → Fluent');
  eq(T.detectEngine(CHROME_UA), 'blink', '识别 Chrome UA');
  eq(T.detectEngine('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/132.0.0.0 Safari/537.36'), 'blink', 'HeadlessChrome 归 Blink');
  eq(T.detectEngine(FIREFOX_UA), 'gecko', '识别 Gecko UA');
  eq(T.detectEngine(LADYBIRD_UA), 'ladybird', '识别 Ladybird（先于 UA 里的 AppleWebKit / Chrome/ 兼容串）');
  eq(T.detectEngine('', [{ brand: 'Microsoft Edge', version: '132' }, { brand: 'Chromium', version: '132' }]), 'edge', 'UA-CH 品牌识别 Edge');
  eq(T.detectEngine('', [{ brand: 'Google Chrome', version: '132' }, { brand: 'Chromium', version: '132' }]), 'blink', 'UA-CH 品牌识别 Chromium');
  eq(T.detectEngine(''), 'unknown', 'UA 为空时归 unknown');
  eq(T.resolve('auto'), 'fluent', 'Edge 下 Auto → Fluent');
  eq(T.resolve('chrome'), 'chrome', '手动选择不经过自动匹配');
  eq(a.state.attrs['data-ui-theme'], 'fluent', '默认偏好 Auto 在 Edge 下首帧为 Fluent');

  var b = boot({ ua: CHROME_UA });
  eq(b.T.resolve('auto'), 'chrome', 'Chrome 下 Auto → Chrome');
  eq(b.state.attrs['data-ui-theme'], 'chrome', '默认偏好 Auto 在 Chrome 下首帧为 Chrome');
  var c = boot({ ua: FIREFOX_UA });
  eq(c.T.resolve('auto'), 'acorn', 'Gecko 下 Auto → Acorn');
  eq(c.state.attrs['data-ui-theme'], 'acorn', 'Gecko 首帧为 Acorn');
  var d = boot({ ua: '' });
  eq(d.T.resolve('auto'), 'fluent', '无法识别时回退 Fluent');
  var h = boot({ ua: HARMONY_PC_UA, brands: [{ brand: 'Chromium', version: '114' }] });
  eq(h.T.detectEngine(), 'harmony', '鸿蒙 UA 优先于 Chromium 品牌');
  eq(h.T.resolve('auto'), 'immersive', 'HarmonyOS 下 Auto → Immersive Live');
  eq(h.state.attrs['data-ui-theme'], 'immersive', '默认偏好 Auto 在鸿蒙浏览器下首帧为 Immersive Live');
  var lbEnv = boot({ ua: LADYBIRD_UA });
  eq(lbEnv.T.detectEngine(), 'ladybird', 'Ladybird 不再归为 blink');
  eq(lbEnv.T.resolve('auto'), 'fluent', 'Ladybird 下 Auto → Fluent（默认回退，而非 Chrome）');
  eq(lbEnv.state.attrs['data-ui-theme'], 'fluent', 'Ladybird 首帧为 Fluent');

  // 手动选择与实时切换
  T.apply('chrome');
  eq(a.state.attrs['data-ui-theme'], 'chrome', 'apply 更新 html 属性');
  eq(a.state.ls['overseas.theme'], 'chrome', '缓存写入手动偏好');
  a.state.listeners.forEach(function (fn) { fn({ appearanceConfig: { newValue: { theme: 'auto' } } }, 'local'); });
  eq(a.state.attrs['data-ui-theme'], 'fluent', 'storage.onChanged 换成 auto 时按浏览器解析为 Fluent');
  eq(a.state.ls['overseas.theme'], 'auto', '缓存写入 Auto 偏好');
  ok(a.state.attrs['data-ui-theme'] !== 'auto', 'html data-ui-theme 不写 auto');
  a.state.listeners.forEach(function (fn) { fn({ appearanceConfig: { newValue: { theme: 'chrome' } } }, 'sync'); });
  eq(a.state.attrs['data-ui-theme'], 'fluent', '其它存储区的变化不处理');

  // 首帧同步读缓存：新页面在 body 渲染前就是上次选择（缓存为 auto 时按环境解析）
  var e = boot({ ua: EDGE_UA, ls: { 'overseas.theme': 'auto' } });
  eq(e.state.attrs['data-ui-theme'], 'fluent', '缓存 auto 时首帧即为解析结果');
  var f = boot({ ua: CHROME_UA, ls: { 'overseas.theme': 'acorn' }, store: { appearanceConfig: { theme: 'auto' } } });
  eq(f.state.attrs['data-ui-theme'], 'chrome', '存储里的配置最终覆盖缓存（auto → Chrome）');
  var g = boot({ ua: CHROME_UA, store: { appearanceConfig: { theme: 'acorn' } } });
  eq(g.state.attrs['data-ui-theme'], 'acorn', '已保存的手动选择不受 Auto 影响');
});

t('外观风格：themes.css 只覆盖 Chrome / Acorn / Immersive Live，Fluent 保持原样', function () {
  var C = readExt('themes.css');
  ok(/html\[data-ui-theme="chrome"\]\s*\{/.test(C), 'Chrome 令牌块');
  ok(/html\[data-ui-theme="acorn"\]\s*\{/.test(C), 'Acorn 令牌块');
  ok(/html\[data-ui-theme="immersive"\]\s*\{/.test(C), 'Immersive Live 令牌块');
  ok(!/html\[data-ui-theme="fluent"\]/.test(C), 'Fluent 不写覆盖，沿用 ui-tokens.css 与既有样式');
  ok(!/html\[data-ui-theme="auto"\]/.test(C), '不写 auto 风格块，html 属性只会是具体风格');
  ok((C.match(/html\[data-ui-theme="chrome"\]/g) || []).length >= 20, 'Chrome 覆盖到各组件');
  ok((C.match(/html\[data-ui-theme="acorn"\]/g) || []).length >= 20, 'Acorn 覆盖到各组件');
  ok((C.match(/html\[data-ui-theme="immersive"\]/g) || []).length >= 30, 'Immersive Live 覆盖到各组件与深色');
  ok(C.indexOf('@media (prefers-color-scheme: dark)') > 0, '支持深色');
  ok(/\.theme-preview-auto\s*\{/.test(C), '有 Auto 卡片的示意预览样式');

  // 两套主题都要同时接管新标签页与设置页的令牌
  ['--ui-bg: #f8f9fa', '--ui-accent: #1a73e8', '--ui-bg: #202124', '--bg: #f8fafd', '--bg: #202124',
   '--ui-bg: #fbf6f4', '--ui-accent: #7a3fe0', '--ui-bg: #1b1420', '--bg: #fbf6f4', '--bg: #1b1420',
   '--ui-bg: #edf2fa', '--ui-accent: #0a59f7', '--ui-bg: #071224', '--bg: #eef3fb', '--bg: #071224',
   '--font-ui:', '--font-display:'].forEach(function (t) {
    ok(C.indexOf(t) >= 0, '定义了 ' + t);
  });

  // 风格特征
  ok(/html\[data-ui-theme="chrome"\] \.search \{[^}]*border-radius: 999px/.test(C), 'Chrome：胶囊搜索框');
  ok(/html\[data-ui-theme="chrome"\] \.shortcut \.avatar \{[^}]*border-radius: 50%/.test(C), 'Chrome：圆形快捷方式图标');
  ok(/html\[data-ui-theme="chrome"\] \.cat\.active \{[^}]*#d3e3fd/.test(C), 'Chrome：浅蓝选中态');
  ok(/html\[data-ui-theme="acorn"\] body::before \{[^}]*rgba\(143, 91, 215/.test(C), 'Acorn：烟紫冷光');
  ok(/html\[data-ui-theme="acorn"\] body::before \{[^}]*rgba\(255, 153, 102/.test(C), 'Acorn：暖橙高光');
  ok(/html\[data-ui-theme="acorn"\] \.search \{[^}]*border-radius: 18px/.test(C), 'Acorn：大圆角搜索框');
  ok(/html\[data-ui-theme="acorn"\] \.cat\.active \{[^}]*linear-gradient/.test(C), 'Acorn：渐变选中态');

  // Immersive Live（华为鸿蒙沉浸光感）：毛玻璃、胶囊、蓝色光晕、深空渐变
  ok(/html\[data-ui-theme="immersive"\] \.search \{[^}]*border-radius: 999px/.test(C), 'Immersive：胶囊搜索框');
  ok(/html\[data-ui-theme="immersive"\] \.search \{[^}]*backdrop-filter: blur/.test(C), 'Immersive：搜索框毛玻璃');
  ok(/html\[data-ui-theme="immersive"\] \.cat\.active \{[^}]*linear-gradient\(135deg, #0a59f7/.test(C), 'Immersive：宇宙蓝渐变选中态');
  ok(/html\[data-ui-theme="immersive"\] \.shortcut \.avatar \{[^}]*border-radius: 16px/.test(C), 'Immersive：连续圆角玻璃图标');
  ok(/--ui-sug-radius: 24px/.test(C) && /html\[data-ui-theme="immersive"\] \.sug \{\n  background: rgba\(255, 255, 255, 0\.76\)/.test(C), 'Immersive：浮起玻璃下拉（外圆角走 --ui-sug-radius 令牌）');
  ok(/html\[data-ui-theme="immersive"\] body::before \{[^}]*#06152b/.test(C), 'Immersive：深空蓝渐变');
  ok(/@keyframes immersive-drift/.test(C) && /prefers-reduced-motion: reduce/.test(C), 'Immersive：流光可停用');
  ok(/HarmonyOS Sans/.test(C), 'Immersive：HarmonyOS Sans 字体栈');
  ok(/\.theme-preview-immersive\s*\{/.test(C), '有 Immersive Live 卡片预览样式');

  // 设置页的表单聚焦规则必须限定在 .wrap 内，不能外溢到新标签页搜索框
  ok(!/html\[data-ui-theme="(?:chrome|acorn|immersive)"\] input:focus/.test(C), 'input:focus 规则不外溢');
  ok(/html\[data-ui-theme="chrome"\] \.wrap input:focus/.test(C), 'Chrome 表单规则限定在 .wrap');
  ok(/html\[data-ui-theme="acorn"\] \.wrap input:focus/.test(C), 'Acorn 表单规则限定在 .wrap');
  ok(/html\[data-ui-theme="immersive"\] \.wrap input:focus/.test(C), 'Immersive 表单规则限定在 .wrap');
});

t('外观风格：四个界面都在首帧前引入主题样式与脚本', function () {
  ['newtab.html', 'prism-options.html', 'prism-popup.html', 'permission.html'].forEach(function (f) {
    var H = readExt(f);
    ok(/<link rel="stylesheet" href="ui-tokens.css">/.test(H), f + ' 引入令牌');
    ok(/<link rel="stylesheet" href="themes.css">/.test(H), f + ' 引入主题样式');
    var iCss = H.indexOf('themes.css');
    var iJs = H.indexOf('<script src="theme.js"></script>');
    ok(iJs > iCss && iJs < H.indexOf('</head>'), f + ' 在 head 中同步加载 theme.js，先样式后脚本');
  });
});

t('外观设置：Auto 与四种风格卡片由注册表生成，切换即保存', function () {
  var H = readExt('prism-options.html');
  var J = readExt('prism-options.js');
  var nav = H.slice(H.indexOf('<nav class="tabs"'), H.indexOf('</nav>'));
  ok(/data-page="appearance"[\s\S]{0,300}<span>外观<\/span>/.test(nav), '顶栏导航有「外观」项');
  ok(/<section class="page" data-page="appearance"/.test(H), '有独立分区');
  ok(/\.wrap \{ max-width: 1080px; margin: 0 auto; \}/.test(H), '设置页内容容器 1080px，两侧留白适中');
  ok(/\.theme-desc \{[^}]*text-wrap: balance/.test(H) && /\.theme-base-text \{[^}]*text-wrap: balance/.test(H), '卡片文字换行平衡，避免孤字');
  var i = H.indexOf('<section class="page" data-page="appearance"');
  var sec = H.slice(i, H.indexOf('</section>', i));
  ok(/<div class="theme-grid" id="themeGrid" role="radiogroup" aria-label="界面风格"><\/div>/.test(sec), '外观区只有卡片容器，卡片由脚本生成');
  ok(!/name="uiTheme"/.test(sec), 'HTML 不硬编码风格卡片');
  ok(!/新增|不再是|旧版|以前/.test(sec), '说明只写当前样子');
  ok(/<p class="hint" id="themeNotice" hidden><\/p>/.test(sec), '声明占位在 HTML 中预置，载入后由脚本按当前选中风格填充展示');
  ok(!/themeStatus/.test(sec) && !/themeStatus/.test(J) && !/已切换为/.test(J), '网格下方不设切换状态行，没有「已切换为 …」文案');
  ok(sec.indexOf('id="themeGrid"') > 0 && sec.indexOf('id="themeGrid"') < sec.indexOf('id="themeNotice"'), '声明排在卡片网格下方');
  ok(/notice\.textContent = design/.test(J) && /'「依据 ' \+ design \+/.test(J) && /仅说明界面参考了对应的公开设计体系/.test(J) && /notice\.hidden = false/.test(J) && !/notice\.hidden = true/.test(J) && !/announce/.test(J), '用当前选中风格的 design 变量拼出「依据」声明，载入与切换时都常驻展示');

  ok(/T\.OPTIONS\.forEach/.test(J), '按注册表遍历生成卡片');
  ok(/input\.type = 'radio'/.test(J) && /input\.name = 'uiTheme'/.test(J) && /input\.value = item\.id/.test(J), '生成单选输入并取注册表 id');
  ok(/theme-preview-' \+ item\.id/.test(J), '预览类名取注册表 id');
  ok(/name\.textContent = item\.name/.test(J) && /desc\.textContent = item\.desc/.test(J), '名称与说明取自注册表');
  ok(/base\.className = 'theme-base'/.test(J) && /logo\.className = 'theme-logo'/.test(J), '卡片渲染署名行与 Logo');
  ok(/logo\.innerHTML = item\.logo/.test(J), 'Logo 来自注册表内联 SVG');
  ok(/createTextNode\('依据 '\)/.test(J) && /brand\.textContent = item\.design/.test(J), '署名行写「依据 + 体系名」');
  ok(/brand\.style\.color = item\.brand/.test(J), '纯色品牌文字用注册表品牌色');
  ok(/brand\.classList\.add\('is-gradient'\)/.test(J) && /brand\.style\.backgroundImage = item\.brand/.test(J), '渐变品牌文字用 background-image + background-clip');
  ok(/\.theme-base-name \{[^}]*font-weight: 600/.test(H), '品牌文字 600 字重');
  ok(/\.theme-base-name\.is-gradient \{[^}]*background-clip: text/.test(H) && /\.theme-base-name\.is-gradient \{[^}]*color: transparent/.test(H), '渐变品牌字裁切到文字');
  ok(/T\.designSuffix\(item\.design\)/.test(J), '是否追加设计语言由 theme.js 的 designSuffix 决定');
  ok(/\.theme-base \{/.test(H) && /\.theme-logo \{/.test(H), '设置页有署名行与 Logo 样式');
  ok(/\.theme-desc \{[^}]*font-size: var\(--ui-fs-body\)/.test(H), '风格介绍用 Body 14px');
  ok(/\.theme-base \{[^}]*font-size: var\(--ui-fs-label\)/.test(H), '署名行用 Caption 12px，小于上方介绍');
  ok(/\.theme-base \{[^}]*align-items: center/.test(H), '署名行 Logo 与右侧文字垂直居中');
  ok(/\.theme-logo \{[^}]*width: 14px[^}]*height: 14px/.test(H) && !/\.theme-logo \{[^}]*margin-top/.test(H), 'Logo 14px 且不加顶部偏移');
  ok(/renderThemeOptions\(\);/.test(J), '脚本启动时渲染卡片');
  ok(!/THEME_NAMES/.test(J), '设置页不另存一份风格名称表');

  ok(/chrome\.storage\.local\.get\(\[[^\]]*'appearanceConfig'/.test(J), '载入时读 appearanceConfig');
  ok(/appearanceConfig: \{ theme: id \}/.test(J), '切换时写入 appearanceConfig');
  ok(/if \(window\.OverseasTheme\) window\.OverseasTheme\.apply\(id\)/.test(J), '切换先应用再落盘');
  ok(/changes\[THEME_KEY\]/.test(J), '监听其它页面的切换并回填选中态');
  ok(/applyThemeChoice\(res\.appearanceConfig/.test(J), '加载时回填当前风格');
  ok(!/applyThemeChoice\([^\n]*, false\)/.test(J) && !/applyThemeChoice\([^\n]*, true\)/.test(J), '加载、切换与同步都走同一套常驻声明逻辑');
  ok(/autoBase\.className = 'theme-base theme-auto'/.test(J) && /autoBase\.id = 'themeAutoMatch'/.test(J), 'Auto 卡片内部底行显示匹配结果（复用署名行位置与字号）');
  ok(/T\.resolve\(item\.id\)/.test(J) && /createTextNode\('当前匹配 '\)/.test(J) && /autoName\.textContent = matched \? matched\.name/.test(J), '匹配行按 resolve 结果写入当前风格名');
  ok(/autoDot\.className = 'theme-auto-dot'/.test(J) && /\.theme-auto-dot \{[^}]*width: 10px; height: 10px[^}]*border-radius: 50%/.test(H), '匹配行圆点 10px，用解析风格的品牌色标识');
  ok(/#themeNotice \{[^}]*margin-top: var\(--ui-gap-card\)/.test(H), '声明与卡片网格间距加大到 --ui-gap-card');
  ok(!/已切换为/.test(J) && !/自动匹配当前浏览器/.test(J), '删除「已切换为 …」与载入提示文案');
  ok(/setUaStatus\('保存失败，请重试。', true\)/.test(J), '切换保存失败改用底部提示反馈');
  ok(/theme: 'appearance'/.test(J), '支持 #appearance 直达');
});

t('设置页功能预览：按功能各自定制，并随主题令牌着色', function () {
  var H = readExt('prism-options.html');
  var previews = H.match(/class="feature-preview [^"]+"/g) || [];
  eq(previews.length, 5, '五处功能预览：Prism / 搜索框 / 快捷方式 / 语音输入 / Edge 商店');
  ['fp-prism', 'fp-search', 'fp-shortcuts', 'fp-voice', 'fp-store'].forEach(function (cls) {
    ok(H.indexOf('feature-preview ' + cls) > 0, '存在预览 ' + cls);
  });
  // 预览是装饰性示意：统一 aria-hidden，且内部没有交互控件
  var hiddenCount = (H.match(/class="feature-preview [^"]+" aria-hidden="true"/g) || []).length;
  eq(hiddenCount, 5, '五处预览都标记 aria-hidden');
  var seg = H.slice(H.indexOf('class="feature-preview fp-voice"'), H.indexOf('<h3>语音输入</h3>', H.indexOf('class="feature-preview fp-voice"')));
  ok(!/<(input|button|select|a)\b/.test(seg), '预览内没有交互控件');

  // 封面式布局：预览贴在卡片顶部，内容在 .card-body 里；窄屏不改变预览结构
  ok(/\.card\.has-preview \{[^}]*padding: var\(--ui-gap-attach\)/.test(H), '带预览卡片用封面贴边内边距');
  ok(/\.card\.has-preview \.card-body \{[^}]*padding: var\(--ui-gap-title\)/.test(H), '预览下方内容区与普通卡片同一内边距');
  eq((H.match(/class="card[^"]*has-preview/g) || []).length, 5, '五张预览卡片都用同一封面式结构');

  // 与外观主题预览同类但不同款：按功能定制，不共用同一套 tp- 结构
  ok(/\.fp-prism-mini/.test(H) && /\.fp-sugbox/.test(H) && /\.fp-tiles/.test(H) && /\.fp-wave/.test(H) && /\.fp-store-card/.test(H), '每种预览有独立结构与样式');
  ok(!/\.feature-preview[^{]*\.tp-search/.test(H), '功能预览不复用外观卡片的预览结构');

  // 用令牌着色，自动跟随当前主题与深浅色
  var css = H.slice(H.indexOf('/* 功能预览'), H.indexOf('/* 外观：风格选择卡'));
  ok(css.indexOf('var(--ui-') > 0 && css.indexOf('var(--ui-accent)') > 0 && css.indexOf('var(--ui-surface)') > 0, '预览用界面令牌着色');
  ok(!/font-size:\s*\d/.test(css), '预览字号来自令牌');
  ok(/\.feature-preview \{[^}]*width: 100%/.test(css) && /\.feature-preview \{[^}]*height: 144px/.test(css) && /\.feature-preview \{[^}]*border-radius: var\(--ui-preview-radius\)/.test(css), '预览作为卡片封面占满宽度');
});

t('功能预览图跟随开关状态：状态属性、过渡动画与脚本联动', function () {
  var H = readExt('prism-options.html');
  var O = readExt('prism-options.js');

  // 卡片 / 页面带初始状态属性，默认值与配置默认一致
  ok(/id="cardPrism" data-on="true"/.test(H), 'Prism 预览卡带状态属性');
  ok(/id="cardEdge" data-on="true"/.test(H), 'Edge 商店预览卡默认开启（无感下载默认开）');
  ok(/id="cardShortcuts" data-on="false"/.test(H), '快捷方式预览卡默认关闭');
  ok(/id="cardVoice" data-on="true"/.test(H), '语音预览卡带状态属性');
  ok(/id="pageNewtab" data-voice="on"/.test(H), '新标签页分区带语音可用状态');

  // 关闭态 / 开启态的视觉差异与过渡
  ok(/\.card\[data-on="false"\] \.fp-tile \{[^}]*opacity: \.22;[^}]*filter: grayscale\(1\)/.test(H), '快捷方式关闭时磁贴变灰阶残影');
  ok(/\.card\[data-on="true"\] \.fp-tile\.is-add i \{ animation: fp-add-ring/.test(H), '快捷方式开启时添加磁贴有呼吸提示');
  ok(/<div class="fp-store-card">[\s\S]{0,400}class="fp-store-btn">[\s\S]{0,120}fp-store-btn-old">获取<\/span>[\s\S]{0,80}fp-store-btn-new">复制链接<\/span>/.test(H), 'Edge 预览是单张商店条目卡，一枚按钮里放「获取 / 复制链接」两态文案');
  ok(!/fp-store-flow|fp-store-arrow|fp-arrow-nudge|is-old|is-new/.test(H), '不再画旧按钮、箭头与流程，避免误读为两步操作');
  ok(/\.fp-store-btn \{[^}]*width: 86px;[^}]*border-radius: 999px/.test(H), '按钮位固定宽度，切换文案不产生布局位移');
  ok(/\.fp-store-btn-old \{[^}]*opacity: 1; transform: none;/.test(H) && /\.fp-store-btn-new \{[^}]*opacity: 0; transform: translateY\(70%\)/.test(H), '关闭时按钮位只显示「获取」');
  ok(/\.card\[data-on="true"\] \.fp-store-btn \{[^}]*background: var\(--ui-accent\)/.test(H) && /\.card\[data-on="true"\] \.fp-store-btn-old \{[^}]*opacity: 0/.test(H) && /\.card\[data-on="true"\] \.fp-store-btn-new \{[^}]*opacity: 1/.test(H), '开启时同一枚按钮换成强调色并显示「复制链接」');
  ok(/\.card\[data-on="true"\] \.fp-store-btn::before \{[^}]*animation: fp-sweep/.test(H), '开启时按钮上有光扫提示');
  ok(/\.card\[data-on="false"\] \.fp-prism-mini \{[^}]*max-height: 0;[^}]*margin-bottom: -8px;/.test(H), 'Prism 关闭时概览卡从示意图收起');
  ok(/\.card\[data-on="true"\] \.fp-wave i \{ animation: fp-wave-bounce/.test(H) && /\.card\[data-on="true"\] \.fp-caret \{ animation: fp-caret-blink/.test(H), '语音开启时波形跳动、光标闪烁');
  ok(/#pageNewtab\[data-voice="off"\] \.fp-mic \{[^}]*opacity: \.18;[^}]*filter: grayscale\(1\)/.test(H), '语音关闭时搜索框示意的麦克风淡出');
  ok(/@keyframes fp-sweep/.test(H) && /@keyframes fp-bullet/.test(H) && /@keyframes fp-sug-pulse/.test(H) && /@keyframes fp-add-ring/.test(H) && /@keyframes fp-wave-bounce/.test(H) && /@keyframes fp-caret-blink/.test(H), '预览循环动画关键帧齐全');
  ok(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]{0,220}\.feature-preview \*,[\s\S]{0,180}animation: none !important; transition: none !important;/.test(H), '减少动效时停用预览动画与过渡');
  // 预览区仍只用令牌、不加字面字号
  var css = H.slice(H.indexOf('/* 功能预览'), H.indexOf('/* 外观：风格选择卡'));
  ok(!/font-size:\s*\d/.test(css) && /color-mix\(in srgb, var\(--ui-accent\)/.test(css), '动画配色用主题令牌而非写死颜色');

  // 脚本联动：初始化、开关变更、存储变化都同步 data-on
  ok(/function setPreviewState\(id, on\)/.test(O) && /function setVoicePreview\(on\)/.test(O), '有统一的预览状态设置函数');
  ok(/setPreviewState\('cardPrism', siOn\)/.test(O), 'Prism 开关状态同步预览');
  ok(/setPreviewState\('cardEdge', \$\('edgeStoreInject'\)\.checked\)/.test(O) && /setPreviewState\('cardShortcuts', \$\('showShortcuts'\)\.checked\)/.test(O), '载入与切换时同步 Edge / 快捷方式预览');
  ok(/setVoicePreview\(\$\('cardVoice'\)\.hidden === false\)/.test(O), '语音开关状态同步预览');
  ok(/changes\[EXT_KEY\][\s\S]{0,260}setPreviewState\('cardShortcuts', !!ext\.showShortcuts\);[\s\S]{0,120}setPreviewState\('cardEdge', ext\.edgeStoreInject !== false\)/.test(O), '面板切换后设置页预览同步');
  ok(/\$\('edgeStoreInject'\)\.addEventListener\('change'[\s\S]{0,160}setPreviewState\('cardEdge'/.test(O) && /\$\('showShortcuts'\)\.addEventListener\('change'[\s\S]{0,160}setPreviewState\('cardShortcuts'/.test(O), '设置页开关变更即时更新预览');
});

t('设置页版式：图标导航 + 分区页头 + 卡片与设置行', function () {
  var H = readExt('prism-options.html');
  var O = readExt('prism-options.js');

  // 顶栏导航取代侧栏：图标 + 名称，吸顶
  ok(!/nav\.side/.test(H), '不再保留旧的侧栏导航');
  ok(/<nav class="tabs" id="nav"/.test(H), '顶栏导航条');
  ok(/nav\.tabs \{[^}]*display: flex/.test(H) && /nav\.tabs \{[^}]*border-radius: var\(--ui-nav-radius\)/.test(H)
    && /nav\.tabs \{[^}]*position: sticky/.test(H), '导航是吸顶的横向胶囊条');
  ok(/nav\.tabs a svg \{[^}]*width: var\(--ui-icon-sm\)/.test(H), '导航图标用图标尺寸令牌');
  var nav = H.slice(H.indexOf('<nav class="tabs"'), H.indexOf('</nav>'));
  eq((nav.match(/<svg viewBox="0 0 16 16" aria-hidden="true">/g) || []).length, 6, '六个顶级项各有一个图标');
  eq((nav.match(/<span>[^<]+<\/span>/g) || []).length, 6, '六个顶级项各有一个名称');
  ok(/nav\.tabs a\.on \{[^}]*background: var\(--ui-nav-on-bg\)/.test(H), '导航选中态用令牌底色');
  ok(/#nav a/.test(O), '脚本仍通过 #nav a 管理选中项');

  // 每个分区都有页头：标题 + 一句说明，没有多余的小标签
  eq((H.match(/class="page-head"/g) || []).length, 6, '六个分区各有页头');
  eq((H.match(/class="page-title"/g) || []).length, 6, '页头标题各一个');
  ok(!/page-kicker/.test(H), '页头不再重复导航名称的小标签');
  ['AI', 'Prism', '增强功能', '新标签页', '外观', '关于'].forEach(function (n) {
    ok(H.indexOf('class="page-title">' + n + '<') > 0, '页头标题 ' + n);
  });

  // 卡片结构：标题块（图标可选）+ 设置行 + 卡片内操作
  ok(/<div class="card-head">/.test(H) && /<div class="card-head-text">/.test(H), '卡片用统一的标题块');
  ok(/\.card \{[^}]*container-type: inline-size/.test(H), '卡片是容器查询的容器');
  eq((H.match(/class="card-icon"/g) || []).length, 5, '五张无预览的卡片各有一个图标标题块（含关于页 Browser Info 大卡）');
  ok(/\.card-icon \{[^}]*background: var\(--ui-accent-soft\)/.test(H), '图标块用强调色浅底');
  ok(/<div class="rows">/.test(H) && (H.match(/<div class="rows">/g) || []).length >= 6, '设置行成组出现');
  ok(/\.rows > \.row:first-child \{ border-top: 0; \}/.test(H), '首行不画分隔线');
  ok(!/\.row:first-child \{[^}]*padding-top: 0/.test(H) && !/\.row:last-child \{[^}]*padding-bottom: 0/.test(H), '行内边距上下对称，悬浮底色不贴边');
  ok(/\.rows \{[^}]*display: flex;[^}]*flex-direction: column;[^}]*gap: var\(--ui-row-gap\);/.test(H), '设置行组用纵向节奏容器，行块间距走令牌');
  ok(!/\.card-head:has\(\+ \.rows\)/.test(H) && !/\.rows:last-child \{ margin-bottom/.test(H) && !/max\(0px, calc\(var\(--ui-gap-(?:card|title|block)\) - var\(--ui-row-pad-y\)\)\)/.test(H), '取消归零与负外边距抵消，所有块间距由统一节奏给出');
  ok(/\.card-actions \{[^}]*margin-top: var\(--ui-gap-card\);[^}]*padding-top: var\(--ui-gap-card\);/.test(H), '卡片内操作区与行组用统一块间距');
  ok(/\.edge-result \{\s*margin-top: var\(--ui-gap-card\);/.test(H) && /\.sub-block \{\s*border-top: var\(--ui-row-divider\);\s*margin-top: var\(--ui-gap-card\);/.test(H), '结果块与子块跟随统一块间距');
  ok(/\.row \{[^}]*margin-left: calc\(-1 \* var\(--ui-row-pad-x\)\)/.test(H), '行左右负外边距抵消内边距，文字与标题左对齐');

  // 设置行：名称说明在左、控件在右；窄卡片自动堆叠；开关行始终左右
  ok(/\.row \{[^}]*display: grid/.test(H) && /\.row \{[^}]*border-top: var\(--ui-row-divider\)/.test(H), '设置行是带分隔线的网格');
  ok(/@container \(min-width: 520px\) \{[\s\S]{0,200}\.row:not\(\.switch\) \{[\s\S]{0,160}grid-template-columns: minmax\(0, 1fr\) minmax\(220px, 340px\)/.test(H), '卡片够宽时名称在左、控件在右');
  ok(/\.row\.switch \{[^}]*grid-template-columns: minmax\(0, 1fr\) auto/.test(H), '开关行始终左右排布');
  ok(/\.row-main > label \{[^}]*font-size: var\(--ui-fs-body\)/.test(H) && /\.row-main > label \{[^}]*font-weight: var\(--ui-row-label-weight\)/.test(H), '设置项名称用正文字号与字重令牌');
  ok(/\.row-main > \.hint \{ margin-top: var\(--ui-gap-tight\); \}/.test(H), '说明紧贴名称');
  ok(/\.row-ctl > input\[type="number"\] \{ align-self: flex-end; \}/.test(H), '数字输入框在控件列内靠右对齐，右侧与其它控件齐平');
  ok(!/field-grid/.test(H), '不再使用双列字段网格');
  eq((H.match(/class="row switch"/g) || []).length, 2, '两个开关行：无感下载 / 快捷方式');

  // 操作：卡片内操作与页面保存栏
  ok(/\.card-actions \{[^}]*border-top: var\(--ui-row-divider\)/.test(H), '卡片内操作与设置行同一条分隔线');
  ok(/\.actions \{[^}]*border: 1px solid var\(--ui-stroke\)/.test(H) && /\.actions \{[^}]*border-radius: var\(--ui-savebar-radius\)/.test(H), '页面保存栏独立成条');
  ok(/\.actions button \{ margin-left: auto; \}/.test(H) && /\.actions \.status \{ order: -1; \}/.test(H), '保存栏状态在左、按钮在右');

  // 网格：设置类页面单列卡片，新标签页三列自适应，关于两列，外观直接是风格卡
  ok(!/grid-prism|grid-ext|card-stack/.test(H), 'Prism 与增强功能改为单列卡片');
  ok(/\.grid-newtab \{[^}]*repeat\(auto-fit, minmax\(300px, 1fr\)\)/.test(H), '新标签页自适应多列');
  ok(/\.grid-about \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/.test(H), '关于两列');
  var i = H.indexOf('<section class="page" data-page="appearance"');
  var sec = H.slice(i, H.indexOf('</section>', i));
  ok(!/class="card"/.test(sec) && /class="theme-grid"/.test(sec), '外观页不套外层卡片');

  var C = readExt('themes.css');
  ok(/html\[data-ui-theme="immersive"\] nav\.tabs/.test(C) && !/nav\.side/.test(C), 'Immersive 主题覆盖跟随顶栏导航');
  ok(/--ui-nav-on-bg: linear-gradient\(135deg, #0a59f7, #3d86ff\)/.test(C), 'Immersive 导航选中态由令牌给出');
});

t('外观风格：设置页组件按各体系官方规格接管（组件令牌）', function () {
  var T = readExt('ui-tokens.css');
  var H = readExt('prism-options.html');
  var P = readExt('prism-popup.html');
  var C = readExt('themes.css');

  // 1) 组件令牌集中定义，Fluent 取默认值
  ['--ui-row-divider', '--ui-row-pad-y', '--ui-row-pad-x', '--ui-row-min-h', '--ui-row-hover-bg',
   '--ui-row-hover-radius', '--ui-row-label-weight', '--ui-row-gap',
   '--ui-switch-w: 40px', '--ui-switch-h: 20px', '--ui-switch-thumb: 12px', '--ui-switch-edge: 9px',
   '--ui-btn-h', '--ui-btn-radius', '--ui-btn-pad-x', '--ui-btn-weight',
   '--ui-field-h', '--ui-field-radius', '--ui-field-focus-ring',
   '--ui-card-radius', '--ui-card-shadow', '--ui-card-icon-size', '--ui-card-icon-radius',
   '--ui-preview-radius', '--ui-savebar-radius',
   '--ui-nav-radius', '--ui-nav-item-radius', '--ui-nav-item-pad-x', '--ui-nav-item-pad-y',
   '--ui-nav-hover-bg', '--ui-nav-on-bg', '--ui-nav-on-color', '--ui-nav-on-weight', '--ui-nav-on-shadow',
   '--ui-sug-pad', '--ui-sug-radius', '--ui-sug-item-radius', '--ui-sug-item-pad-x', '--ui-sug-item-pad-y',
   '--ui-sug-tr-radius', '--ui-sug-badge-radius', '--ui-sug-tag-pad-y'
  ].forEach(function (k) {
    ok(T.indexOf(k) >= 0, '令牌文件定义 ' + k);
  });

  // 2) 设置页与弹窗只消费令牌，不再写死开关 / 按钮 / 输入框几何
  [['设置页', H], ['弹窗', P]].forEach(function (pair) {
    var css = pair[1].slice(pair[1].indexOf('<style>'), pair[1].indexOf('</style>'));
    ok(/width: var\(--ui-switch-w\)/.test(css) && /height: var\(--ui-switch-h\)/.test(css), pair[0] + ' 开关尺寸走令牌');
    ok(/left: calc\(var\(--ui-switch-edge\) - var\(--ui-switch-thumb\) \/ 2\)/.test(css), pair[0] + ' 滑块按「中心到边距离」定位');
    ok(/left: calc\(var\(--ui-switch-w\) - var\(--ui-switch-edge\) - var\(--ui-switch-thumb-on\) \/ 2\)/.test(css), pair[0] + ' 选中滑块按同一距离定位');
    ok(!/width: 40px; height: 20px/.test(css) && !/translateX\(20px\)/.test(css), pair[0] + ' 不再写死 40×20 与 20px 位移');
  });
  ok(/height: var\(--ui-btn-h\)/.test(H) && /border-radius: var\(--ui-btn-radius\)/.test(H), '设置页按钮走按钮令牌');
  ok(/height: var\(--ui-field-h\)/.test(H) && /border-radius: var\(--ui-field-radius\)/.test(H), '设置页输入框走输入令牌');
  ok(/box-shadow: var\(--ui-field-focus-ring\)/.test(H), '聚焦环走令牌');
  ok(/min-height: var\(--ui-row-min-h\)/.test(H) && /border-radius: min\(var\(--ui-row-hover-radius\), var\(--ui-card-radius\)\)/.test(H), '设置行高度与悬浮圆角走令牌，且圆角不超过卡片圆角');
  ok(/border-radius: var\(--ui-card-radius\)/.test(H) && /box-shadow: var\(--ui-card-shadow\)/.test(H), '卡片圆角与阴影走令牌');
  ok(/border-radius: var\(--ui-nav-radius\)/.test(H) && /background: var\(--ui-nav-on-bg\)/.test(H), '导航圆角与选中态走令牌');
  ok(/--ui-nav-radius: 8px/.test(T) && /--ui-nav-item-radius: 6px/.test(T) && /--ui-nav-item-pad-y: 5px/.test(T), 'Fluent 顶栏导航与搜索分类条同形（容器 8 / 项 6 / 项高 30）');
  ok(/--ui-accent-soft-2: rgba\(0, 120, 212, 0\.18\)/.test(T) && /--ui-nav-on-shadow: inset 0 0 0 1px var\(--ui-accent-soft-2\)/.test(T), 'Fluent 导航选中态带 1px 浅底描边');
  ok(/nav\.tabs a \{[^}]*padding: var\(--ui-nav-item-pad-y\) var\(--ui-nav-item-pad-x\) var\(--ui-nav-item-pad-y\) var\(--ui-pad-control\);/.test(H), '导航项纵向内边距走令牌');

  // 3) Chrome：Chromium cr_button / cr_toggle / cr_shared_vars 规格
  var chrome = C.slice(C.indexOf('html[data-ui-theme="chrome"] {'), C.indexOf('/* ======================= Acorn'));
  ['--ui-btn-h: 36px', '--ui-btn-radius: 100px', '--ui-btn-weight: 500',
   '--ui-switch-w: 26px', '--ui-switch-h: 16px', '--ui-switch-thumb: 8px', '--ui-switch-thumb-on: 12px',
   '--ui-switch-edge: 8px', '--ui-row-divider: none', '--ui-row-min-h: 64px', '--ui-row-pad-x: 12px',
   '--ui-card-radius: 8px', '--ui-nav-on-bg: #d3e3fd', '--ui-field-radius: 8px 8px 0 0'
  ].forEach(function (k) {
    ok(chrome.indexOf(k) >= 0, 'Chrome 规格 ' + k);
  });
  ok(/html\[data-ui-theme="chrome"\] \.card,\s*html\[data-ui-theme="chrome"\] \.card:hover \{ border-color: transparent; \}/.test(C), 'Chrome 卡片靠阴影不靠描边');
  ok(/html\[data-ui-theme="chrome"\] button\.primary/.test(C) && /html\[data-ui-theme="chrome"\] \.wrap button,/.test(C), 'Chrome 按钮分文本按钮与填充主按钮');

  // 4) Acorn：tokens-shared.css / moz-toggle.css 规格
  var acorn = C.slice(C.indexOf('html[data-ui-theme="acorn"] {'), C.indexOf('/* ======================= Immersive Live'));
  ['--ui-switch-w: 32px', '--ui-switch-h: 16px', '--ui-switch-thumb: 12px', '--ui-switch-edge: 8px',
   '--ui-btn-h: 32px', '--ui-btn-radius: 4px', '--ui-field-radius: 4px',
   '--ui-card-radius: 8px', '--ui-row-hover-radius: 4px', '--ui-nav-on-shadow: inset 0 -2px 0 var(--ui-accent)'
  ].forEach(function (k) {
    ok(acorn.indexOf(k) >= 0, 'Acorn 规格 ' + k);
  });
  ok(/html\[data-ui-theme="acorn"\] \.card,\nhtml\[data-ui-theme="acorn"\] \.top-card,\nhtml\[data-ui-theme="acorn"\] \.modal-card,\nhtml\[data-ui-theme="acorn"\] \.theme-card \{ border-color: color-mix\(in srgb, var\(--ui-text\) 10%, transparent\); \}/.test(C), 'Acorn 卡片描边 10%');

  // 5) Immersive Live：HarmonyOS 开关 / 列表 / 圆角规格
  var imm = C.slice(C.indexOf('html[data-ui-theme="immersive"] {'), C.indexOf('/* 页面基底'));
  ['--ui-switch-w: 32px', '--ui-switch-h: 22px', '--ui-switch-radius: 11px', '--ui-switch-thumb: 18px',
   '--ui-switch-edge: 11px', '--ui-row-min-h: 64px', '--ui-row-pad-x: 13px', '--ui-row-hover-radius: var(--ui-card-radius)',
   '--ui-btn-radius: 18px', '--ui-field-radius: 18px', '--ui-card-radius: 16px'
  ].forEach(function (k) {
    ok(imm.indexOf(k) >= 0, 'Immersive 规格 ' + k);
  });

  ok((chrome.match(/--ui-nav-item-pad-y: 7px/g) || []).length === 1 && (acorn.match(/--ui-nav-item-pad-y: 7px/g) || []).length === 1 && (imm.match(/--ui-nav-item-pad-y: 7px/g) || []).length === 1, '其余三套主题保持原有导航项高度');
  // 5b) 深色主题：沉浸的输入框与次要按钮必须有深色玻璃，不能沿用浅色底
  var immDark = C.slice(C.indexOf('@media (prefers-color-scheme: dark) {', C.indexOf('html[data-ui-theme="immersive"] .wrap input[type="text"]')));
  ok(/html\[data-ui-theme="immersive"\] \.wrap \.ui-select-trigger,\n[^}]*background-color: rgba\(8, 20, 44, 0\.55\)/.test(immDark), '沉浸深色输入框用深色玻璃底');
  ok(/html\[data-ui-theme="immersive"\] \.wrap button,\n[^}]*html\[data-ui-theme="immersive"\] \.card button,\n[^}]*\{[^}]*background: rgba\(255, 255, 255, 0\.08\)/.test(immDark), '沉浸深色次要按钮用深色玻璃');
  ok(/--ui-card-shadow: 0 0\.25px 0\.75px rgba\(0, 0, 0, 0\.20\), 0 2px 6px rgba\(0, 0, 0, 0\.40\)/.test(C), 'Acorn 深色卡片阴影用深色档');

  // 5c) 卡片 / 行 / 字段令牌贯穿设置页、弹窗、授权页、外观卡片与新标签页编辑弹窗
  var PM = readExt('permission.html');
  var N = readExt('newtab.html');
  ok(/--ui-row-gutter: 0px/.test(T), '令牌文件定义行容器留白');
  ok(/--ui-row-gutter: 8px/.test(chrome) && /--ui-row-gutter: 8px/.test(acorn) && /--ui-row-gutter: 8px/.test(imm), '三套主题的行容器留白 8px');
  ok(/--ui-row-gap: 0px/.test(T), 'Fluent 行块间距为 0（分隔线风格）');
  ok(/--ui-row-gap: 4px/.test(chrome) && /--ui-row-gap: 4px/.test(acorn) && /--ui-row-gap: 8px/.test(imm), '无分隔线主题给行块留出底色间隙');
  ok(!/--ui-row-hover-radius:\s*999px/.test(C) && /--ui-row-hover-radius: var\(--ui-card-radius\)/.test(imm), '内容块行圆角不用胶囊值，与卡片同层级');
  ok(/\.row \{[^}]*border-radius: min\(var\(--ui-row-hover-radius\), var\(--ui-card-radius\)\)/.test(H) && /\.row \{[^}]*border-radius: min\(var\(--ui-row-hover-radius\), var\(--ui-card-radius\)\)/.test(P), '设置页与弹窗行圆角都受容器卡片封顶（嵌套圆角层级）');
  ok(/--ui-row-hover-bg: rgba\(10, 89, 247, 0\.08\)/.test(imm) && /--ui-row-hover-bg: rgba\(255, 255, 255, 0\.10\)/.test(C), '沉浸行悬浮底色浅色用主题蓝 8%、深色用白 10%');
  ok(/\.theme-card \{[^}]*border-radius: var\(--ui-card-radius\)/.test(H) && /\.theme-card \{[^}]*box-shadow: var\(--ui-card-shadow\)/.test(H), '外观选择卡与普通卡片同一套圆角与阴影');
  ok(/\.theme-preview \{[^}]*border-radius: var\(--ui-preview-radius\)/.test(C), '主题预览圆角走预览令牌');
  ok(/\.edge-result \{[^}]*border-radius: var\(--ui-card-radius\)/.test(H), '结果块圆角与卡片同一令牌');
  ok(/\.sub-block \{\s*border-top: var\(--ui-row-divider\)/.test(H) && /\.kv \{[^}]*border-bottom: var\(--ui-row-divider\)/.test(H), '子块与键值行分隔线走行分隔线令牌');
  ok(/html\[data-ui-theme="chrome"\] \.top-card,\nhtml\[data-ui-theme="chrome"\] \.modal-card,\nhtml\[data-ui-theme="chrome"\] \.theme-card \{ border-color: transparent; \}/.test(C), 'Chrome 弹窗卡 / 主题卡靠阴影不靠描边');
  ok(/html\[data-ui-theme="chrome"\] \.edge-result \{ border-color: transparent; background: var\(--ui-surface-muted\); \}/.test(C), 'Chrome 结果块用填充底色而非描边');
  ok(/html\[data-ui-theme="immersive"\] \.card,\nhtml\[data-ui-theme="immersive"\] nav\.tabs,\nhtml\[data-ui-theme="immersive"\] \.top-card,\nhtml\[data-ui-theme="immersive"\] \.theme-card,/.test(C), '沉浸玻璃卡片覆盖外观选择卡');
  ok(/html\[data-ui-theme="immersive"\] \.card,\n  html\[data-ui-theme="immersive"\] nav\.tabs,\n  html\[data-ui-theme="immersive"\] \.top-card,\n  html\[data-ui-theme="immersive"\] \.theme-card \{/.test(C), '沉浸深色玻璃卡片同样覆盖外观选择卡');
  ok(/\.theme-option input:checked \+ \.theme-card \{[^}]*box-shadow: 0 0 0 1px var\(--ui-accent\), var\(--ui-card-shadow\);/.test(H), '选中主题卡保留卡片投影');

  // 弹窗：卡片与行都已接入组件令牌
  ok(/\.top-card \{[^}]*padding: 0 var\(--ui-row-gutter\)/.test(P) && /\.top-card \{[^}]*border-radius: var\(--ui-card-radius\)/.test(P) && /\.top-card \{[^}]*box-shadow: var\(--ui-card-shadow\)/.test(P), '弹窗卡片走卡片令牌');
  ok(/\.row \{[^}]*min-height: var\(--ui-row-min-h\)/.test(P) && /\.row \{[^}]*border-radius: min\(var\(--ui-row-hover-radius\), var\(--ui-card-radius\)\)/.test(P) && /\.row:hover \{ background: var\(--ui-row-hover-bg\); \}/.test(P), '弹窗设置行走行高与悬浮令牌，圆角同样受卡片封顶');
  ok(/\.top-head \+ \.row \{ border-top: var\(--ui-row-divider\); \}/.test(P) && /\.row \+ \.row \{ border-top: var\(--ui-row-divider\); margin-top: var\(--ui-row-gap\); \}/.test(P), '弹窗行分隔线与行块间距走令牌');
  ok(/\.top-head \{[^}]*padding: var\(--ui-gap-card\) calc\(var\(--ui-gap-card\) - var\(--ui-row-gutter\)\) var\(--ui-gap-title\); \}/.test(P) && /\.top-card \{[^}]*padding: 0 var\(--ui-row-gutter\) var\(--ui-row-gutter\)/.test(P), '弹窗标题到行组、行组到卡片底用统一间距与 gutter');
  ok(/\.head \{[^}]*border-bottom: var\(--ui-row-divider\)/.test(P) && /\.row-title \{[^}]*font-weight: var\(--ui-row-label-weight\)/.test(P), '弹窗页头分隔线与行名称字重走令牌');

  // 授权页：卡片走卡片令牌，按钮是主按钮
  ok(/<button id="grant" class="primary" type="button">/.test(PM), '授权页按钮声明为主按钮');
  ok(/\.card \{[^}]*border-radius: var\(--ui-card-radius\)/.test(PM) && /\.card \{[^}]*box-shadow: var\(--ui-card-shadow\)/.test(PM), '授权页卡片走卡片令牌');
  ok(/height: var\(--ui-btn-h\)/.test(PM) && !/height: var\(--ui-control-h\)/.test(PM), '授权页按钮高度用按钮令牌');

  ok(/html\[data-ui-theme="acorn"\] button\.primary,\nhtml\[data-ui-theme="acorn"\] \.foot \.btn\.primary \{[^}]*color: var\(--ui-on-accent\);/.test(C), 'Acorn 主按钮文字随深浅色切换');
  ok(/html\[data-ui-theme="immersive"\] \.wrap button\.primary:hover,\n  html\[data-ui-theme="immersive"\] \.card button\.primary:hover/.test(C), '沉浸深色主按钮悬浮态不被次要按钮规则覆盖');

  // 新标签页：多语言搜索开关与编辑弹窗输入框跟随主题
  ok(/\.lang-switch \.switch-track \{[^}]*width: var\(--ui-switch-w\)/.test(N) && /\.lang-switch \.switch-track \{[^}]*height: var\(--ui-switch-h\)/.test(N), '新标签页语言开关轨道走切换令牌');
  ok(/\.lang-switch \.switch-thumb \{[^}]*left: calc\(var\(--ui-switch-edge\) - var\(--ui-switch-thumb\) \/ 2\)/.test(N), '语言开关滑块按中心到边距离定位');
  ok(/\.lang-switch\[aria-checked="true"\] \.switch-thumb \{[^}]*left: calc\(var\(--ui-switch-w\) - var\(--ui-switch-edge\) - var\(--ui-switch-thumb-on\) \/ 2\)/.test(N), '语言开关选中滑块按同一距离定位');
  ok(!/translateX\(1[01]px\)/.test(N), '语言开关不再写死滑块位移');
  ok(/html\[data-ui-theme="chrome"\] \.sc-panel input,\nhtml\[data-ui-theme="acorn"\] \.sc-panel input,\nhtml\[data-ui-theme="immersive"\] \.sc-panel input \{/.test(C), '非 Fluent 编辑弹窗输入框走字段令牌');
  ok(/html\[data-ui-theme="immersive"\] \.sc-panel input:focus \{[^}]*box-shadow: var\(--ui-field-focus-ring\);/.test(C), '编辑弹窗输入聚焦环走令牌');
  ok(/html\[data-ui-theme="chrome"\] \.sc-head,\nhtml\[data-ui-theme="chrome"\] \.sc-icon-picker,/.test(C), '非 Fluent 编辑弹窗分区线去掉');

  // 5d) 交互细节对齐开源组件库：字重 / 禁用 / 焦点环 / 悬停与按下 / 填充式输入框 / 下拉箭头 / 开关涟漪
  ok(/--ui-disabled-opacity: 0\.4/.test(T) && /--ui-weight-heading: 600/.test(T) && /--ui-btn-border: var\(--ui-field-border\)/.test(T) && /--ui-btn-min-w: 0px/.test(T) && /--ui-card-shadow-hover: none/.test(T), '字重 / 禁用 / 按钮边框 / 卡片悬浮阴影有 Fluent 默认令牌');
  ok(/\.page-title \{[^}]*font-weight: var\(--ui-weight-heading\)/.test(H) && /\.card h3 \{[^}]*font-weight: var\(--ui-weight-heading\)/.test(H) && /\.theme-name \{[^}]*font-weight: var\(--ui-weight-heading\)/.test(H), '设置页标题字重走令牌');
  ok(/\.head-name \{[^}]*font-weight: var\(--ui-weight-heading\)/.test(P) && /\.top-name \{[^}]*font-weight: var\(--ui-weight-heading\)/.test(P), '弹窗标题字重走令牌');
  ok(/font-weight: var\(--ui-weight-heading\)/.test(PM), '授权页标题字重走令牌');
  ok(/button:disabled \{ opacity: var\(--ui-disabled-opacity\); cursor: not-allowed; \}/.test(H), '设置页禁用透明度走令牌');
  ok(/\.edge-icon-btn \{\s*flex: none;\s*min-width: 0;/.test(H), '图标按钮不参与按钮最小宽');
  ok(/button:active \{ background: var\(--ui-surface-press\); \}/.test(H), 'Fluent 按钮按下用按下底色令牌');

  // Chrome：cr_input filled / cr_button / cr_toggle / cr_checkbox 状态
  ok(/--ui-field-bg: #e1e3e1/.test(chrome) && /--ui-field-radius: 8px 8px 0 0/.test(chrome) && /--ui-field-focus-ring: inset 0 -2px 0 0 var\(--ui-accent\)/.test(chrome), 'Chrome 输入框用 cr-input filled 规格');
  ok(/--ui-btn-border: #a8c7fa/.test(chrome) && /--ui-btn-min-w: 5\.14em/.test(chrome) && /--ui-weight-heading: 500/.test(chrome) && /--ui-disabled-opacity: 0\.38/.test(chrome), 'Chrome 按钮描边 / 最小宽 / 标题字重 / 禁用透明度');
  ok(/--ui-switch-border: 1px solid #747775/.test(chrome) && /--ui-switch-off-bg: #e1e3e1/.test(chrome) && /--ui-switch-hover-border: #747775/.test(chrome), 'Chrome 开关轨道用 surface-variant + outline');
  ok(/html\[data-ui-theme="chrome"\] \.toggle \.thumb::before \{[^}]*width: 20px; height: 20px;/.test(C) && /html\[data-ui-theme="chrome"\] \.toggle:hover \.thumb::before/.test(C), 'Chrome 开关悬停出现 20px 圆形涟漪');
  ok(/html\[data-ui-theme="chrome"\] \.toggle input:not\(:checked\):active \+ \.track \.thumb \{[^}]*width: 10px; height: 10px;/.test(C) && /html\[data-ui-theme="chrome"\] \.toggle input:checked:active \+ \.track \.thumb \{[^}]*width: 14px; height: 14px;/.test(C), 'Chrome 开关按下滑块放大 10 / 14');
  ok(/html\[data-ui-theme="chrome"\] \.toggle:hover input:checked \+ \.track \.thumb \{ background: #d3e3fd; \}/.test(C) && /html\[data-ui-theme="chrome"\] \.toggle:hover input:checked \+ \.track \.thumb \{ background: #0842a0; \}/.test(C), 'Chrome 开关选中悬停换 primary-container（深浅各一）');
  ok(/--ui-nav-on-bg: #0842a0/.test(C) && /--ui-on-accent: #062e6f/.test(C), 'Chrome 深色导航容器与 on-primary 对齐 cr_shared_vars');
  ok(/html\[data-ui-theme="chrome"\] \.wrap button:active,[\s\S]{0,160}color-mix\(in srgb, var\(--ui-text\) 12%, transparent\)/.test(C), 'Chrome 按钮按下叠 12% 状态层');
  ok(/html\[data-ui-theme="chrome"\] \.ui-select-chev-stroke \{ display: none; \}/.test(C) && /html\[data-ui-theme="chrome"\] \.ui-select-chev-fill \{ display: block; fill: currentColor; stroke: none; \}/.test(C), 'Chrome 自定义下拉用填充三角箭头');
  ok(/html\[data-ui-theme="chrome"\] \{\n    --bg: #202124;[\s\S]{0,2200}--ui-field-bg: #444746;[\s\S]{0,200}--ui-field-border-strong: #8e918f;/.test(C) && /--ui-btn-border: #047db7;/.test(C) && /--ui-switch-off-bg: #444746;/.test(C), 'Chrome 深色输入框 / 按钮描边 / 开关用深色档');

  // Acorn：moz-button / moz-toggle 状态
  ok(/--ui-btn-weight: 600/.test(acorn) && /--ui-btn-border: transparent/.test(acorn) && /--ui-field-focus-ring: 0 0 0 2px var\(--ui-accent\)/.test(acorn) && /--ui-disabled-opacity: 0\.5/.test(acorn), 'Acorn 按钮字重 / 无描边 / 输入聚焦环 / 禁用透明度');
  ok(/--ui-card-shadow-hover: 0 0\.5px 2px rgba\(0, 0, 0, 0\.05\), 0 4px 16px rgba\(0, 0, 0, 0\.10\)/.test(acorn) && /--ui-card-shadow-hover: 0 0\.5px 2px rgba\(0, 0, 0, 0\.20\), 0 4px 16px rgba\(0, 0, 0, 0\.40\)/.test(C), 'Acorn 卡片悬浮阴影 level-4 深浅各一档');
  ok(/html\[data-ui-theme="acorn"\] \.wrap button \{[^}]*background: color-mix\(in srgb, var\(--ui-text\) 13%, transparent\)[^}]*border-color: transparent/s.test(C) || /html\[data-ui-theme="acorn"\] \.wrap button,[\s\S]{0,160}background: color-mix\(in srgb, var\(--ui-text\) 13%, transparent\);[\s\S]{0,120}border-color: transparent;/.test(C), 'Acorn 次要按钮 13% 底且无描边');
  ok(/html\[data-ui-theme="acorn"\] \.wrap button:hover,[\s\S]{0,200}17%, transparent/.test(C) && /html\[data-ui-theme="acorn"\] \.wrap button:active,[\s\S]{0,200}30%, transparent/.test(C), 'Acorn 按钮悬停 17% / 按下 30%');
  ok(/html\[data-ui-theme="acorn"\] button\.primary:active \{[^}]*color-mix\(in srgb, var\(--ui-accent\) 80%, #000\)/.test(C) && /html\[data-ui-theme="acorn"\] button:focus-visible,[\s\S]{0,120}outline: 2px solid var\(--ui-accent\)/.test(C), 'Acorn 主按钮按下加深、焦点环用主色');
  ok(/html\[data-ui-theme="acorn"\] \.toggle input:not\(:checked\):active \+ \.track \{ background: color-mix\(in srgb, var\(--ui-text\) 30%, transparent\); \}/.test(C) && /html\[data-ui-theme="acorn"\] \.toggle:hover input:checked \+ \.track \{ background: var\(--ui-accent-hover\); \}/.test(C), 'Acorn 开关悬停 / 按下状态');
  ok(/html\[data-ui-theme="acorn"\] \.wrap \.ui-select-trigger:focus,[\s\S]{0,200}box-shadow: var\(--ui-field-focus-ring\);/.test(C), 'Acorn 自定义下拉触发器聚焦环走字段令牌');

  // Immersive：HarmonyOS 按下 / 焦点 / 权重
  ok(/--ui-weight-heading: 500/.test(imm) && /--ui-disabled-opacity: 0\.4/.test(imm), 'Immersive 标题 Medium、禁用 40%');
  ok(/html\[data-ui-theme="immersive"\] \.wrap button:active,[\s\S]{0,160}rgba\(255, 255, 255, 0\.78\)/.test(C) && /html\[data-ui-theme="immersive"\] button\.primary:active \{ background: linear-gradient\(135deg, #0840b8, #2f70ea\); \}/.test(C), 'Immersive 按钮按下态');
  ok(/html\[data-ui-theme="immersive"\] button:focus-visible,[\s\S]{0,120}outline: 2px solid var\(--ui-accent\)/.test(C), 'Immersive 按钮焦点环用主色');
  ok(/html\[data-ui-theme="immersive"\] \.ui-select-menu \{\n  backdrop-filter: blur\(30px\) saturate\(180%\);/.test(C), 'Immersive 自定义下拉菜单带玻璃模糊');

  // 5e) 触发式浮层：译文块衔接、下拉滚动条、菜单 / 编辑弹窗 / 语音 / 录音态
  ok(/\.sug \{[^}]*scrollbar-width: thin;[^}]*scrollbar-color: var\(--stroke-strong\) transparent;/.test(N) && /\.sug::-webkit-scrollbar \{[^}]*width: 8px;/.test(N), '联想下拉滚动条细且跟主题描边色');
  var NJ = readExt('newtab.js');
  ok(/\.sug \{[^}]*padding: var\(--ui-sug-pad\);[^}]*border-radius: var\(--ui-sug-radius\);/.test(N) && /\.sug li \{[^}]*padding: var\(--ui-sug-item-pad-y\) var\(--ui-sug-item-pad-x\);[^}]*border-radius: var\(--ui-sug-item-radius\);/.test(N), '联想下拉容器与行的内边距 / 圆角走令牌');
  ok(/\.sug li\.tr-sug \{[^}]*border-radius: var\(--ui-sug-tr-radius\) var\(--ui-sug-tr-radius\) 0 0;/.test(N) && /\.sug li\.tr-tag \{[^}]*border-radius: 0 0 var\(--ui-sug-tr-radius\) var\(--ui-sug-tr-radius\);/.test(N) && !/\.sug li\.tag \{[^}]*border-radius/.test(N), '译文块成组圆角由同一令牌推导；联想来源行只做分隔线');
  ok(/\.sug li\.tr-tag \{[^}]*margin: 0;/.test(N) && /\.sug li\.tr-tag:not\(:last-child\) \{[^}]*margin-bottom: calc\(var\(--ui-sug-pad\) \+ 1px\);/.test(N) && !/margin-bottom: calc\(-1 \* var\(--ui-sug-pad\)\)/.test(N), '所有行都住在容器内边距里：只在后面还有内容时加间隔，末行不抵容器内边距');
  ok(/\.sug li\.tag \{[^}]*margin-top: var\(--ui-sug-pad\);/.test(N) && /\.sug li\.tag \{/.test(N) && !/\.sug li\.tag:last-child/.test(N) && !/\.sug li\.tr-tag:last-child/.test(N), '联想来源行与译文来源行一视同仁，没有末行负外边距特例');
  ok(/--search-border: 1px;/.test(N) && /\.sug \{[^}]*left: calc\(-1 \* var\(--search-border\)\);[^}]*right: calc\(-1 \* var\(--search-border\)\);[^}]*top: calc\(100% \+ 6px \+ var\(--search-border\)\);/.test(N), '下拉按外缘对齐搜索框、距框底恒为 6px（绝对定位包含块按 1px 边框补偿）');
  ok(/\.sug li\.tag \{[^}]*margin-top: var\(--ui-sug-pad\);/.test(N) && /\.sug li\.tag \{[^}]*padding: var\(--ui-sug-tag-pad-y\) var\(--ui-sug-item-pad-x\);/.test(N) && /\.sug li\.tr-tag \{[^}]*padding: var\(--ui-sug-tag-pad-y\) var\(--ui-sug-item-pad-x\);/.test(N), '来源行与联想词共用左右内边距，上间距跟容器内边距');
  ok(/--ui-sug-pad: 4px;/.test(T) && /--ui-sug-item-pad-x: 16px;/.test(T) && /--ui-sug-tr-radius: 6px;/.test(T) && /--ui-sug-badge-radius: 4px;/.test(T), 'Fluent 联想下拉几何默认令牌');
  ok(/--ui-sug-pad: 8px;[\s\S]{0,200}--ui-sug-item-pad-x: 16px;[\s\S]{0,160}--ui-sug-tr-radius: 12px;/.test(chrome) && /--ui-sug-pad: 6px;[\s\S]{0,200}--ui-sug-item-pad-x: 14px;[\s\S]{0,160}--ui-sug-tr-radius: 12px;/.test(acorn) && /--ui-sug-pad: 8px;[\s\S]{0,200}--ui-sug-item-pad-x: 16px;[\s\S]{0,160}--ui-sug-tr-radius: 16px;/.test(imm), '三主题以令牌声明自己的下拉内边距 / 行内边距 / 译文块圆角');
  ok(!/data-ui-theme="(?:chrome|acorn|immersive)"\] \.sug li\.(?:tag|tr-tag):last-child/.test(C) && !/data-ui-theme="(?:chrome|acorn|immersive)"\] \.sug li\.tr-tag:not\(:last-child\)/.test(C) && !/data-ui-theme="(?:chrome|acorn|immersive)"\] \.sug li\.tr-sug \{ border-radius/.test(C), '主题不再为末行 / 来源行 / 译文块写死外边距与圆角');
  ok(!/var pad = 12;/.test(NJ) && /var cs = getComputedStyle\(sug\);/.test(NJ) && /function outerH\(el\)/.test(NJ), 'fitRows 按实际样式计算内边距与来源行外边距，不硬编码 12px');
  ok(!/\.translate-result|\.tr-copy/.test(C), '主题里不再保留旧译文卡片的死规则');
  ok(/html\[data-ui-theme="chrome"\] \.sug li:not\(\.tag\):not\(\.tr-tag\):not\(\.tr-sug\):not\(\.on\):hover \{[^}]*var\(--ui-text\) 8%/.test(C) && /html\[data-ui-theme="chrome"\] \.sug li\.tr-sug:hover \{[^}]*var\(--ui-accent\) 16%/.test(C), 'Chrome 联想行悬停用中性 8% 状态层，译文项叠主色');
  ok(/html\[data-ui-theme="acorn"\] \.sug li:not\(\.tag\):not\(\.tr-tag\):not\(\.tr-sug\):not\(\.on\):hover \{\n  background: var\(--ui-row-hover-bg\);/.test(C), 'Acorn 联想行悬停用中性悬浮底');
  ok(/html\[data-ui-theme="chrome"\] \.shortcut-menu button:hover \{[^}]*var\(--ui-text\) 8%/.test(C) && /html\[data-ui-theme="acorn"\] \.shortcut-menu button:hover \{[^}]*var\(--ui-row-hover-bg\)/.test(C), 'Chrome / Acorn 菜单项悬停统一用中性状态层');
  ok(/html\[data-ui-theme\]:not\(\[data-ui-theme="fluent"\]\) \.shortcut-menu button\.danger:hover \{[^}]*color-mix\(in srgb, var\(--danger\) 12%/.test(C) && /html\[data-ui-theme\]:not\(\[data-ui-theme="fluent"\]\) \.mic-btn\.recording,[\s\S]{0,220}var\(--danger\) 12%/.test(C), '危险菜单项与录音麦克风在非 Fluent 主题下保持危险色');
  ok(/\.mic-btn\.recording \{\n    color: var\(--danger\);/.test(N) && !/#ea4335/.test(N), '新标签页录制态不再写死红色');
  ok(/html\[data-ui-theme="chrome"\] \.sc-actions button \{[^}]*border-color: var\(--ui-btn-border\)[^}]*color: var\(--ui-accent\)/.test(C) && /html\[data-ui-theme="acorn"\] \.sc-actions button \{[^}]*background: color-mix\(in srgb, var\(--ui-text\) 13%, transparent\)/.test(C) && /html\[data-ui-theme="immersive"\] \.sc-actions button:hover \{ background: rgba\(255, 255, 255, 0\.78\); \}/.test(C), '编辑弹窗按钮在 Chrome / Acorn / Immersive 跟随各自按钮规范');
  ok(/html\[data-ui-theme="acorn"\] \.sc-seg \{ border-radius: var\(--ui-btn-radius\); \}/.test(C) && /html\[data-ui-theme="acorn"\] \.sc-actions button\.primary \{[^}]*background: var\(--ui-accent\);/.test(C), 'Acorn 编辑弹窗分段与主按钮用方形圆角与纯色强调色');
  ok(/html\[data-ui-theme="immersive"\] \.sug li:not\(\.tag\):not\(\.tr-tag\):hover,\nhtml\[data-ui-theme="immersive"\] \.sug li\.on \{/.test(C), '沉浸联想行悬浮不带上不可点的来源行 / Bing 提示行');
  ok(/html\[data-ui-theme="acorn"\] \.voice-status \.wave i \{\n  background: linear-gradient\(180deg, #b58cff, #ff9d6c\);/.test(C), 'Acorn 语音波形跟随紫→橙配色');
  ok(/html\[data-ui-theme="immersive"\] \.sc-actions button\.primary:hover \{[^}]*#2c6ee2/.test(C) && /html\[data-ui-theme="immersive"\] \.sc-actions button\.primary:hover \{[^}]*#2c6ee2/.test(C.slice(C.indexOf('@media (prefers-color-scheme: dark)'))), '沉浸编辑弹窗主按钮悬停态（深浅各一）');

  // 5f) 自定义下拉选择（ui-select）：主题化触发器 + 菜单 + 选项，原生 select 仍是数据源
  var SC = readExt('ui-select.css');
  var SJ = readExt('ui-select.js');
  var OJ = readExt('prism-options.js');
  ok(/<link rel="stylesheet" href="ui-select\.css">\s*<link rel="stylesheet" href="themes\.css">/.test(H), '下拉组件样式在主题样式之前引入');
  ok(/<script src="ui-select\.js"><\/script>\s*<script src="ua-report\.js"><\/script>\s*<script src="browser-info\.js"><\/script>\s*<script src="engines\.js"><\/script>/.test(H), '下拉组件、UA 报告与 Browser Info 脚本在业务脚本之前加载');
  ok(/<select id="provider">/.test(H) && /<select id="model"><\/select>/.test(H) && /<select id="fetchProvider">/.test(H) && /<select id="voiceProvider"><\/select>/.test(H), '原生 select 保留为数据源');
  ok(/--ui-select-menu-bg: var\(--ui-surface\)/.test(T) && /--ui-select-option-h: 34px/.test(T) && /--ui-select-option-on-bg: var\(--ui-surface-muted\)/.test(T) && /--ui-select-check-color: var\(--ui-accent\)/.test(T), 'Fluent 下拉菜单默认令牌');
  ok(/--ui-select-option-h: 36px/.test(chrome) && /--ui-select-option-radius: 999px/.test(chrome) && /--ui-select-option-on-bg: var\(--ui-nav-on-bg\)/.test(chrome), 'Chrome 下拉：M3 胶囊选项 + primary-container 选中底');
  ok(/--ui-select-option-h: 32px/.test(acorn) && /--ui-select-option-radius: 4px/.test(acorn) && /--ui-select-option-on-color: var\(--ui-accent\)/.test(acorn), 'Acorn 下拉：4px 选项 + accent 选中');
  ok(/--ui-select-option-h: 40px/.test(imm) && /--ui-select-option-radius: 999px/.test(imm) && /--ui-select-option-on-bg: var\(--ui-nav-on-bg\)/.test(imm) && /--ui-select-option-on-color: #ffffff/.test(imm), 'Immersive 下拉：胶囊选项 + 渐变选中');
  ok(/--ui-select-menu-bg: rgba\(17, 34, 68, 0\.78\)/.test(C) && /--ui-select-option-hover-bg: rgba\(255, 255, 255, 0\.10\)/.test(C), 'Immersive 深色下拉菜单用深色玻璃');
  ok(!/\.wrap select/.test(C), '主题里不再给原生 select 写样式（字段规则指向触发器）');
  ok(/html\[data-ui-theme="chrome"\] \.wrap \.ui-select-trigger,/.test(C) && /html\[data-ui-theme="acorn"\] \.wrap \.ui-select-trigger,/.test(C) && /html\[data-ui-theme="immersive"\] \.wrap \.ui-select-trigger,/.test(C), '触发器与输入框共用主题字段规则');
  ok(/\.ui-select-trigger \{[^}]*height: var\(--ui-field-h\);[^}]*border-radius: var\(--ui-field-radius\);[^}]*background: var\(--ui-field-bg\)/.test(SC), '触发器复用字段令牌');
  ok(/\.ui-select-trigger:focus-visible,\n\.ui-select\.is-open \.ui-select-trigger \{[^}]*box-shadow: var\(--ui-field-focus-ring\)/.test(SC), '触发器聚焦环走字段令牌');
  ok(/\.ui-select-menu \{[^}]*background: var\(--ui-select-menu-bg\);[^}]*border: var\(--ui-select-menu-border\);[^}]*border-radius: var\(--ui-select-menu-radius\);[^}]*box-shadow: var\(--ui-select-menu-shadow\)/.test(SC), '菜单外观走下拉令牌');
  ok(/\.ui-select-option \{[^}]*min-height: var\(--ui-select-option-h\);[^}]*border-radius: var\(--ui-select-option-radius\)/.test(SC) && /aria-selected="true"\] \{[^}]*background: var\(--ui-select-option-on-bg\)/.test(SC) && /aria-selected="true"\] \.ui-select-check \{ opacity: 1; \}/.test(SC), '选项几何 / 选中态 / 对勾走令牌');
  ok(/prefers-reduced-motion: reduce\) \{[\s\S]{0,120}\.ui-select-menu \{ animation: none; \}/.test(SC), '减少动效时停用菜单动画');
  ok(!/font-size:\s*\d/.test(SC) && !/#[0-9a-fA-F]{3,6}/.test(SC.replace(/\/\*[\s\S]*?\*\//g, '')), '下拉组件样式没有字面字号与颜色');
  ok(/dataset\.uiSelect/.test(SJ) && /classList\.add\('ui-select-native'\)/.test(SJ), '增强原生 select 并保留为数据源');
  ok(/role', 'combobox'/.test(SJ) && /aria-haspopup', 'listbox'/.test(SJ) && /aria-controls/.test(SJ) && /role', 'listbox'/.test(SJ) && /aria-selected/.test(SJ), 'ARIA combobox / listbox 结构');
  ok(/ArrowDown/.test(SJ) && /ArrowUp/.test(SJ) && /Home/.test(SJ) && /End/.test(SJ) && /Escape/.test(SJ) && /aria-activedescendant/.test(SJ), '键盘导航与活动项标注');
  ok(/select\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)/.test(SJ), '选择后写回原生 select 并派发 change');
  ok(/MutationObserver/.test(SJ) && /function sync\(target\)/.test(SJ) && /syncAll: syncAll/.test(SJ), '选项 / 状态变化自动同步，并暴露 sync API');
  ok(/label\.addEventListener\('click'/.test(SJ), '点击 label 打开自定义下拉');
  ok(/function syncSelect\(target\)/.test(OJ) && /syncSelect\(sel\);/.test(OJ) && /syncSelect\(id\);/.test(OJ) && /syncSelect\('voiceProvider'\);/.test(OJ) && /syncSelect\(\);/.test(OJ), '设置页在填充 / 初始化后同步自定义下拉');

  // 6) 主题里不再有打不到元素的旧选择器
  ok(!/nav\.side/.test(C), '不再有 nav.side');
  ok(!/html\[data-ui-theme="immersive"\] \.head \{/.test(C), '不再有 .head 死规则');
  ok(!/html\[data-ui-theme="(?:chrome|acorn|immersive)"\] \.toggle input:checked \+ \.track \{/.test(C), '开关选中态交给令牌');
});

t('第三方声明：覆盖外观风格标识与归属', function () {
  var N = readExt('THIRD-PARTY-NOTICES.md');
  ok(/设置 → 外观/.test(N) && /Microsoft Fluent 2/.test(N) && /Material Design 3/.test(N) && /Firefox Project Nova/.test(N) && /HarmonyOS 7 沉浸光感/.test(N), '声明列出四种外观风格及其设计体系');
  ok(/Microsoft Corporation/.test(N) && /Google LLC/.test(N) && /Mozilla Foundation/.test(N) && /华为技术有限公司/.test(N), '声明列出对应权利人');
  ok(/不代表通过了任何官方认证/.test(N) && /未与上述任何公司建立合作、赞助、授权或背书关系/.test(N), '声明含非认证与非背书关系');
  ok(!/「依据 … 设计语言」/.test(N) && /依据 <设计体系名>/.test(N), '声明用变量说明而非省略号');
});

/* ---------- 触发态回归锁：禁用项 / 无效输入 / 错误换行（2026-12-23 QA） ---------- */
t('触发态：首末快捷方式不能上移/下移时置灰禁用', function () {
  var JS = readExt('newtab.js'), H = readExt('newtab.html');
  ok(/row\[1\] === 'up' && idx === 0/.test(JS) && /row\[1\] === 'down' && idx === list\.length - 1/.test(JS) && /b\.disabled = true/.test(JS), 'openMenu 按位置禁用上移/下移');
  ok(/\.shortcut-menu button:disabled \{ opacity: var\(--ui-disabled-opacity\); cursor: default; pointer-events: none; \}/.test(H), '禁用项置灰且不响应悬停');
});
t('触发态：Edge 加载项输入无效时显示可见错误', function () {
  var H = readExt('prism-options.html'), J = readExt('prism-options.js');
  ok(/id="edgeErr" role="status" hidden/.test(H) && /\.edge-input\.is-invalid,/.test(H) && /\.edge-input\.is-invalid:hover \{ border-color: var\(--ui-danger\)/.test(H), '错误槽 + 输入框红色描边');
  ok(/html\[data-ui-theme\] \.wrap \.edge-input input\[type="text"\],[\s\S]{0,420}\{\s*border: 0;\s*background: transparent;\s*box-shadow: none;\s*\}/.test(H), '带图标输入框内部原生 input 在四套主题下都清零，不叠出第二层底与焦点环');
  ok(/setEdgeInvalid\(true\)/.test(J) && /未识别到有效的加载项 ID/.test(J) && /setEdgeInvalid\(false\)/.test(J), '无效输入写错误文案，重新输入清除');
});
t('触发态：麦克风授权页长错误换行平衡', function () {
  ok(/#msg \{[^}]*text-wrap: balance;/.test(readExt('permission.html')), '#msg 使用 text-wrap: balance 避免末行孤字');
});

setTimeout(settle, 100); // 同步测试跑完后给 Promise 型测试留出微任务时间
