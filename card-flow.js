/* ==========================================================================
   自适应卡片流（card-flow）
   --------------------------------------------------------------------------
   设置页里「内容多的卡片整宽在上、内容少的卡片一行两个」由卡片内容自己决定，
   不再在 HTML 里手写成对容器或指定跨列：
   1. 容器加 .card-flow（CSS 两列网格；每张卡的跨列数与视觉顺序读 --cf-span / --cf-order）；
   2. 先按两列并排时的列宽（容器一半）量一次每张卡的自然高度，明显高于本组最矮卡
      （≥ 1.4 倍）的卡片判为「内容较多」→ 整宽置前；其余单列、按原顺序两两并排；
      单列卡只剩一张（或为奇数时的最后一张）也整宽，不留半行孤卡；
   3. 容器过窄（< MIN_COLS）退回单列，全部整宽（不受左右导航布局影响，宽度全程稳定）；
   4. 页面切换、容器宽度变化、字体加载、卡片内容增删（hidden / class 变化）都会
      自动重排，业务代码不需要再手动调整每张卡的位置。
   ========================================================================== */
(function (root) {
  'use strict';
  if (root.CardFlow) return;

  var RATIO = 1.4;     // 并排列宽下的自然高度 ≥ 组内最矮卡 × 1.4 → 整宽
  var MIN_COLS = 720;  // 容器宽度 < 720px 只排一列
  var containers = [];
  var timers = [];

  function cardsOf(container) {
    return Array.prototype.filter.call(container.children, function (el) {
      return el.classList && el.classList.contains('card') && !el.hidden;
    });
  }

  /* 纯函数：输入各卡在并排列宽下的自然高度，返回每张卡跨列数与视觉顺序（整宽在前、单列在后） */
  function plan(heights) {
    var spans = heights.map(function () { return 1; });
    if (!heights.length) return { spans: spans, order: [] };
    if (heights.length === 1) { spans[0] = 2; return { spans: spans, order: [0] }; }
    var min = Math.min.apply(null, heights);
    if (min > 0) {
      spans = heights.map(function (h) { return h >= min * RATIO ? 2 : 1; });
    }
    var tall = spans.map(function (s) { return s === 2; });
    var singles = [];
    spans.forEach(function (s, i) { if (s === 1) singles.push(i); });
    // 单列卡只剩一张（或为奇数时的最后一张）也整宽：不让最后一行空半格
    if (singles.length === 1) spans[singles[0]] = 2;
    else if (singles.length > 1 && singles.length % 2 === 1) spans[singles[singles.length - 1]] = 2;
    var order = [], n = 0;
    spans.forEach(function (s, i) { if (s === 2 && tall[i]) order[i] = n++; });
    spans.forEach(function (s, i) { if (s === 1) order[i] = n++; });
    spans.forEach(function (s, i) { if (s === 2 && !tall[i]) order[i] = n++; });
    return { spans: spans, order: order };
  }

  function layout(container) {
    if (!container || !container.isConnected || container.offsetParent === null) return;
    var width = container.clientWidth;
    if (!width) return;
    container.__cfWidth = width;
    var cards = cardsOf(container);
    if (!cards.length) return;
    if (width < MIN_COLS || cards.length === 1) {
      container.dataset.cols = '1';
      cards.forEach(function (c) {
        c.style.removeProperty('--cf-span');
        c.style.removeProperty('--cf-order');
      });
      return;
    }
    container.dataset.cols = '2';
    // is-measuring 把所有卡临时恢复为单列跨 1（网格仍是两列），量到的就是每张卡
    // 并排时的自然高度；量测会临时改变页面高度，期间浏览器可能改动滚动位置，
    // 因此记下原位置并在样式恢复后还原，滚动中的页面不会被重排带偏
    var keepY = window.pageYOffset;
    container.classList.add('is-measuring');
    var heights = cards.map(function (c) { return c.offsetHeight; });
    container.classList.remove('is-measuring');
    var res = plan(heights);
    cards.forEach(function (c, i) {
      c.style.setProperty('--cf-span', String(res.spans[i]));
      c.style.setProperty('--cf-order', String(res.order[i]));
    });
    if (window.pageYOffset !== keepY) window.scrollTo(0, keepY);
  }

  function refresh() {
    containers.forEach(function (c) { layout(c); });
  }

  function schedule(container) {
    var i = containers.indexOf(container);
    if (i < 0) return;
    clearTimeout(timers[i]);
    timers[i] = setTimeout(function () { layout(container); }, 60);
  }

  function observe(container) {
    if (containers.indexOf(container) >= 0) return;
    containers.push(container);
    if (typeof ResizeObserver === 'function') {
      // ResizeObserver 回调里同步改布局（--cf-span / --cf-order 与 is-measuring）会再次触发尺寸通知，
      // 浏览器会报告「ResizeObserver loop completed with undelivered notifications.」；推迟到下一帧执行
      var ro = new ResizeObserver(function () {
        if (!container.clientWidth || container.clientWidth === container.__cfWidth) return;
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { layout(container); });
        else setTimeout(function () { layout(container); }, 0);
      });
      ro.observe(container);
    }
    if (typeof MutationObserver === 'function') {
      // 卡片内容增删（自定义配置展开、提示变化等）后重排；
      // 忽略自身写 --cf-* 的 style 变化以及容器自己的 class（is-measuring）变化，避免自触发循环
      var mo = new MutationObserver(function (list) {
        for (var k = 0; k < list.length; k++) {
          var m = list[k];
          if (m.type === 'attributes' && (m.attributeName === 'style' || m.target === container)) continue;
          schedule(container);
          return;
        }
      });
      mo.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    }
    layout(container);
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('.card-flow'), observe);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  root.CardFlow = {
    RATIO: RATIO,
    MIN_COLS: MIN_COLS,
    plan: plan,
    layout: layout,
    refresh: refresh
  };
})(typeof window !== 'undefined' ? window : this);
