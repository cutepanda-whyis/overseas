/* Overseas — 工具栏弹窗
 * 顶级项与设置页一致：「AI」（全局模型配置）与「Prism」平级。
 * 这里只做快捷开关，完整表单在设置页。
 * 存储：aiConfig（全局）/ prismConfig（功能开关）/ prismDeepConfig（深度概览）
 * 密钥在 providerKeys，弹窗不读也不写。 */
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

  /* 开关与字段分属不同层：enabled → prismConfig，deepEnabled → prismDeepConfig */
  function update(key, value) {
    chrome.storage.local.get(['prismConfig', 'prismDeepConfig', 'siConfig', 'siDeepConfig'], function (res) {
      var base = Object.assign({}, res.siConfig || {}, res.prismConfig || {});
      var si = Object.assign({}, pick(base, ['enabled', 'maxPoints']));
      var deep = Object.assign({}, pick(base, ['deepEnabled', 'fetchProvider', 'deepCount']),
        res.siDeepConfig || {}, res.prismDeepConfig || {});
      if (key === 'enabled') si.enabled = value;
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
            config: { enabled: !!si.enabled, deepEnabled: !!deep.deepEnabled }
          }, function () {
            void chrome.runtime.lastError; // 无接收页时静默
          });
        });
      });
    });
  }

  // 深度概览从属于 Prism：主功能关掉时它不可用
  function syncDeepAvailability(on) {
    $('deepEnabled').disabled = !on;
    $('deepEnabled').closest('.row').classList.toggle('is-disabled', !on);
  }

  var EXT_KEY = 'extSearchConfig';

  function renderExt(cfg) {
    var c = cfg || {};
    $('hideShortcuts').checked = !!c.hideShortcuts;              // 默认显示
    $('edgeStoreInject').checked = c.edgeStoreInject !== false;   // 默认开
    $('quarkNoLogin').checked = !!c.quarkNoLogin;                // 默认关
    $('douyinNoLogin').checked = !!c.douyinNoLogin;              // 默认关
  }

  chrome.storage.local.get(['prismConfig', 'prismDeepConfig', 'siConfig', 'siDeepConfig', 'voiceConfig', EXT_KEY], function (res) {
    var legacy = Object.assign({}, res.siConfig || {}, res.prismConfig || {});
    var si = Object.assign({}, pick(legacy, ['enabled', 'maxPoints']));
    var deep = Object.assign(
      {},
      pick(legacy, ['deepEnabled', 'fetchProvider', 'deepCount']),
      res.siDeepConfig || {},
      res.prismDeepConfig || {}
    );
    $('enabled').checked = !!si.enabled;
    $('deepEnabled').checked = !!deep.deepEnabled;
    syncDeepAvailability(!!si.enabled);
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

  $('enabled').addEventListener('change', function (e) {
    syncDeepAvailability(e.target.checked);
    update('enabled', e.target.checked);
  });
  $('deepEnabled').addEventListener('change', function (e) { update('deepEnabled', e.target.checked); });
  // 语音开关与 provider 同住 voiceConfig，写入时保留已有字段
  $('voiceEnabled').addEventListener('change', function (e) {
    var on = e.target.checked;
    chrome.storage.local.get(['voiceConfig'], function (res) {
      var vc = Object.assign({}, res.voiceConfig || {});
      vc.enabled = on;
      chrome.storage.local.set({ voiceConfig: vc }, function () {
        if (chrome.runtime.lastError) flash('保存失败：' + chrome.runtime.lastError.message, 'err');
        else flash('已保存', 'ok');
      });
    });
  });
  $('hideShortcuts').addEventListener('change', function (e) { updateExt('hideShortcuts', e.target.checked); });
  $('edgeStoreInject').addEventListener('change', function (e) { updateExt('edgeStoreInject', e.target.checked); });
  $('quarkNoLogin').addEventListener('change', function (e) { updateExt('quarkNoLogin', e.target.checked); });
  $('douyinNoLogin').addEventListener('change', function (e) { updateExt('douyinNoLogin', e.target.checked); });

  $('openOptions').addEventListener('click', function () {
    chrome.runtime.openOptionsPage();
  });

  try { $('ver').textContent = 'v' + chrome.runtime.getManifest().version; } catch (e) {}
})();
