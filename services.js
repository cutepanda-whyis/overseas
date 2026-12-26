/**
 * AI 服务配置（唯一真源）
 *
 * AI 板块统一管理所有外部 AI 服务，功能只引用，不各自持有服务配置：
 *   aiConfig         —— 通用模型
 *   aiDecisionConfig —— Decision 模型
 *   asrConfig        —— ASR 服务（语音识别）：{ provider }
 *   webFetchConfig   —— Web Fetch 服务（网页正文获取）：{ provider }
 * 密钥统一在 providerKeys[服务商][功能格]；功能自己的配置只放开关与参数：
 *   prismConfig / prismDeepConfig（deepEnabled、deepCount）/ voiceConfig（enabled）
 */
(function (root) {
  'use strict';

  var DEFAULTS = { asr: 'deepseek', webFetch: 'anysearch' };
  var FETCH_IDS = ['deepseek', 'anysearch'];

  function str(v) { return typeof v === 'string' ? v.trim() : ''; }
  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }

  function asrOf(snap) {
    return str(obj(snap && snap.asrConfig).provider) || DEFAULTS.asr;
  }

  function fetchOf(snap) {
    var v = str(obj(snap && snap.webFetchConfig).provider);
    return FETCH_IDS.indexOf(v) >= 0 ? v : DEFAULTS.webFetch;
  }

  root.OverseasServices = {
    DEFAULTS: DEFAULTS,
    asrOf: asrOf,
    fetchOf: fetchOf
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
