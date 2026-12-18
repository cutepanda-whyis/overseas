/**
 * 扩展搜索 — 夸克：页面世界脚本（由 extsearch-boot.js 用 <script> 注入）
 *
 * 不修改任何内置原型。早期版本靠拦 Element.prototype.remove / removeChild 阻止结果被收回，
 * 但那会让框架卸载时「以为删了、实际还在」，事件委托随之失效 —— 表现为搜索框、回车、
 * 联想词整片点不动。现在改为放行删除，另用 MutationObserver 观察被移除的结果容器，
 * 确认是受限收回（伴随登录层）再把节点插回去。
 *
 * 开关状态由 boot 写在 <html data-extsearch-quark="1"> 上，这里每次实时读取。
 */
(function () {
  'use strict';

  // 页面刷新前只启动一套观察器；关闭后再开启时 boot 可能再次注入脚本
  if (window.__extsearchMain) return;

  // 诊断标记：确认 MAIN world 脚本确实跑在页面上下文（排查时用 window.__extsearchMain）
  try { window.__extsearchMain = 'v2'; } catch (e) {}

  function on() {
    var root = document.documentElement;
    return !!(root && root.getAttribute('data-extsearch-quark') === '1');
  }

  // 夸克的受限表现是把 .pc-s-grid 从 DOM 移走。但**不能阻止这次删除**：
  // 框架卸载组件走 removeChild，拦下来会让它记录「已卸载」而节点仍在，
  // 事件委托随即指向失效的根 —— 表现是输入框、回车、联想词整片点不动。
  // 改为「让它删，删完判断」：只有确认是受限收回（伴随登录层）才把节点插回去。
  function hasResults(node) {
    return !!(node && node.querySelectorAll && node.querySelectorAll('a[href^="http"]').length >= 3);
  }

  function restrictedNow() {
    if (document.querySelector('[class*="quark-login-modal"]')) return true;
    var box = document.querySelector('[class*="no-data-box"]');
    return !!(box && /请先登录/.test(box.textContent || ''));
  }

  // 删掉的节点还持有内容，直接插回去即可；若被清空则用最近一次快照重建
  var VAULT = null;
  function rememberGrids() {
    if (!on()) return;
    var grids = document.querySelectorAll('.pc-s-grid');
    for (var i = 0; i < grids.length; i++) {
      if (hasResults(grids[i])) { VAULT = grids[i].outerHTML; return; }
    }
  }

  function restore(node) {
    if (!on() || document.contains(node)) return;
    if (!restrictedNow()) return;   // 正常卸载：不插手
    var host = document.querySelector('.results') || document.body;
    if (!host) return;
    var payload = hasResults(node) ? node : null;
    if (!payload && VAULT) {
      var tmp = document.createElement('div');
      tmp.innerHTML = VAULT;
      payload = tmp.firstElementChild;
    }
    if (payload) host.appendChild(payload);
  }

  // 原生删除，不走任何 hook（本脚本已不再改原型）
  function drop(node) {
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  // 登录层与结果收回是同一个流程：拦住删除后它仍会插入，持续清掉。
  // 同时处理受限态特有的底部转圈与「请先登录」占位；正常分页一律不碰。
  function sweep() {
    if (!on()) return;
    try { window.__sweepCount = (window.__sweepCount || 0) + 1; } catch (e) {}

    var nodes = document.querySelectorAll('[class*="quark-login-modal"]');
    for (var i = 0; i < nodes.length; i++) drop(nodes[i]);

    if (document.body && document.body.style.overflow === 'hidden') {
      document.body.style.overflow = '';
    }

    var boxes = document.querySelectorAll('[class*="no-data-box"]');
    var restricted = false;
    for (var k = 0; k < boxes.length; k++) {
      if (/请先登录/.test(boxes[k].textContent || '')) { restricted = true; break; }
    }
    if (!restricted) return;

    var dots = document.querySelectorAll('[class*="loading-dots"]');
    for (var j = 0; j < dots.length; j++) drop(dots[j]);

    if (document.querySelectorAll('a[href^="http"]').length < 8) return;
    for (var m = 0; m < boxes.length; m++) drop(boxes[m]);
  }

  function watchRemoval() {
    new MutationObserver(function (muts) {
      if (!on()) return;
      for (var i = 0; i < muts.length; i++) {
        var removed = muts[i].removedNodes;
        for (var j = 0; j < removed.length; j++) {
          var n = removed[j];
          if (n.nodeType !== 1 || !n.classList || !n.classList.contains('pc-s-grid')) continue;
          if (!hasResults(n)) continue;
          // 等一个节拍再判断：受限时登录层与删除几乎同时发生
          (function (node) { setTimeout(function () { restore(node); }, 400); })(n);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  function start() {
    watchRemoval();
    new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(function () { rememberGrids(); sweep(); }, 900);
    rememberGrids();
    sweep();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
