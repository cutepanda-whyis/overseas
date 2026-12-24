/* ==========================================================================
   Browser Info 检测（browser-info.js）
   --------------------------------------------------------------------------
   · inspect()      —— 汇总内核 / 系统 / 语言 / 硬件加速 / 时区 / 网络、
                       先进支持（Web 底层能力）与隐私状态
   · featuresSync() —— 同步能力探测（分享图复用同一份判断）
   · gpuInfo()      —— WebGL 渲染器与硬件加速判定
   · 每一项都先确认「浏览器确实提供了这个数据」：读不到就跳过该项，
     不显示猜测值，也不拿别的字段顶替。
   ========================================================================== */
(function () {
  'use strict';
  if (window.BrowserInfo) return;

  function match1(text, re) {
    var m = String(text || '').match(re);
    return m ? m[1] : '';
  }

  function withTimeout(promise, ms, fallback) {
    return new Promise(function (resolve) {
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v); } }
      var timer = setTimeout(function () { finish(fallback); }, ms);
      Promise.resolve(promise).then(function (v) {
        clearTimeout(timer); finish(v);
      }, function () {
        clearTimeout(timer); finish(fallback);
      });
    });
  }

  /* ---------------- 硬件加速 / GPU ---------------- */
  function gpuInfo() {
    var out = { webgl: false, webgl2: false, renderer: '', vendor: '', accel: false };
    try {
      var c = document.createElement('canvas');
      var gl2 = c.getContext('webgl2');
      var gl = gl2 || c.getContext('webgl') || c.getContext('experimental-webgl');
      out.webgl2 = !!gl2;
      out.webgl = !!gl;
      if (gl) {
        var ext = gl.getExtension('WEBGL_debug_renderer_info');
        out.renderer = String((ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '');
        out.vendor = String((ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR)) || '');
      }
    } catch (e) {}
    /* SwiftShader / llvmpipe 一类是 CPU 软件光栅，不算硬件加速 */
    var software = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|warp/i.test(out.renderer);
    out.accel = !!(out.webgl && !software);
    return out;
  }

  function gpuShort(renderer) {
    var r = String(renderer || '').trim();
    if (!r) return '';
    if (/swiftshader/i.test(r)) return 'SwiftShader';
    if (/llvmpipe|softpipe/i.test(r)) return 'llvmpipe';
    var s = r;
    if (/^ANGLE\s*\(/i.test(s)) {
      var parts = s.replace(/^ANGLE\s*\(/i, '').replace(/\)\s*$/, '').split(',');
      s = parts.length > 1 ? parts[1] : parts[0];
    }
    s = s.replace(/^\s*ANGLE\s+Metal\s+Renderer:\s*/i, '')
      .replace(/\s*\(0x[0-9a-f]+\)/ig, '')
      .replace(/\s+(Direct3D\d*|D3D\d*|OpenGL|Vulkan|Metal|ANGLE)\b.*$/i, '')
      .replace(/\s+/g, ' ').trim();
    return s.length > 44 ? s.slice(0, 43) + '…' : s;
  }

  /* ---------------- 先进支持：现代 Web 底层能力 ---------------- */
  var FEATURES = [
    { id: 'prompt', kind: 'google', title: 'Prompt API', desc: '本地推理，输入不离开设备。' },
    { id: 'aiTasks', kind: 'google', title: '内置 AI 任务 API', desc: '本地摘要、翻译、改写与校对。' },
    { id: 'webnn', kind: 'w3c', title: 'WebNN', desc: '调用 NPU 与 GPU 本地推理。' },
    { id: 'webmcp', kind: 'google', title: 'WebMCP', desc: '网站向 AI 代理暴露工具。' },
    { id: 'webgpu', kind: 'w3c', title: 'WebGPU', desc: 'GPU 图形与通用计算接口。' },
    { id: 'wasm', kind: 'w3c', title: 'WebAssembly', desc: '二进制执行与 SIMD 并行。' },
    { id: 'webcodecs', kind: 'w3c', title: 'WebCodecs', desc: '底层音视频编解码。' },
    { id: 'webrtc', kind: 'w3c', title: 'WebRTC', desc: '网页内音视频通话与数据通道。' },
    { id: 'screen', kind: 'w3c', title: '屏幕捕捉 API', desc: '共享屏幕、窗口与标签页。' },
    { id: 'webtransport', kind: 'w3c', title: 'WebTransport', desc: 'HTTP/3 低延迟双向传输。' },
    { id: 'wsstream', kind: 'google', title: 'WebSocketStream', desc: '流式 WebSocket 双向通信。' },
    { id: 'speculation', kind: 'google', title: 'Speculation Rules API', desc: '预渲染与预取下一页，加快跳转。' },
    { id: 'fsa', kind: 'google', title: '文件系统访问 API', desc: 'File System Access API，读写本地文件与目录。' },
    { id: 'opfs', kind: 'google', title: 'OPFS', desc: 'Origin Private File System，站点私有本地存储。' },
    { id: 'xr', kind: 'w3c', title: 'WebXR Device API', desc: '网页中的 VR 与 AR 体验。' },
    { id: 'passkeys', kind: 'w3c', title: '通行密钥', desc: 'WebAuthn 平台验证器登录。' },
    { id: 'fedcm', kind: 'w3c', title: 'FedCM', desc: '不依赖第三方 Cookie 的联合登录。' },
    { id: 'digitalCred', kind: 'w3c', title: 'Digital Credentials API', desc: '向钱包请求经过验证的凭据。' },
    { id: 'usb', group: 'connected', kind: 'google', title: 'WebUSB API', desc: '网页直接访问 USB 设备。' },
    { id: 'serial', group: 'connected', kind: 'google', title: 'Web Serial API', desc: '网页直接访问串口设备。' },
    { id: 'hid', group: 'connected', kind: 'google', title: 'WebHID API', desc: '访问游戏手柄、键盘等 HID 设备。' },
    { id: 'bluetooth', group: 'connected', kind: 'google', title: 'Web Bluetooth API', desc: '连接低功耗蓝牙设备。' },
    { id: 'webaudio', group: 'connected', kind: 'w3c', title: 'Web Audio API', desc: '低延迟合成、滤波与空间音效。' },
    { id: 'install', kind: 'google', title: 'Web Install API', desc: '网页应用一键安装到系统。' }
  ];

  var FEATURE_FOLDERS = [
    { id: 'connected', kind: 'google', title: 'Connected Devices', desc: '连接或输出至设备。' }
  ];

  function featuresSync() {
    var hasPrompt = false, hasTasks = false;
    try {
      hasPrompt = typeof LanguageModel !== 'undefined' ||
        !!(window.ai && (window.ai.languageModel || window.ai.assistant));
      hasTasks = typeof Translator !== 'undefined' || typeof LanguageDetector !== 'undefined' ||
        typeof Summarizer !== 'undefined' || typeof Writer !== 'undefined' ||
        typeof Rewriter !== 'undefined' || typeof Proofreader !== 'undefined';
    } catch (e) {}
    var nav = typeof navigator !== 'undefined' ? navigator : null;
    var doc = typeof document !== 'undefined' ? document : null;
    return {
      prompt: hasPrompt,
      aiTasks: hasTasks,
      webnn: !!(nav && nav.ml),
      webmcp: !!(doc && doc.modelContext) || !!(nav && nav.modelContext),
      webgpu: !!(nav && nav.gpu),
      wasm: typeof WebAssembly !== 'undefined' && typeof WebAssembly.instantiate === 'function',
      webcodecs: typeof VideoEncoder === 'function' && typeof VideoDecoder === 'function',
      webrtc: typeof RTCPeerConnection === 'function',
      screen: !!(nav && nav.mediaDevices && typeof nav.mediaDevices.getDisplayMedia === 'function'),
      webtransport: typeof WebTransport === 'function',
      wsstream: typeof WebSocketStream === 'function',
      speculation: typeof HTMLScriptElement !== 'undefined' && typeof HTMLScriptElement.supports === 'function' &&
        HTMLScriptElement.supports('speculationrules'),
      fsa: typeof window.showOpenFilePicker === 'function',
      opfs: !!(nav && nav.storage && typeof nav.storage.getDirectory === 'function'),
      xr: !!(nav && nav.xr),
      passkeys: typeof PublicKeyCredential !== 'undefined' && !!nav && !!nav.credentials,
      fedcm: typeof IdentityCredential !== 'undefined',
      digitalCred: typeof DigitalCredential !== 'undefined',
      usb: !!(nav && nav.usb),
      serial: !!(nav && nav.serial),
      hid: !!(nav && nav.hid),
      bluetooth: !!(nav && nav.bluetooth),
      webaudio: typeof AudioContext === 'function' || typeof webkitAudioContext === 'function',
      install: !!(nav && typeof nav.install === 'function')
    };
  }

  /* ---------------- 隐私状态：按用途分三组，逐项可读的浏览器选项 ---------------- */
  var PRIVACY_GROUPS = [
    { id: 'report', title: '遥测与网络服务' },
    { id: 'track', title: '连接与追踪' },
    { id: 'ads', title: '隐私沙盒广告' },
    { id: 'local', title: '浏览器数据与防护' }
  ];

  var PRIVACY = [
    { id: 'sber', group: 'report', type: 'bool', path: 'services.safeBrowsingExtendedReportingEnabled', title: '安全浏览扩展报告', desc: '拦截页面时把部分系统信息和页面内容发给浏览器提供商。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'suggest', group: 'report', type: 'bool', path: 'services.searchSuggestEnabled', title: '改进搜索建议', desc: '把地址栏输入的内容发给默认搜索引擎。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'spelling', group: 'report', type: 'bool', path: 'services.spellingServiceEnabled', title: '增强拼写检查', desc: '输入内容发送到在线拼写服务。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'translate', group: 'report', type: 'bool', path: 'services.translationServiceEnabled', title: '使用翻译服务', desc: '翻译非您所用语言的网页。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'netpred', group: 'report', type: 'bool', path: 'network.networkPredictionEnabled', title: '预加载网页', desc: '提前解析 DNS、预连接并预加载网页。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'alternerr', group: 'report', type: 'bool', path: 'services.alternateErrorPagesEnabled', title: '使用网络服务协助解决导航错误', desc: '加载失败时把网址发给浏览器提供商。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'webrtc', group: 'track', type: 'webrtc', path: 'network.webRTCIPHandlingPolicy', title: 'WebRTC IP 处理策略', desc: '控制 WebRTC 可向网站暴露多少本地地址。' },
    { id: 'dnt', group: 'track', type: 'dnt', path: 'websites.doNotTrackEnabled', title: '随浏览流量发送“请勿追踪”请求', desc: '随浏览流量发送 DNT: 1 请求。' },
    { id: 'gpc', group: 'track', type: 'gpc', title: '全球隐私控制（GPC）', desc: '附带 GPC 信号，请求网站不要出售或共享数据。' },
    { id: 'cookies', group: 'track', type: 'bool', path: 'websites.thirdPartyCookiesAllowed', title: '第三方 Cookie', desc: '允许网站保存并读取第三方 Cookie。', on: '允许', off: '已阻止', onTone: 'warn', offTone: 'ok' },
    { id: 'referrer', group: 'track', type: 'bool', path: 'websites.referrersEnabled', title: '随请求发送“referer”标头', desc: '允许网站看到您从哪个页面跳转而来。', on: '已发送', off: '不发送', onTone: 'warn', offTone: 'ok' },
    { id: 'hyperping', group: 'track', type: 'bool', path: 'websites.hyperlinkAuditingEnabled', title: '使用超链接审核', desc: '网站可要求点击链接时发送审核 ping。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'protected', group: 'track', type: 'bool', path: 'websites.protectedContentEnabled', title: '受保护内容的标识符', desc: '允许网站用设备标识符播放受保护内容。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'topics', group: 'ads', type: 'bool', path: 'websites.topicsEnabled', title: '广告主题', desc: '按近期浏览记录确定感兴趣的主题。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'fledge', group: 'ads', type: 'bool', path: 'websites.fledgeEnabled', title: '网站建议的广告', desc: '网站可保存兴趣组并参与浏览器内竞价。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'attrib', group: 'ads', type: 'bool', path: 'websites.adMeasurementEnabled', title: '广告效果衡量', desc: '衡量点击之后的广告转化效果。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'safe', group: 'local', type: 'bool', path: 'services.safeBrowsingEnabled', title: '安全浏览', desc: '拦截危险网站、下载内容与扩展程序。', on: '已开启', off: '已关闭', onTone: 'ok', offTone: 'warn' },
    { id: 'addrfill', group: 'local', type: 'bool', path: 'services.autofillAddressEnabled', title: '保存并填写地址', desc: '在表单里填入已保存的地址。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'cardfill', group: 'local', type: 'bool', path: 'services.autofillCreditCardEnabled', title: '保存并填写付款方式', desc: '在付款表单里填入已保存的付款方式。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' },
    { id: 'pwd', group: 'local', type: 'bool', path: 'services.passwordSavingEnabled', title: '提示保存密码', desc: '保存密码时询问是否保存到浏览器。', on: '已开启', off: '已关闭', onTone: 'warn', offTone: 'ok' }
  ];

  function webrtcPolicy(value) {
    switch (value) {
      case 'disable_non_proxied_udp': return { text: '已禁用', tone: 'ok' };
      case 'default_public_interface_only': return { text: '仅公网 IP', tone: 'neutral' };
      case 'default_public_and_private_interfaces': return { text: '内网 + 公网 IP', tone: 'warn' };
      case 'default': return { text: '默认策略', tone: 'warn' };
      default: return null;
    }
  }

  /* 解析 ICE 候选地址：返回 { addr }（IP 字面量，可能暴露）或 { mdns: true }（.local 混淆） */
  function candidateAddr(cand) {
    var parts = String(cand || '').split(' ');
    var addr = parts[4] || '';
    if (!addr) return null;
    if (/\.local$/i.test(addr)) return { mdns: true };
    if (/^[0-9a-fA-F:.]+$/.test(addr) && addr !== '0.0.0.0' && addr !== '::') return { addr: addr };
    return null;
  }

  /* 实测：不开 STUN，仅本机候选，看是否直接给出 IP 字面量（会暴露内网 IP） */
  function webrtcLeak() {
    return new Promise(function (resolve) {
      try {
        if (typeof RTCPeerConnection !== 'function') return resolve(null);
        var pc = new RTCPeerConnection({ iceServers: [] });
        var done = false, ips = [], sawMdns = false, sawAny = false;
        function finish() {
          if (done) return;
          done = true;
          try { pc.close(); } catch (e) {}
          if (ips.length) return resolve({ value: '可见 ' + ips[0] + (ips.length > 1 ? ' 等' : ''), tone: 'warn' });
          if (sawMdns) return resolve({ value: '已隐藏（mDNS）', tone: 'ok' });
          resolve({ value: sawAny ? '未发现 IP' : '未获取到地址', tone: 'neutral' });
        }
        try {
          pc.createDataChannel('probe');
          pc.onicecandidate = function (e) {
            if (!e || !e.candidate) return;
            var info = candidateAddr(e.candidate.candidate);
            if (!info) return;
            sawAny = true;
            if (info.mdns) sawMdns = true;
            else if (ips.indexOf(info.addr) < 0) ips.push(info.addr);
          };
          var offer = pc.createOffer();
          if (offer && typeof offer.then === 'function') {
            offer.then(function (o) { return pc.setLocalDescription(o); }).then(function () {
              setTimeout(finish, 900);
            }, function () { finish(); });
          } else {
            finish();
          }
          setTimeout(finish, 1500);
        } catch (e) { finish(); }
      } catch (e) { resolve(null); }
    });
  }

  /* 合并 WebRTC 策略与实际结果：策略是功能状态，作主值、颜色跟策略；
     实际结果（可见 / 已隐藏）是详细信息，写进说明。没有策略读值时退回实际结果，
     两者都没有则不显示。 */
  function webrtcDisplay(pol, leak) {
    var hasLeak = !!(leak && leak.value);
    if (pol) {
      return {
        value: pol.text,
        tone: pol.tone,
        desc: hasLeak ? leak.value + '。' : '控制 WebRTC 可向网站暴露多少本地地址。'
      };
    }
    if (leak) return { value: leak.value, tone: leak.tone, desc: '未读取到 WebRTC 策略。' };
    return null;
  }

  function privacyApi() {
    try {
      if (typeof chrome !== 'undefined' && chrome.privacy) return chrome.privacy;
      if (typeof browser !== 'undefined' && browser && browser.privacy) return browser.privacy;
    } catch (e) {}
    return null;
  }

  function readSetting(setting) {
    return new Promise(function (resolve) {
      if (!setting || typeof setting.get !== 'function') return resolve(null);
      var done = false;
      function finish(v) { if (!done) { done = true; resolve(v); } }
      try {
        setting.get({}, function (details) {
          var err = null;
          try { err = chrome.runtime && chrome.runtime.lastError; } catch (e) {}
          if (err || !details || details.value === undefined || details.value === null) return finish(null);
          finish({ value: details.value });
        });
      } catch (e) { finish(null); }
      setTimeout(function () { finish(null); }, 600);
    });
  }

  function privacyChecks() {
    var api = privacyApi();
    function lookup(path) {
      if (!api || !path) return Promise.resolve(null);
      var parts = path.split('.');
      var node = api;
      for (var i = 0; i < parts.length && node; i++) node = node[parts[i]];
      return readSetting(node);
    }
    var leakPromise = webrtcLeak();
    var reads = PRIVACY.map(function (def) {
      if (def.type === 'webrtc') return Promise.all([lookup(def.path), leakPromise]);
      if (def.path) return lookup(def.path);
      return Promise.resolve(null);
    });
    return Promise.all(reads).then(function (settled) {
      var out = [];
      for (var i = 0; i < PRIVACY.length; i++) {
        var def = PRIVACY[i], got = settled[i], item = null;
        if (def.type === 'bool') {
          if (!got) continue;
          var on = !!got.value;
          item = {
            id: def.id, group: def.group, title: def.title, desc: def.desc,
            state: on ? 'on' : 'off',
            value: on ? def.on : def.off,
            tone: on ? def.onTone : def.offTone
          };
        } else if (def.type === 'webrtc') {
          var polGot = got ? got[0] : null;
          var leakGot = got ? got[1] : null;
          var pol = polGot ? webrtcPolicy(polGot.value) : null;
          var merged = webrtcDisplay(pol, leakGot);
          if (!merged) continue;
          item = { id: def.id, group: def.group, title: def.title, desc: merged.desc, state: 'other', value: merged.value, tone: merged.tone };
        } else if (def.type === 'dnt') {
          if (got) {
            var dntOn = !!got.value;
            item = { id: def.id, group: def.group, title: def.title, desc: def.desc, state: dntOn ? 'on' : 'off', value: dntOn ? '已开启' : '未开启', tone: dntOn ? 'ok' : 'neutral' };
          } else if (typeof navigator !== 'undefined' && typeof navigator.doNotTrack !== 'undefined') {
            var raw = navigator.doNotTrack;
            var flag = raw === '1' || raw === 'yes';
            item = {
              id: def.id, group: def.group, title: def.title, desc: def.desc,
              state: flag ? 'on' : 'off',
              value: flag ? '已开启' : (raw === '0' || raw === 'no' ? '未开启' : '未设置'),
              tone: flag ? 'ok' : 'neutral'
            };
          }
        } else if (def.type === 'gpc') {
          /* 不支持 GPC 的浏览器没有这个属性（undefined），不显示该项；只有明确的 true / false 才算读到 */
          var gpc = typeof navigator !== 'undefined' ? navigator.globalPrivacyControl : undefined;
          if (typeof gpc === 'boolean') {
            item = { id: def.id, group: def.group, title: def.title, desc: def.desc, state: gpc ? 'on' : 'off', value: gpc ? '已开启' : '未开启', tone: gpc ? 'ok' : 'neutral' };
          }
        }
        if (item) out.push(item);
      }
      return out;
    });
  }

  /* ---------------- 内核 / 系统展示 ---------------- */
  function browserLogo(name) {
    switch (name) {
      case 'Microsoft Edge': return 'edge';
      case 'Firefox': return 'firefox';
      case 'Safari': return 'safari';
      case 'Opera': return 'opera';
      case '华为浏览器': return 'huawei';
      case 'Chromium': return 'chromium';
      case 'Chrome': return 'chrome';
      case 'Ladybird': return 'ladybird';
      default: return 'globe';
    }
  }

  function pickFullVersion(browser, hints) {
    if (!hints) return '';
    var list = hints.fullVersionList;
    if (Array.isArray(list) && list.length) {
      var want = browser === 'Microsoft Edge' ? /edge/i
        : browser === 'Chrome' ? /chrome/i
        : browser === 'Opera' ? /opera/i
        : browser === '华为浏览器' ? /huawei/i : null;
      if (want) {
        for (var i = 0; i < list.length; i++) {
          if (want.test(list[i].brand || '')) return list[i].version || '';
        }
      }
    }
    return hints.uaFullVersion || '';
  }

  function engineDisplay(p, hints, ua) {
    ua = String(ua || '');
    var engine = p.engine || '未知内核';
    var chromeMajor = match1(ua, /(?:Chrome|Chromium)\/(\d+)/);
    var bMajor = p.browserMajor || String(p.browserVersion || '').split('.')[0];
    var major = '';
    if (p.engine === 'Blink') major = chromeMajor || bMajor || '';
    else if (p.engine === 'Gecko') major = bMajor || '';
    else if (p.engine === 'LibWeb') major = '';   // LibWeb 没有独立版本号，不拿 Ladybird 的年份充当内核版本
    else major = bMajor || (p.engineVersion ? String(p.engineVersion).split('.')[0] : '');
    var main = engine + (major ? ' ' + major : '');
    var full = pickFullVersion(p.browser, hints) || p.browserVersion || '';
    var sub = p.browser && p.browser !== '未知浏览器'
      ? p.browser + (full ? ' ' + full : '')
      : '浏览器未能识别';
    return { logo: browserLogo(p.browser), main: main, sub: sub };
  }

  function osDisplay(p, hints) {
    var os = p.os || '未知系统';
    var ver = p.osVersion || '';
    var hp = hints && hints.platformVersion ? String(hints.platformVersion) : '';
    var logo = 'globe';
    if (os === 'Windows') {
      logo = 'windows';
      if (/^\d/.test(hp)) ver = parseInt(hp, 10) >= 13 ? '11' : '10';
    } else if (os === 'macOS') {
      logo = 'apple';
      if (/^\d+(\.\d+)?/.test(hp)) ver = hp.split('.').slice(0, 2).join('.');
    } else if (os === 'iOS' || os === 'iPadOS') {
      logo = 'apple';
    } else if (os === 'Linux') {
      logo = 'linux';
      if (/^\d+\.\d+/.test(hp)) ver = hp.split('.').slice(0, 2).join('.');
    } else if (os === 'Android') {
      logo = 'android';
      if (/^\d+/.test(hp)) ver = hp.split('.')[0];
    } else if (os === 'ChromeOS') {
      logo = 'chromeos';
      ver = '';
    } else if (os === 'HarmonyOS') {
      logo = 'harmony';
    }
    var name = os + (ver ? ' ' + ver : '');
    var sub = [];
    if (p.device) sub.push(p.device);
    if (p.arch) sub.push(p.arch);
    return { logo: logo, main: name, sub: sub.join(' · ') || '未知设备' };
  }

  function clientHints() {
    if (typeof navigator === 'undefined' || !navigator.userAgentData) return Promise.resolve(null);
    if (typeof navigator.userAgentData.getHighEntropyValues !== 'function') return Promise.resolve(null);
    try {
      return withTimeout(navigator.userAgentData.getHighEntropyValues(
        ['architecture', 'bitness', 'platform', 'platformVersion', 'uaFullVersion', 'fullVersionList', 'model']
      ), 800, null);
    } catch (e) { return Promise.resolve(null); }
  }

  /* ---------------- 其余行 ---------------- */
  function langDisplay(langs) {
    var list = (langs || []).filter(Boolean);
    if (!list.length) return { text: '', title: '' };
    var code = list[0];
    var name = '';
    try {
      if (typeof Intl !== 'undefined' && Intl.DisplayNames) {
        name = new Intl.DisplayNames([code], { type: 'language' }).of(code) || '';
      }
    } catch (e) {}
    return {
      text: name && name !== code ? name + ' · ' + code : code,
      title: list.join(', ')
    };
  }

  function timeZoneDisplay() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (!tz) return { text: '', title: '' };
    var off = -new Date().getTimezoneOffset();
    var abs = Math.abs(off);
    var mm = abs % 60;
    var utc = 'UTC' + (off >= 0 ? '+' : '-') + Math.floor(abs / 60) + (mm ? ':' + (mm < 10 ? '0' + mm : mm) : '');
    return { text: tz + ' · ' + utc, title: tz + '（' + utc + '）' };
  }

  function netDisplay() {
    var c = typeof navigator !== 'undefined' && (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
    if (!c) return { text: '', title: '' };
    var parts = [];
    var et = String(c.effectiveType || '').toUpperCase();
    if (et) parts.push(et);
    if (typeof c.downlink === 'number' && c.downlink > 0) parts.push(c.downlink + ' Mbps');
    if (c.saveData) parts.push('省流量已开启');
    if (!parts.length) return { text: '', title: '' };
    return { text: parts.join(' · '), title: '浏览器估算：' + parts.join(' · ') };
  }

  /* ---------------- 代理状态：chrome.proxy.settings（需要 proxy 权限） ---------------- */
  function proxyDisplay(value) {
    if (!value || typeof value !== 'object') return null;
    var mode = value.mode;
    if (mode === 'direct') return { text: '直连', title: '所有连接直接发出，不使用代理。' };
    if (mode === 'system') return { text: '跟随系统', title: '代理配置来自操作系统。' };
    if (mode === 'auto_detect') return { text: '自动检测（WPAD）', title: '通过 http://wpad/wpad.dat 自动检测代理。' };
    if (mode === 'pac_script') {
      var ps = value.pacScript || {};
      return { text: 'PAC 脚本', title: ps.url || (ps.data ? '内联 PAC 脚本' : '') };
    }
    if (mode === 'fixed_servers') {
      var rules = value.rules || {};
      var srv = rules.singleProxy || rules.proxyForHttps || rules.proxyForHttp || rules.fallbackProxy || null;
      if (!srv || !srv.host) return { text: '固定代理', title: '' };
      var scheme = srv.scheme || 'http';
      var port = srv.port ? ':' + srv.port : '';
      return { text: '固定代理 · ' + srv.host + port, title: scheme + '://' + srv.host + port };
    }
    return null;
  }

  function proxyInfo() {
    return new Promise(function (resolve) {
      try {
        var api = (typeof chrome !== 'undefined' && chrome.proxy && chrome.proxy.settings) ||
          (typeof browser !== 'undefined' && browser && browser.proxy && browser.proxy.settings);
        if (!api || typeof api.get !== 'function') return resolve(null);
        var done = false;
        function finish(v) { if (!done) { done = true; resolve(v); } }
        api.get({ incognito: false }, function (details) {
          var err = null;
          try { err = chrome.runtime && chrome.runtime.lastError; } catch (e) {}
          if (err || !details || !details.value) return finish(null);
          finish(proxyDisplay(details.value));
        });
        setTimeout(function () { finish(null); }, 800);
      } catch (e) { resolve(null); }
    });
  }

  /* ---------------- 浏览器账号：chrome.identity.getProfileUserInfo（需要 identity.email 权限） ---------------- */
  function accountDisplay(anyInfo, syncInfo) {
    /* 只用返回值是否为空判断登录与同步状态，不读取、不显示、不保存邮箱或账号 ID */
    var signedIn = !!(anyInfo && (anyInfo.email || anyInfo.id));
    if (!signedIn) return { text: '未登录', title: '当前配置文件未登录浏览器账号。' };
    var synced = !!(syncInfo && (syncInfo.email || syncInfo.id));
    return { text: synced ? '已登录 · 同步已开启' : '已登录 · 未开启同步', title: '仅判断登录与同步状态，不读取邮箱内容。' };
  }

  function readProfile(status) {
    return new Promise(function (resolve) {
      try {
        var api = (typeof chrome !== 'undefined' && chrome.identity) ||
          (typeof browser !== 'undefined' && browser && browser.identity);
        if (!api || typeof api.getProfileUserInfo !== 'function') return resolve(null);
        var done = false;
        function finish(v) { if (!done) { done = true; resolve(v); } }
        var ret = api.getProfileUserInfo({ accountStatus: status });
        if (ret && typeof ret.then === 'function') {
          ret.then(function (info) { finish(info || {}); }, function () { finish(null); });
        } else if (ret && typeof ret === 'object') {
          finish(ret);
        } else {
          finish(null);
        }
        setTimeout(function () { finish(null); }, 800);
      } catch (e) { resolve(null); }
    });
  }

  function accountInfo() {
    return readProfile('ANY').then(function (anyInfo) {
      if (anyInfo === null) return null;
      if (!(anyInfo.email || anyInfo.id)) return accountDisplay(null, null);
      return readProfile('SYNC').then(function (syncInfo) {
        return accountDisplay(anyInfo, syncInfo);
      });
    });
  }

  /* ---------------- 汇总 ---------------- */
  function inspect() {
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    var parser = window.UAReport && window.UAReport.parseUA;
    var p = parser ? parser(ua) : {
      browser: '未知浏览器', browserVersion: '', browserMajor: '', engine: '', engineVersion: '',
      os: '未知系统', osVersion: '', device: '', arch: ''
    };
    var gpu = gpuInfo();
    return Promise.all([clientHints(), privacyChecks(), proxyInfo(), accountInfo()]).then(function (parts) {
      var hints = parts[0];
      var privacy = parts[1];
      var proxy = parts[2];
      var account = parts[3];
      var eng = engineDisplay(p, hints, ua);
      var osd = osDisplay(p, hints);
      var flags = featuresSync();
      var features = FEATURES.map(function (f) {
        return { id: f.id, group: f.group || '', kind: f.kind, title: f.title, desc: f.desc, on: !!flags[f.id] };
      });
      var accel;
      var short = gpuShort(gpu.renderer);
      if (gpu.accel) {
        accel = { on: true, text: '已启用' + (short ? ' · ' + short : ''), title: gpu.renderer || '' };
      } else {
        accel = {
          on: false,
          text: '未启用 · ' + (gpu.webgl ? '软件渲染' + (short ? '（' + short + '）' : '') : 'WebGL 不可用'),
          title: gpu.renderer || ''
        };
      }

      var langs = [];
      if (typeof navigator !== 'undefined') {
        if (navigator.languages && navigator.languages.length) langs = Array.prototype.slice.call(navigator.languages);
        else if (navigator.language) langs = [navigator.language];
      }
      var featureCount = 0;
      for (var i = 0; i < features.length; i++) if (features[i].on) featureCount++;
      var warn = 0, ok = 0;
      for (var j = 0; j < privacy.length; j++) {
        if (privacy[j].tone === 'warn') warn++;
        else if (privacy[j].tone === 'ok') ok++;
      }

      return {
        ua: ua,
        engine: { logo: eng.logo, main: eng.main, sub: eng.sub },
        os: { logo: osd.logo, main: osd.main, sub: osd.sub },
        rows: {
          language: langDisplay(langs),
          accel: accel,
          zone: timeZoneDisplay(),
          net: netDisplay(),
          proxy: proxy,
          account: account
        },
        features: features,
        featureFolders: FEATURE_FOLDERS,
        featureCount: featureCount,
        privacyGroups: PRIVACY_GROUPS,
        privacy: privacy,
        privacySummary: { warn: warn, ok: ok, total: privacy.length },
        gpu: gpu,
        hints: hints
      };
    });
  }

  window.BrowserInfo = {
    inspect: inspect,
    privacyChecks: privacyChecks,
    gpuInfo: gpuInfo,
    featuresSync: featuresSync,
    FEATURES: FEATURES,
    FEATURE_FOLDERS: FEATURE_FOLDERS,
    PRIVACY_GROUPS: PRIVACY_GROUPS,
    PRIVACY: PRIVACY,
    gpuShort: gpuShort,
    engineDisplay: engineDisplay,
    osDisplay: osDisplay,
    webrtcPolicy: webrtcPolicy,
    langDisplay: langDisplay,
    proxyDisplay: proxyDisplay,
    accountDisplay: accountDisplay,
    candidateAddr: candidateAddr,
    webrtcDisplay: webrtcDisplay
  };
})();
