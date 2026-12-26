/**
 * 密钥表（唯一真源）
 *
 *   providerKeys = {
 *     deepseek: { model: 'sk-…', fetch: 'sk-…', voice: 'sk-…' },
 *     typesafe: { decision: '…' },
 *     openai:   { model: 'sk-…', voice: 'sk-…' }
 *   }
 *
 * 一级按服务商分，二级按 AI 服务分。一个服务只读自己那一格：
 * 语音不读模型的 Key，抓取不读模型的 Key，Decision 模型只读 decision 格，
 * 任何一格为空就是未配置，不向别处借。
 * AI 服务配置（aiConfig / aiDecisionConfig / asrConfig / webFetchConfig）只存「选了哪家、什么参数」，
 * 功能配置（prismConfig / prismDeepConfig / voiceConfig）只存开关与功能参数，都不存密钥。
 * 所有凭据只住在本表：服务配置与功能配置里都不存 key 字段。
 */
(function (root) {
  'use strict';

  var SLOTS = ['model', 'fetch', 'voice', 'decision'];
  var ID_RE = /^[a-z0-9][a-z0-9_-]{1,31}$/i;

  function clean(v) { return typeof v === 'string' ? v.trim() : ''; }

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

  root.OverseasKeys = {
    SLOTS: SLOTS,
    normalize: normalize,
    get: get,
    withKey: withKey
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
