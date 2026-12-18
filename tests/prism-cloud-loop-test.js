/* 统一框架真机测试：MiniAgent 校验重试循环 × DeepSeek 云端模型
 * 验证目标：
 *   1) 云端模型首次输出即可通过校验（attempts=1，零额外开销）→ 循环无负面作用
 *   2) 输出质量（points 数量、语言一致性、来源索引合法）
 *   3) 端到端延迟在可接受范围
 * 用法：node tests/cloud-loop-test.js  （Key 从环境变量 DEEPSEEK_KEY 读取） */
'use strict';

global.chrome = {
  runtime: {
    onMessage: { addListener: function () {} },
    lastError: null
  },
  storage: {
    local: {
      get: function (k, cb) { cb({}); },
      set: function (o, cb) { if (cb) cb(); }
    }
  }
};

require('../prism-background.js');
var prism = globalThis.__prism;

var KEY = process.env.DEEPSEEK_KEY || '';
if (!KEY) { console.error('缺少 DEEPSEEK_KEY 环境变量'); process.exit(1); }

var CFG_FLASH = {
  endpoint: 'https://api.deepseek.com/v1/chat/completions',
  key: KEY,
  model: 'deepseek-flash',
  maxPoints: 6
};
var CFG_PRO = Object.assign({}, CFG_FLASH, { model: 'deepseek-v4-pro' });

// 仿真 SERP 来源（中文）
var ZH_SOURCES = [
  { title: '量子计算的基本原理：量子比特与叠加态', url: 'https://zh.wikipedia.org/wiki/量子计算', snippet: '量子计算利用量子力学原理进行运算，核心是量子比特（qubit），与传统比特不同，量子比特可以处于 0 和 1 的叠加态，使得量子计算机能够并行处理海量状态。量子纠缠和干涉是另外两个关键资源。' },
  { title: '一文读懂量子计算：从量子比特到量子霸权', url: 'https://www.zhihu.com/question/quantum-basic', snippet: '量子计算机和经典计算机的根本区别在于信息载体。经典比特只能表示 0 或 1，而 n 个量子比特可以同时表示 2 的 n 次方个状态。量子算法如 Shor 算法可以在多项式时间内完成大数分解，这在经典计算机上是指数级难题。' },
  { title: '量子计算发展现状与产业应用报告', url: 'https://www.iresearch.com.cn/quantum-report', snippet: '2025 年全球量子计算市场规模预计达到 12 亿美元。目前主流技术路线包括超导量子比特、离子阱、光量子与中性原子。谷歌、IBM、本源量子等公司已推出数十至上百量子比特的原型机，纠错量子计算是下一个里程碑。' },
  { title: '量子计算机离实用还有多远？', url: 'https://www.leiphone.com/quantum-practical', snippet: '尽管量子计算进展迅速，但当前硬件仍受限于退相干和门错误率。业界普遍认为容错量子计算机（FTQC）还需要数十年。近期 NISQ（含噪声中等规模量子）设备主要用于量子化学模拟和优化问题研究，尚不能取代经典计算机。' },
  { title: '中国量子计算研究进展：祖冲之号与九章', url: 'https://www.cas.cn/quantum-china', snippet: '中科大团队的祖冲之号超导量子处理器实现 66 个量子比特，九章光量子计算机在高斯玻色取样问题上实现量子计算优越性。中国在量子通信（墨子号卫星）与量子计算两条线上均处于国际第一梯队。' },
  { title: '量子算法入门：Shor 与 Grover', url: 'https://www.math3d.org/quantum-algorithms', snippet: 'Shor 算法用于大整数质因数分解，复杂度 O((log N)^3)，将威胁 RSA 加密体系；Grover 算法为无序数据库搜索提供平方级加速。两个算法都需要量子傅里叶变换或振幅放大作为核心子程序。' },
  { title: '超导量子比特的物理实现', url: 'https://physics.ustc.edu.cn/superconducting-qubit', snippet: '超导量子电路使用约瑟夫森结构造人工原子，通过微波脉冲操控。IBM 的 Eagle 处理器达到 127 量子比特。超导路线的优势是与现有半导体工艺兼容、门操作速度快（纳秒级），但需要接近绝对零度的稀释制冷机。' },
  { title: '量子计算与经典计算的互补关系', url: 'https://www.sciencedirect.com/quantum-classical', snippet: '量子计算机并非万能加速器：对多数日常任务并不比经典计算机快。量子优势集中在特定问题类别——因子分解、无序搜索、量子系统模拟。未来的计算架构很可能是量子协处理器配合经典处理器的混合模式。' }
];

