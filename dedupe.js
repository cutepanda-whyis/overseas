/**
 * Overseas 去重公共模块 —— 搜索去重与 Prism 概览选源共用同一套技术
 *
 * 一套管线：归一化（NFKC / 小写 / 去标点空白）→ 字符 3-gram（32 位 FNV-1a 指纹，排序去重）
 * → 排序数组精确求交 → Jaccard / 包含度 / 绝对重合数判定。
 *
 * 两个调用方：
 *   - prism-content.js：搜索结果去重（planResults：标题 / 简介 / URL 规则 + 并查聚集类）
 *   - prism-background.js：深度概览差异选源（selectDiverse：同站去重 + 近似重复剔除 + 贪心最大差异）
 *
 * 调研依据：Broder 1997 shingling + Jaccard/containment；Charikar 2002 SimHash；
 * Manku (WWW 2007) 64-bit SimHash 两阶段检索；CCNet / datatrove 的 MinHash+LSH 粗筛 → 精确复检。
 * 页内 ≤50 条（通常 10 条）与单次选源 ≤10 条规模都很小：直接精确求交比构造草图更快，
 * 且没有 LSH 的召回损失，因此共用这套精确 shingle 算法。
 */
(function (root) {
  'use strict';

  function normalize(text) {
    var t = String(text || '');
    try { if (t.normalize) t = t.normalize('NFKC'); } catch (e) {}
    return t.toLowerCase().replace(/[^0-9a-z\u4e00-\u9fff\u3400-\u4dbf]+/g, '');
  }

  /* Bing 简介统一带的日期前缀与「阅读更多」尾巴：去掉后同文不同日期也能对上 */
  function cleanSnippet(text) {
    var t = String(text || '');
    t = t.replace(/^\s*\d{4}年\d{1,2}月\d{1,2}日\s*[·•]?\s*/, '');
    t = t.replace(/\s*…?\s*(阅读更多|查看更多|展开全部)\s*$/, '');
    return t;
  }

  function hash(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* 字符 k-gram（默认 3）的 32 位 FNV 指纹，去重后升序排列；长度不足 k 时整串作一个特征 */
  function shingles(text, k) {
    var s = normalize(text);
    k = k > 0 ? k : 3;
    if (!s) return [];
    if (s.length <= k) return [hash(s)];
    var seen = Object.create(null);
    for (var i = 0; i + k <= s.length; i++) {
      var h = 2166136261;
      for (var j = 0; j < k; j++) {
        h ^= s.charCodeAt(i + j);
        h = Math.imul(h, 16777619);
      }
      seen[h >>> 0] = 1;
    }
    var arr = [];
    for (var key in seen) arr.push(+key);
    arr.sort(function (a, b) { return a - b; });
    return arr;
  }

  function overlap(a, b) {
    var i = 0, j = 0, n = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { n++; i++; j++; }
      else if (a[i] < b[j]) i++;
      else j++;
    }
    return n;
  }

  function similarity(a, b) {
    var shared = overlap(a, b);
    var union = a.length + b.length - shared;
    var min = Math.min(a.length, b.length);
    return {
      shared: shared,
      jaccard: union > 0 ? shared / union : 0,
      containment: min > 0 ? shared / min : 0
    };
  }

  function jaccard(a, b) { return similarity(a, b).jaccard; }
  function containment(a, b) { return similarity(a, b).containment; }

  function host(url) {
    try {
      var u = new URL(String(url || ''), (typeof location !== 'undefined' && location.href) || 'https://bing.com');
      return u.hostname.toLowerCase().replace(/^www\./, '');
    } catch (e) { return ''; }
  }

  var TRACK = {
    from: 1, spm: 1, fbclid: 1, gclid: 1, msclkid: 1, mc_cid: 1, mc_eid: 1,
    ref: 1, ref_src: 1, referrer: 1, isappinstalled: 1, vd_source: 1, share_source: 1,
    share: 1, scene: 1, srcid: 1, chksm: 1, source: 1, _hsenc: 1, _hsmi: 1
  };

  /* canonical URL：去 www / 尾斜杠 / fragment / 常见跟踪参数，query 排序；非 http(s) 返回空串 */
  function canonUrl(raw) {
    try {
      var u = new URL(String(raw || ''), (typeof location !== 'undefined' && location.href) || 'https://bing.com');
      if (!/^https?:$/i.test(u.protocol)) return '';
      var h = host(u.href);
      if (!h) return '';
      if (u.port) h += ':' + u.port;
      var path = u.pathname.replace(/\/+$/, '') || '/';
      var pairs = [];
      u.searchParams.forEach(function (v, k) {
        var lk = k.toLowerCase();
        if (/^utm_/.test(lk) || TRACK[lk]) return;
        pairs.push(lk + '=' + v);
      });
      pairs.sort();
      return h + path + (pairs.length ? '?' + pairs.join('&') : '');
    } catch (e) { return ''; }
  }

  /* ---------- 搜索结果去重（prism-content.js 调用） ----------
   * 判重规则（任一命中）：
   *   1) canonical URL 完全一致；
   *   2) 标题规范化后完全一致（长标题 ≥14 字直判；短标题需同站或简介支撑）；
   *   3) 标题高度相似：共享 ≥12 个 3-gram 且 Jaccard ≥0.62（绝对重合数挡短通用词误撞）；
   *   4) 简介近乎一致：共享 ≥24 个 3-gram 且 Jaccard ≥0.66 或包含度 ≥0.85；
   *   5) 标题 + 简介都中度相似：共享 ≥8 / ≥16 且 Jaccard ≥0.5（改标题转载）。
   */
  var RESULT_RULES = {
    titleShared: 12, titleJaccard: 0.62,
    snippetShared: 24, snippetJaccard: 0.66, snippetContain: 0.85
  };

  function resultFeatures(item) {
    var it = item || {};
    var tnorm = normalize(it.title);
    var snorm = normalize(cleanSnippet(it.snippet));
    return {
      tnorm: tnorm,
      th: shingles(tnorm),
      sh: shingles(snorm),
      curl: canonUrl(it.url),
      host: host(it.url)
    };
  }

  function resultPairDup(a, b) {
    if (a.curl && b.curl && a.curl === b.curl) return true;
    var t = similarity(a.th, b.th);
    var s = similarity(a.sh, b.sh);
    if (a.tnorm && a.tnorm === b.tnorm) {
      if (a.tnorm.length >= 14) return true;
      if (a.tnorm.length >= 6 && (a.host === b.host || s.shared >= 10 || s.jaccard >= 0.45)) return true;
    }
    if (t.shared >= RESULT_RULES.titleShared && t.jaccard >= RESULT_RULES.titleJaccard) return true;
    if (s.shared >= RESULT_RULES.snippetShared
        && (s.jaccard >= RESULT_RULES.snippetJaccard || s.containment >= RESULT_RULES.snippetContain)) return true;
    if (t.shared >= 8 && t.jaccard >= 0.5 && s.shared >= 16 && s.jaccard >= 0.5) return true;
    return false;
  }

  /* 并查聚集类（传递闭包）：每组保留最靠前（Bing 排名更高）的那条，其余进 hidden；只返回有隐藏项的组 */
  function planResults(items) {
    var list = Array.isArray(items) ? items : [];
    var n = list.length;
    if (n < 2) return { hidden: [], groups: [], features: [] };
    var feats = [];
    var i;
    for (i = 0; i < n; i++) feats.push(resultFeatures(list[i]));
    var parent = [];
    for (i = 0; i < n; i++) parent.push(i);
    var find = function (x) {
      var r = x;
      while (parent[r] !== r) r = parent[r];
      while (parent[x] !== r) { var nx = parent[x]; parent[x] = r; x = nx; }
      return r;
    };
    var union = function (a, b) {
      var ra = find(a), rb = find(b);
      if (ra === rb) return;
      if (ra < rb) parent[rb] = ra; else parent[ra] = rb;
    };
    for (i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        if (resultPairDup(feats[i], feats[j])) union(i, j);
      }
    }
    var hidden = [];
    var groupMap = {};
    var allGroups = [];
    for (i = 0; i < n; i++) {
      var r = find(i);
      if (r === i) {
        var g = { keep: i, hidden: [] };
        groupMap[i] = g;
        allGroups.push(g);
      } else {
        groupMap[r].hidden.push(i);
        hidden.push(i);
      }
    }
    var groups = allGroups.filter(function (g) { return g.hidden.length > 0; });
    return { hidden: hidden, groups: groups, features: feats };
  }

  /* ---------- 概览选源（prism-background.js 调用，原 selectDiverse） ----------
   * 从 ≤10 条来源里挑出「差异较大」的 n 条，全程纯内存计算，无网络请求：
   *   1) 域名去重——同一站点只留最早出现的一条；
   *   2) 近似重复剔除——标题+摘要的 3-gram 集合与任一已保留条目的 Jaccard > 0.5 视为转载，丢弃；
   *   3) 贪心最大-最小差异——候选多于 n 时每步选与已选集合平均距离最大的那条。
   * 不做凑数回填：重复页不塞回去，不足时返回更少条目。 */
  function selectDiverse(sources, n) {
    var list = Array.isArray(sources) ? sources : [];
    var sims = list.map(function (s) {
      return shingles(String(s && s.title || '') + ' ' + String(s && s.snippet || ''), 3);
    });

    var seenHost = {};
    var kept = [];
    for (var i = 0; i < list.length; i++) {
      var h = host(list[i] && list[i].url) || String(list[i] && list[i].url || '');
      if (seenHost[h]) continue;
      seenHost[h] = 1;
      kept.push(i);
    }

    var pool = [];
    for (var j = 0; j < kept.length; j++) {
      var dup = false;
      for (var m = 0; m < pool.length; m++) {
        if (jaccard(sims[kept[j]], sims[pool[m]]) > 0.5) { dup = true; break; }
      }
      if (!dup) pool.push(kept[j]);
    }

    var picked = [];
    if (pool.length > n) {
      picked.push(pool.shift());
      while (picked.length < n && pool.length) {
        var best = 0, bestDist = -1;
        for (var c = 0; c < pool.length; c++) {
          var sum = 0;
          for (var p = 0; p < picked.length; p++) {
            sum += 1 - jaccard(sims[pool[c]], sims[picked[p]]);
          }
          var dist = sum / picked.length;
          if (dist > bestDist) { bestDist = dist; best = c; }
        }
        picked.push(pool.splice(best, 1)[0]);
      }
    } else {
      picked = pool;
    }
    return picked;
  }

  root.OverseasDedupe = {
    normalize: normalize,
    cleanSnippet: cleanSnippet,
    shingles: shingles,
    overlap: overlap,
    similarity: similarity,
    jaccard: jaccard,
    containment: containment,
    host: host,
    canonUrl: canonUrl,
    RESULT_RULES: RESULT_RULES,
    resultPairDup: resultPairDup,
    planResults: planResults,
    selectDiverse: selectDiverse
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
