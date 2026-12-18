/* Prism — 纯函数测试（Node 直接运行）
 * 用桩替换 chrome.* 后加载 prism-background.js，经 globalThis.__prism 取内部函数。
 * 统一管线（MiniAgent 校验重试循环 + DeepGlean差异选源）。运行：node tests/prism-test.js */
'use strict';

global.chrome = {
  runtime: { onMessage: { addListener: function () {} } },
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
  ok(/data-page="extsearch"[^>]*>增强功能</.test(H), '侧栏应有「增强功能」');
  ok(/id="edgeId"/.test(H) && /id="edgeOut"/.test(H), '应有 Edge 商店直链的输入与输出');
  ok(/<section class="page" data-page="extsearch"/.test(H), '应有独立分区');
  var nav = H.slice(H.indexOf('id="nav"'), H.indexOf('</nav>'));
  ok(nav.indexOf('增强功能') > nav.indexOf('Prism'), '增强功能排在 Prism 之后');
});

t('扩展搜索：页面脚本靠 script 注入，跑在页面世界', function () {
  var M = JSON.parse(readExt('manifest.json'));
  var quark = M.content_scripts.filter(function (c) {
    return (c.matches || []).some(function (m) { return m.indexOf('quark.cn') >= 0; });
  });
  ok(quark.length === 1, '夸克只应有一个 content script（配置桥）');
  ok(quark[0].js[0] === 'extsearch-boot.js', '由 boot 负责注入');
  ok(quark[0].run_at === 'document_start', '必须在 document_start 注入');
  var war = (M.web_accessible_resources || [])[0];
  ok(!!war && war.resources.indexOf('extsearch-main.js') >= 0, 'main 脚本必须对外可访问，否则 script 注入被拒');

  var B = readExt('extsearch-boot.js');
  ok(/document\.createElement\('script'\)/.test(B), '用 script 标签注入');
  ok(/chrome\.runtime\.getURL\('extsearch-main\.js'\)/.test(B), '地址来自 getURL');
  ok(/if \(!root \|\| !cfg\) return;/.test(B), '没有配置时不改动页面');

  var C = readExt('prism-content.js');
  ok(/window\.__extsearchMain/.test(readExt('extsearch-main.js')), 'main 要有可查的诊断标记');
});