// 仿真 SERP 来源（英文）
var EN_SOURCES = [
  { title: 'How Neural Networks Learn: Backpropagation Explained', url: 'https://en.wikipedia.org/wiki/Backpropagation', snippet: 'Backpropagation is the workhorse of neural network training. It computes gradients of the loss function with respect to each weight via the chain rule, propagating error signals backward from the output layer to earlier layers. Combined with gradient descent, this allows networks to minimize prediction error iteratively.' },
  { title: 'A Visual Introduction to Gradient Descent', url: 'https://www.jalammar.io/gradient-descent-visual', snippet: 'Training a neural network is like rolling a ball downhill on a loss landscape. The learning rate controls step size: too large and training diverges, too small and it crawls. Modern optimizers like Adam adapt the step size per-parameter using running averages of gradients.' },
  { title: 'Deep Learning Book Chapter 8: Optimization', url: 'https://www.deeplearningbook.org/contents/optimization', snippet: 'Goodfellow, Bengio and Courville describe SGD, momentum, RMSProp and Adam. Stochastic mini-batches introduce gradient noise that actually helps generalization. Learning rate schedules and warmup strategies significantly affect convergence in deep networks.' },
  { title: 'Why does deep learning work so well?', url: 'https://www.quantamagazine.org/why-deep-learning-works', snippet: 'The surprising effectiveness of overparameterized networks relates to the loss landscape geometry: most local minima are nearly as good as global ones in high dimensions. Implicit regularization of SGD biases networks toward simpler solutions that generalize.' },
  { title: 'Loss Functions for Machine Learning', url: 'https://machinelearningmastery.com/loss-functions', snippet: 'The choice of loss function defines what "learning" means: cross-entropy for classification, MSE for regression, contrastive losses for representation learning. The gradient of the loss tells each parameter how to adjust to reduce error.' },
  { title: 'Training neural networks: practical recipes', url: 'https://karpathy.github.io/recipe-training', snippet: 'Practical advice: overfit a single batch first to verify the pipeline, then scale up. Check gradient flow, initialize weights properly, monitor loss curves. Most training failures are bugs, not model architecture problems.' },
  { title: 'The Universal Approximation Theorem', url: 'https://www.cs.cmu.edu/universal-approximation', snippet: 'A neural network with even one hidden layer can approximate any continuous function given enough neurons. This theorem explains representational capacity, but says nothing about whether gradient descent will find good weights — that is what training dynamics research addresses.' },
  { title: 'Transformers learn by predicting the next token', url: 'https://www.anthropic.com/transformers-training', snippet: 'Large language models train by minimizing cross-entropy on next-token prediction. Despite this simple objective, models learn grammar, facts, and reasoning patterns. Scaling laws relate loss to compute, data, and parameters via power laws.' }
];

function langOf(s) {
  var cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  return cjk > 2 ? 'zh' : 'en';
}

var results = [];
function run(label, cfg, query, sources, cb) {
  var t0 = Date.now();
  prism.generateOverview(cfg, query, sources, prism.callModel, function (err, answer, meta) {
    var ms = Date.now() - t0;
    var rec = { label: label, query: query, ms: ms };
    if (err) { rec.err = err; results.push(rec); return cb(); }
    rec.attempts = meta.attempts;
    rec.points = answer.points.length;
    rec.used = answer.usedSources.length;
    rec.lang = langOf((answer.intro || '') + answer.points.map(function (p) { return (p.term || '') + (p.text || ''); }).join(''));
    rec.expectLang = langOf(query);
    rec.badIdx = answer.usedSources.some(function (n) { return n < 0 || n >= sources.length; });
    results.push(rec);
    cb();
  });
}

var jobs = [
  ['flash zh#1', CFG_FLASH, '什么是量子计算', ZH_SOURCES],
  ['flash zh#2', CFG_FLASH, '量子计算', ZH_SOURCES],
  ['flash zh#3', CFG_FLASH, '量子计算机和经典计算机有什么区别', ZH_SOURCES],
  ['flash en#1', CFG_FLASH, 'how do neural networks learn', EN_SOURCES],
  ['flash en#2', CFG_FLASH, 'backpropagation in deep learning', EN_SOURCES],
  ['flash en#3', CFG_FLASH, 'neural network training', EN_SOURCES],
  ['pro zh#1', CFG_PRO, '什么是量子计算', ZH_SOURCES],
  ['pro en#1', CFG_PRO, 'how do neural networks learn', EN_SOURCES]
];

(function next(i) {
  if (i >= jobs.length) return report();
  var j = jobs[i];
  run(j[0], j[1], j[2], j[3], function () { next(i + 1); });
})(0);

function report() {
  console.log('\n===== 统一框架真机测试（MiniAgent 循环 × DeepSeek）=====\n');
  var fail = 0;
  results.forEach(function (r) {
    if (r.err) { console.log('[' + r.label + '] ERROR: ' + r.err + ' (' + r.ms + 'ms)'); fail++; return; }
    var langOk = r.lang === r.expectLang;
    var ok = langOk && !r.badIdx && r.points > 0;
    if (!ok) fail++;
    console.log('[' + r.label + '] attempts=' + r.attempts +
      ' points=' + r.points + ' usedSources=' + r.used +
      ' lang=' + r.lang + '/' + r.expectLang + (langOk ? '' : '(漂移!)') +
      (r.badIdx ? ' 越界索引!' : '') +
      ' ' + r.ms + 'ms' + (ok ? ' ✓' : ' ✗'));
  });
  var att1 = results.filter(function (r) { return !r.err && r.attempts === 1; }).length;
  var okAll = results.filter(function (r) { return !r.err && r.attempts >= 1; }).length;
  var zhAvg = 0, enAvg = 0, zhn = 0, enn = 0;
  results.forEach(function (r) {
    if (r.err) return;
    if (/zh#/.test(r.label)) { zhAvg += r.ms; zhn++; }
    if (/en#/.test(r.label)) { enAvg += r.ms; enn++; }
  });
  console.log('\n首次即过（attempts=1）：' + att1 + '/' + okAll + ' —— 循环对云端' + (att1 === okAll ? '零额外开销，无负面作用' : '存在重试触发'));
  if (zhn) console.log('中文查询平均延迟：' + Math.round(zhAvg / zhn) + 'ms');
  if (enn) console.log('英文查询平均延迟：' + Math.round(enAvg / enn) + 'ms');
  process.exit(fail ? 1 : 0);
}
