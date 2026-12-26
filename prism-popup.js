/* Overseas — 工具栏弹窗
 * 顶级项与设置页一致：「AI」（全局模型与服务配置）与「Prism」平级。
 * 这里只做快捷开关，完整表单在设置页。
 * 存储：prismConfig（功能开关）/ prismDeepConfig（深度概览开关与网页数量，保留 deepCount）/ voiceConfig（只写 enabled）
 * AI 服务配置与密钥在 AI 板块与 providerKeys，弹窗只读写自己的开关字段。 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var msg = $('msg');
  var msgTimer = null;

  function flash(text, kind) {
    msg.textContent = text || '';
    msg.className = 'msg' + (kind ? ' ' + kind : '');
    if (msgTimer) clearTimeout(msgTimer);
    if (text) msgTimer = setTimeout(function () { msg.textContent = ''; msg.className = 'msg'; }, 1800);
  }

  function pick(src, keys) {
    var out = {};
    keys.forEach(function (k) { if (src[k] !== undefined) out[k] = src[k]; });
    return out;
  }

  /* 开关与字段分属不同层：enabled → prismConfig，deepEnabled → prismDeepConfig（深度概览只存开关与网页数量） */
  function update(key, value) {
    chrome.storage.local.get(['prismConfig', 'prismDeepConfig'], function (res) {
      var si = Object.assign({ qvEnabled: true, dedupeEnabled: true }, pick(res.prismConfig || {}, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled']));
      var rawDeep = res.prismDeepConfig || {};
      var deep = { deepEnabled: !!rawDeep.deepEnabled, deepCount: parseInt(rawDeep.deepCount, 10) || 3 };
      if (key === 'enabled' || key === 'qvEnabled' || key === 'dedupeEnabled') si[key] = value;
      else deep[key] = value;

      chrome.storage.local.set({ prismConfig: si, prismDeepConfig: deep }, function () {
        if (chrome.runtime.lastError) {
          flash('保存失败：' + chrome.runtime.lastError.message, 'err');
          return;
        }
        flash('已保存', 'ok');
        // 开关状态即时生效：通知搜索页重渲染
        chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
          if (!tabs[0] || tabs[0].id == null) return;
          chrome.tabs.sendMessage(tabs[0].id, {
            type: 'prism:configChanged',
            config: { enabled: !!si.enabled, deepEnabled: !!deep.deepEnabled, qvEnabled: si.qvEnabled !== false, dedupeEnabled: si.dedupeEnabled !== false }
          }, function () {
            void chrome.runtime.lastError; // 无接收页时静默
          });
        });
      });
    });
  }

  // 深度概览从属 AI 概览：AI 概览关闭时暂不可用；极速验证、搜索去重独立
  function syncSubAvailability(on) {
    var el = $('deepEnabled');
    if (!el) return;
    el.disabled = !on;
    el.closest('.row').classList.toggle('is-disabled', !on);
  }

  var EXT_KEY = 'extSearchConfig';

  function renderExt(cfg) {
    var c = cfg || {};
    $('showShortcuts').checked = !!c.showShortcuts;              // 默认关
    $('edgeStoreInject').checked = c.edgeStoreInject !== false;   // 默认开
  }

  chrome.storage.local.get(['prismConfig', 'prismDeepConfig', 'voiceConfig', EXT_KEY], function (res) {
    var si = Object.assign({ qvEnabled: true, dedupeEnabled: true }, pick(res.prismConfig || {}, ['enabled', 'maxPoints', 'qvEnabled', 'dedupeEnabled']));
    var deepRaw = res.prismDeepConfig || {};
    $('overviewEnabled').checked = !!si.enabled;
    $('deepEnabled').checked = !!deepRaw.deepEnabled;
    $('qvEnabled').checked = si.qvEnabled !== false;
    $('dedupeEnabled').checked = si.dedupeEnabled !== false;
    syncSubAvailability(!!si.enabled);
    // 语音默认开启；只有显式存了 false 才算关闭
    $('voiceEnabled').checked = !(res.voiceConfig && res.voiceConfig.enabled === false);
    renderExt(res[EXT_KEY]);
  });

  function updateExt(key, value) {
    chrome.storage.local.get([EXT_KEY], function (res) {
      if (chrome.runtime.lastError) {
        flash('保存失败：' + chrome.runtime.lastError.message, 'err');
        return;
      }
      var cfg = Object.assign({}, res[EXT_KEY] || {});
      cfg[key] = value;
      chrome.storage.local.set({ [EXT_KEY]: cfg }, function () {
        if (chrome.runtime.lastError) flash('保存失败：' + chrome.runtime.lastError.message, 'err');
        else flash('已保存', 'ok');
      });
    });
  }

  $('overviewEnabled').addEventListener('change', function (e) {
    syncSubAvailability(e.target.checked);
    update('enabled', e.target.checked);
  });
  $('deepEnabled').addEventListener('change', function (e) { update('deepEnabled', e.target.checked); });
  $('qvEnabled').addEventListener('change', function (e) { update('qvEnabled', e.target.checked); });
  $('dedupeEnabled').addEventListener('change', function (e) { update('dedupeEnabled', e.target.checked); });
  // 语音开关只写 voiceConfig.enabled
  $('voiceEnabled').addEventListener('change', function (e) {
    chrome.storage.local.set({ voiceConfig: { enabled: e.target.checked } }, function () {
      if (chrome.runtime.lastError) flash('保存失败：' + chrome.runtime.lastError.message, 'err');
      else flash('已保存', 'ok');
    });
  });
  $('showShortcuts').addEventListener('change', function (e) { updateExt('showShortcuts', e.target.checked); });
  $('edgeStoreInject').addEventListener('change', function (e) { updateExt('edgeStoreInject', e.target.checked); });

  $('openOptions').addEventListener('click', function () {
    chrome.runtime.openOptionsPage();
  });

})();