t('扩展搜索：提示弹窗给出三条放行规则，可一键复制', function () {
  var H = readExt('prism-options.html');
  ok(/id="adblockModal"/.test(H), '应有广告拦截弹窗');
  var rules = H.slice(H.indexOf('id="adblockRules"'), H.indexOf('</pre>'));
  ok(rules.indexOf('px.effirst.com') > 0, '含 px.effirst.com 规则');
  ok(rules.indexOf('g.alicdn.com') > 0, '含 g.alicdn.com 规则');
  ok(rules.indexOf('log.m.sm.cn') > 0, '含 log.m.sm.cn 规则');
  ok(/id="copyRules"/.test(H), '应有复制按钮');
  var JS = readExt('prism-options.js');
  ok(/clipboard\.writeText/.test(JS), '复制走 clipboard API');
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
  ok(/in_tfs=PC/.test(E), 'AI抖音过风控参数');
  ok(/suffix: function \(cat, opts\)/.test(E) && /\(opts && opts\.douyinNoLogin\)/.test(E), '分类写 pd，开关控制 in_tfs');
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
  ok(/updateExt\(\{ quarkNoLogin: on \}/.test(JS), '夸克开关只写 quarkNoLogin');
  ok(/updateExt\(\{ hideShortcuts: \$\('hideShortcuts'\)\.checked \}\)/.test(JS), '隐藏快捷方式只写自己的字段');
  ok(/updateExt\(\{ douyinNoLogin: \$\('douyinNoLogin'\)\.checked \}\)/.test(JS), 'AI抖音开关只写自己的字段');
  ok(/Object\.assign\(\{\}, res\[EXT_KEY\] \|\| \{\}, fields\)/.test(JS), '写入前先合并已存配置');
  ok(/if \(!err && on\) showAdblockTip\(\)/.test(JS), '开启夸克免登录时弹提示');
  ok(/function saveEdgeOnly/.test(JS) === false, '无感下载不与免登录共用整包保存');
});

t('新标签页：可隐藏快捷方式', function () {
  var O = readExt('prism-options.js');
  var OH = readExt('prism-options.html');
  var N = readExt('newtab.js');
  var NH = readExt('newtab.html');
  var P = readExt('prism-popup.html');
  var PJ = readExt('prism-popup.js');
  ok(/id="hideShortcuts"/.test(OH) && /aria-label="隐藏快捷方式"/.test(OH), '设置页有独立开关');
  ok(/id="hideShortcuts"/.test(P) && /aria-label="隐藏快捷方式"/.test(P), '工具栏面板也有同一个开关');
  ok(/\$\('hideShortcuts'\)\.checked = !!cfg\.hideShortcuts/.test(O), '设置页读取同一字段');
  ok(/updateExt\(\{ hideShortcuts: \$\('hideShortcuts'\)\.checked \}\)/.test(O), '设置页切换即时写入');
  ok(/\$\('hideShortcuts'\)\.checked = !!c\.hideShortcuts/.test(PJ), '面板读取同一字段');
  ok(/updateExt\('hideShortcuts', e\.target\.checked\)/.test(PJ), '面板切换即时写入');
  ok(/classList\.toggle\('hide-shortcuts', !!c\.hideShortcuts\)/.test(N), '新标签页按配置切换隐藏类');
  ok(/body\.hide-shortcuts \.shortcuts \{ display: none; \}/.test(NH), '隐藏时整块不占位');
  ok(/function startShortcuts\(\)/.test(N) && /if \(!hiddenCfg\) startShortcuts\(\)/.test(N), '隐藏时不启动书签读取');
  ok(/if \(hiddenCfg\) return;/.test(N), '隐藏状态下书签事件也不会创建目录');
});

t('可见名称统一为「深度概览」', function () {
  var H = readExt('prism-options.html');
  var O = readExt('prism-options.js');
  var P = readExt('prism-popup.html');
  var B = readExt('prism-background.js');
  ok(/<h2>深度概览<\/h2>/.test(H), '设置页卡片标题为深度概览');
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

t('新标签页板块：搜索框 / 快捷方式 / 语音输入各自成块，关闭即收起', function () {
  var H = readExt('prism-options.html');
  var O = readExt('prism-options.js');
  var start = H.indexOf('id="pageNewtab"');
  var page = H.slice(start, H.indexOf('</section>', start));
  var cards = page.match(/<h2>[^<]+<\/h2>/g) || [];
  eq(cards.join('|'), '<h2>搜索框</h2>|<h2>快捷方式</h2>|<h2>语音输入</h2>',
    '三个板块的名称与顺序');

  var searchCard = page.slice(0, page.indexOf('id="cardShortcuts"'));
  ok(searchCard.indexOf('id="newtabEngine"') > 0, '搜索引擎在搜索框板块');
  ok(searchCard.indexOf('id="newtabSuggest"') > 0, '联想来源在搜索框板块');
  var scCard = page.slice(page.indexOf('id="cardShortcuts"'), page.indexOf('id="cardVoice"'));
  ok(scCard.indexOf('id="hideShortcuts"') > 0, '隐藏快捷方式独立成块');
  ok(scCard.indexOf('id="newtabEngine"') < 0, '快捷方式板块不含搜索配置');

  // 关闭即收起：快捷方式隐藏时整块不出现，语音同理
  ok(/\$\('cardShortcuts'\)\.hidden = !!cfg\.hideShortcuts/.test(O), '加载时按开关收起快捷方式块');
  ok(/changes\[EXT_KEY\][\s\S]{0,80}cardShortcuts/.test(O), '切换后即时收起快捷方式块');
  ok(/\$\('cardVoice'\)\.hidden = !!\(res\.voiceConfig && res\.voiceConfig\.enabled === false\)/.test(O),
    '语音块同样按开关收起');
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
  ok(/<option value="' \+ CUSTOM_OPT \+ '">自定义<\/option>/.test(J), '模型与语音下拉的「自定义」');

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
  ok(/<option value="' \+ CUSTOM_OPT \+ '">自定义<\/option>/.test(J), '下拉含「自定义」入口');
  ok(/<div class="row" id="voiceCustomRow" hidden>/.test(H), '导入框默认隐藏');
  ok(/\$\('voiceCustomRow'\)\.hidden = !custom/.test(J), '仅选中自定义时显示导入框');

  // 按钮语义：导入 + 删除（只删当前这一条）
  ok(/id="voiceImport"[^>]*>导入<\/button>/.test(H) && /id="voiceDelete"[^>]*>删除<\/button>/.test(H), '按钮为导入/删除');
  ok(/id="voiceTest"[^>]*>测试连接<\/button>/.test(H), '操作行含测试连接');
  ok(H.indexOf('voiceClear') < 0, '不再有「清空导入」');
  ok(/filter\(function \(x\) \{ return x\.id !== id; \}\)/.test(J), '删除只移除当前项');
  ok(/\$\('voiceDelete'\)\.disabled = !isImported\(id\)/.test(J), '非导入项时删除按钮禁用');

  // 文案里不出现实现与部署细节
  var card = H.slice(H.indexOf('<h2>语音输入</h2>'), H.indexOf('</section>', H.indexOf('<h2>语音输入</h2>')));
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
  eq(Vo.providers.deepseek.label, 'DeepSeek', '内置项不被覆盖');
  ok([].every.call([Vo.providers.deepseek.endpoint], function (u) { return u.indexOf('evil.test') < 0; }),
    '内置项端点未被篡改');
  ok(Vo.isStreaming('x1') === true, '导入的 azure-ws 被识别为流式');
  ok(Vo.isStreaming('deepseek') === false, 'multipart 不是流式');
  var sn = Vo.sanitize({ id: 'yy', kind: 'multipart', endpoint: 'https://a.test/', extra: 'x' });
  ok(sn && !sn.extra,
    '白名单外的字段被丢弃');
  Vo.resetCustom();
  eq(Vo.ids().join(','), Vo.builtinIds.join(','), 'resetCustom 后只剩内置项');

  // 6) 未配置时麦克风默认隐藏（HTML 里就是 hidden，脚本再按配置显示）
  ok(/id="mic"[^>]*hidden/.test(H), 'mic 按钮默认 hidden');
  ok(/loadVoiceCfg\(\);/.test(N), '载入配置后才决定是否显示');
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
  ok(/setStatus\('status', '连接正常/.test(J), '测试结果仍在卡片内状态');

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
  ok(/\.modal-text \+ \.modal-text \{ margin-top: var\(--ui-gap-para\); \}/.test(O), '弹窗段落用段间距');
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
  ok(/\.edge-switch \{\s*height: var\(--ui-control-h\)/.test(O), '切换按钮用控件高度令牌');
  ok(/min-height: var\(--ui-control-h\)/.test(N), '快捷方式弹窗按钮用控件高度令牌');
  ok(/height: var\(--ui-control-h\)/.test(PM), '权限页按钮用控件高度令牌');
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
  ok(/padding: var\(--ui-gap-title\) var\(--ui-gap-card\);/.test(P), '面板行内边距对称');
  ok(!/padding: var\(--ui-gap-title\) var\(--ui-gap-card\) var\(--ui-gap-attach\)/.test(P), '面板无不对称行内边距');

  ok(/prefers-color-scheme: dark/.test(PM), '权限页支持深色');
});

t('来源说明图标按原比例显示', function () {
  var H = readExt('newtab.html');
  var css = H.slice(H.indexOf('.sug li.tag img'), H.indexOf('.sug li.tag:last-child'));
  ok(/width: 14px;/.test(css) && /height: 14px;/.test(css), '统一 14×14 容器');
  ok(/object-fit: contain;/.test(css), '容器内按原比例缩放，不拉伸');
});

t('AI抖音：预置引擎 + 开关控制过风控参数', function () {
  var N = readExt('newtab.js');
  var E = readExt('engines.js');
  var OH = readExt('prism-options.html');
  var OJ = readExt('prism-options.js');
  var P = readExt('prism-popup.html');
  var PJ = readExt('prism-popup.js');
  ok(/douyin: \{/.test(E) && /so\.douyin\.com\/s\?keyword=/.test(E), 'AI抖音引擎与搜索地址在配置表内');
  ok(/general: \{ label: '综合'/.test(E) && /ai_search: \{ label: 'AI搜索'/.test(E), '五个分类齐全');
  ok(/live: \{ label: '直播'/.test(E) && /user: \{ label: '用户'/.test(E), '分类文案齐全');
  ok(/var cat = e\.categories\[currentCat\] \? currentCat : catKeys\(e\)\[0\]/.test(N) && /e\.suffix\(cat, extCfg\)/.test(N), '提交时把生效分类传给 suffix');
  ok(/suffix: function \(cat, opts\)/.test(E) && /return '&pd=' \+ pd \+ \(\(opts && opts\.douyinNoLogin\) \? '&in_tfs=PC' : ''\);/.test(E), '分类写 pd，开关控制 in_tfs');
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
  ok(/\$\('douyinNoLogin'\)\.checked = !!cfg\.douyinNoLogin/.test(OJ), '设置页读取开关');
  ok(/updateExt\(\{ douyinNoLogin: \$\('douyinNoLogin'\)\.checked \}\)/.test(OJ), '设置页写入开关');
  ok(/id="douyinNoLogin"/.test(P) && /id="douyinNoLogin"/.test(OH), '面板与设置页都有开关');
  ok(/\$\('douyinNoLogin'\)\.checked = !!c\.douyinNoLogin/.test(PJ), '面板读取同一字段');
  ok(/updateExt\('douyinNoLogin', e\.target\.checked\)/.test(PJ), '面板切换即时写入');
  ok(require('fs').existsSync(require('path').join(__dirname, '..', 'icons', 'douyin.svg')), 'AI抖音图标在包内');
});

t('工具栏面板覆盖所有可直接开关的功能', function () {
  var OH = readExt('prism-options.html');
  var P = readExt('prism-popup.html');
  ['hideShortcuts', 'quarkNoLogin', 'douyinNoLogin', 'edgeStoreInject'].forEach(function (id) {
    ok(new RegExp('id="' + id + '"').test(OH), '设置页有 ' + id);
    ok(new RegExp('id="' + id + '"').test(P), '工具栏面板有 ' + id);
  });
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
  var nav = H.slice(H.indexOf('<nav class="side"'), H.indexOf('</nav>'));
  ok(/data-page="ai"/.test(nav), '侧栏应有顶级项 AI');
  ok(/data-page="prism"/.test(nav), '侧栏应有顶级项 Prism');
  // 两个顶级项之间不允许出现嵌套结构（子菜单）
  ok(!/<ul|<li|class="sub-nav"/.test(nav), '侧栏不应出现子菜单嵌套');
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
  ok(/id="hideShortcuts"/.test(H), '隐藏快捷方式开关在弹窗里');
  ok(/id="edgeStoreInject"/.test(H), '无感下载开关在弹窗里');
  ok(/id="quarkNoLogin"/.test(H), '免登录搜索开关在弹窗里');
  ok(/<div class="row-title">夸克免登录<\/div>/.test(H), '弹窗明确写夸克免登录');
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
  var sandbox = {
    chrome: {
      runtime: { onMessage: { addListener: function () {} } },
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

t('设置页：弹窗与开关具备无障碍名称', function () {
  var H = readExt('prism-options.html');
  ok(/id="adblockModal"[\s\S]{0,200}role="dialog" aria-modal="true" aria-labelledby="adblockTitle"/.test(H), '温馨提示弹窗应有对话框语义');
  ok(/<h2 id="adblockTitle">翻页被拦截？<\/h2>/.test(H), '弹窗标题可被引用');
  ok(/id="quarkNoLogin" aria-label="免登录搜索"/.test(H) && /id="douyinNoLogin" aria-label="AI抖音免登录搜索"/.test(H) && /id="edgeStoreInject" aria-label="无感下载"/.test(H), '开关有无障碍名称');
  var P = readExt('prism-popup.html');
  ok(/id="enabled" aria-label="Prism"/.test(P) && /id="deepEnabled" aria-label="深度概览"/.test(P), '弹窗 Prism 开关有无障碍名称');
  ok(/id="edgeStoreInject" aria-label="无感下载"/.test(P) && /id="quarkNoLogin" aria-label="夸克免登录"/.test(P) && /id="douyinNoLogin" aria-label="AI抖音免登录搜索"/.test(P), '弹窗增强功能开关有无障碍名称');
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

t('夸克免登录：页面脚本重复注入时不重复启动观察器', function () {
  var M = readExt('extsearch-main.js');
  ok(/if \(window\.__extsearchMain\) return;/.test(M), '已有实例时直接退出');
  var B = readExt('extsearch-boot.js');
  ok(/data-extsearch-main-ready/.test(B), '配置桥记录已注入状态');
});

/* ---------- 本地模型免 Key（v5.19.4） ---------- */
t('keyOptionalEndpoint：本机与局域网地址不要求 Key', function () {
  ['http://localhost:1234/v1', 'http://127.0.0.1:11434/v1', 'http://[::1]:1234/v1',
   'http://10.0.0.5:1234/v1', 'http://192.168.1.10:1234/v1', 'http://172.16.0.1:1234/v1',
   'http://172.31.255.254:1234/v1'].forEach(function (u) {
    eq(prism.keyOptionalEndpoint(u), true, u + ' 应视为本地');
  });
});

t('keyOptionalEndpoint：公网与非法地址仍要求 Key', function () {
  ['https://api.deepseek.com/v1/chat/completions', 'https://api.openai.com/v1',
   'http://172.32.0.1:1234/v1', 'http://8.8.8.8/v1', '', 'not-a-url'].forEach(function (u) {
    eq(prism.keyOptionalEndpoint(u), false, u + ' 不应视为本地');
  });
});

t('modelConfigProblem：缺项按顺序给出可执行文案', function () {
  eq(prism.modelConfigProblem({ endpoint: '', model: 'm', key: 'k' }), '未填 API 地址');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.deepseek.com/v1/chat/completions', model: '', key: 'k' }), '未填模型名称');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'm' }), '未填 API Key');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'm', key: 'sk-1' }), '');
  eq(prism.modelConfigProblem({ endpoint: 'http://localhost:1234/v1', model: 'qwen', key: '' }), '',
    '本地地址不填 Key 也应通过');
  eq(prism.modelConfigProblem({ endpoint: 'http://api.example.com/v1', model: 'm', key: 'sk-1' }),
    '请使用 HTTPS 地址', '远程 http 有 Key 应拦截');
  eq(prism.modelConfigProblem({ endpoint: 'http://127.0.0.1:1234/v1', model: 'm', key: 'sk-1' }), '',
    '本机 http 有 Key 仍允许');
  eq(prism.modelConfigProblem({ endpoint: 'https://api.example.com/v1', model: 'm', key: 'sk-1' }), '',
    '远程 https 允许');
  eq(prism.insecureRemoteEndpoint('http://192.168.1.5:1234/v1'), false, '局域网 http 不算不安全');
  eq(prism.insecureRemoteEndpoint('http://api.example.com/v1'), true, '公网 http 标记为不安全');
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
  ok(/function keyOptional\(ai\)/.test(JS), '应有本地服务判定函数');
  ok(/host === 'localhost' \|\| host === '127\.0\.0\.1'/.test(JS), '应识别 localhost 与回环地址');
  var calls = (JS.match(/var problem = aiProblem\(ai\);/g) || []).length;
  eq(calls, 2, '保存与测试连接各校验一次');
  ok(/if \(ai\.endpoint && \(ai\.key \|\| keyOptional\(ai\)\)\)/.test(JS), '自动获取模型列表也应允许无 Key');
  ok(/if \(!ai\.key && !keyOptional\(ai\)\)/.test(JS), '获取模型按钮按同一规则校验');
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

setTimeout(settle, 100); // 同步测试跑完后给 Promise 型测试留出微任务时间
