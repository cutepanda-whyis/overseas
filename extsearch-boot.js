/**
 * 扩展搜索 — 配置桥
 *
 * 隔离世界的 content script 能读 chrome.storage，但改不了页面原型；
 * MAIN world 的脚本能改原型，但读不到 chrome.storage。
 * 所以这里只做一件事：把开关状态写到 <html> 上，交给 extsearch-main.js 读。
 */
(function () {
  'use strict';

  var KEY = 'extSearchConfig';
  var ATTR = 'data-extsearch-quark';
  var READY = 'data-extsearch-main-ready';

  // 页面世界的脚本用 <script> 注入：content script 隔离世界里改原型影响不到页面，
  // 而 world:"MAIN" 在部分 Chrome 版本上不生效（实测 158 上完全没执行）。
  function injectMain() {
    var root = document.documentElement;
    if (!root || root.getAttribute(READY) === '1' || document.getElementById('extsearch-main-script')) return;
    var s = document.createElement('script');
    s.id = 'extsearch-main-script';
    s.src = chrome.runtime.getURL('extsearch-main.js');
    s.onload = function () {
      root.setAttribute(READY, '1');
      s.remove();
    };
    (document.head || root).appendChild(s);
  }

  function apply(cfg) {
    var root = document.documentElement;
    // 没有配置时不改页面：属性本就不存在，主动移除只会和别处的设置打架
    if (!root || !cfg) return;
    if (cfg.quarkNoLogin) {
      root.setAttribute(ATTR, '1');
      injectMain();
    } else {
      root.removeAttribute(ATTR);
    }
  }

  chrome.storage.local.get([KEY], function (res) {
    void chrome.runtime.lastError;
    apply(res && res[KEY]);
  });

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'local' || !changes[KEY]) return;
    apply(changes[KEY].newValue);
  });
})();
