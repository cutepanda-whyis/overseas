/**
 * 密钥表（唯一真源）
 *
 *   providerKeys = {
 *     deepseek: { model: 'sk-…', fetch: 'sk-…', voice: 'sk-…' },
 *     openai:   { model: 'sk-…', voice: 'sk-…' }
 *   }
 *
 * 一级按服务商分，二级按功能分。一个功能只读自己那一格：
 * 语音不读模型的 Key，抓取不读模型的 Key，任何一格为空就是未配置，不向别处借。
 * 功能配置（aiConfig / prismDeepConfig / voiceConfig）只存「选了哪家、什么参数」，不存密钥。
 *
 * 旧版把密钥散在 aiConfig.key / voiceConfig.key / prismDeepConfig.fetchKey / anysearchKey，
 * migrate() 一次性搬进本表；providerKeys 一旦存在就只认本表，旧字段不再参与解析。
 */
(function (root) {
  'use strict';

  var SLOTS = ['model', 'fetch', 'voice'];
  var ID_RE = /^[a-z0-9][a-z0-9_-]{1,31}$/i;

  function clean(v) { return typeof v === 'string' ? v.trim() : ''; }

  function pick(src, keys) {
    var out = {};
    keys.forEach(function (k) { if (src && src[k] !== undefined) out[k] = src[k]; });
    return out;
  }

  /* 只收 { 服务商: { 功能: 字符串 } } 这一种形状，空值不落盘 */
  function normalize(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (pid) {
      if (!ID_RE.test(pid)) return;
      var src = raw[pid];
      if (!src || typeof src !== 'object' || Array.isArray(src)) return;
      var row = {};
      SLOTS.forEach(function (slot) {
        var v = clean(src[slot]);
        if (v) row[slot] = v;
      });
      if (Object.keys(row).length) out[pid] = row;
    });
    return out;
  }

  function get(table, slot, pid) {
    if (!table || !pid) return '';
    var row = table[pid];
    return (row && clean(row[slot])) || '';
  }

  /* 返回新表，不改入参：调用方按「读最新表 → 改一格 → 整体写回」使用 */
  function withKey(table, slot, pid, key) {
    var next = {};
    Object.keys(table || {}).forEach(function (id) {
      next[id] = Object.assign({}, table[id]);
    });
    if (!pid || !ID_RE.test(String(pid))) return next;
    if (!next[pid]) next[pid] = {};
    var v = clean(key);
    if (v) next[pid][slot] = v;
    else delete next[pid][slot];
    if (!Object.keys(next[pid]).length) delete next[pid];
    return next;
  }

  /**
   * 旧存储 → 密钥表。纯函数，返回 { table, seeded }：
   *   seeded = 之前没有 providerKeys，调用方可以落盘完成迁移。
   * 旧结构里同一家服务商可能有多把 Key（模型一把、语音一把），各进各的格子，互不覆盖。
   */
  function migrate(snapshot) {
    var snap = snapshot || {};
    if (snap.providerKeys !== undefined && snap.providerKeys !== null) {
      return { table: normalize(snap.providerKeys), seeded: false };
    }

    var legacy = Object.assign({}, snap.siConfig || {}, snap.prismConfig || {});
    var ai = Object.assign({}, pick(legacy, ['provider', 'key']), snap.aiConfig || {});
    var voice = snap.voiceConfig || {};
    var deep;
    if (snap.prismDeepConfig !== undefined || snap.siDeepConfig !== undefined) {
      deep = Object.assign({}, snap.siDeepConfig || {}, snap.prismDeepConfig || {});
    } else {
      deep = pick(legacy, ['fetchKey', 'anysearchKey']);
    }

    var table = {};
    var aiProvider = clean(ai.provider);
    var aiKey = clean(ai.key);
    if (aiProvider && aiKey) table[aiProvider] = { model: aiKey };

    // 没配置过语音时，运行时的默认服务商就是 DeepSeek
    var voiceProvider = clean(voice.provider) || 'deepseek';
    var voiceKey = clean(voice.key);
    // 旧版「留空即复用模型 Key」：迁移时复制一份到语音格，之后两格各自独立。
    // 只复制一次，不是运行时回退——改模型 Key 不会影响语音，反之亦然。
    if (!voiceKey && aiKey && voiceProvider === aiProvider) voiceKey = aiKey;
    if (voiceProvider && voiceKey) {
      table[voiceProvider] = Object.assign({}, table[voiceProvider], { voice: voiceKey });
    }

    var fetchKey = clean(deep.fetchKey);
    // 同上：深度概览开启且同属 DeepSeek 时，旧版用的就是模型 Key
    if (!fetchKey && aiKey && aiProvider === 'deepseek' && deep.deepEnabled) fetchKey = aiKey;
    if (fetchKey) table.deepseek = Object.assign({}, table.deepseek, { fetch: fetchKey });

    var anyKey = clean(deep.anysearchKey);
    if (anyKey) table.anysearch = Object.assign({}, table.anysearch, { fetch: anyKey });

    return { table: normalize(table), seeded: true };
  }

  root.OverseasKeys = {
    SLOTS: SLOTS,
    normalize: normalize,
    get: get,
    withKey: withKey,
    migrate: migrate
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
