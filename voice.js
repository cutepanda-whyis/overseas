/**
 * 语音识别供应商（唯一真源）
 *
 * 两种传输，按 provider.kind 选择：
 *   multipart  —— 录完整段后一次性 POST（DeepSeek / OpenAI）
 *   azure-ws   —— WebSocket 流式，边录边传（Azure Speech 协议；任何兼容端点都能指向）
 *
 * 加一家内置供应商 = 在 PROVIDERS 里加一条记录。
 * 用户也可以导入自定义配置（chrome.storage 的 voiceCustom），结构与内置记录一致；
 * 导入项不随包分发，端点与参数由用户填写，扩展不预置、不推荐任何非公开端点。
 *
 * 密钥不在这里：调用方从 keys.js 的 providerKeys 表取 voice 格，作为 cfg.key 传入。
 * 自定义配置只描述服务（地址、参数），不接收任何凭据字段；导入项里的 key 一律丢弃。
 *
 * 字段：
 *   id / label        标识与显示名
 *   kind              'multipart' | 'azure-ws'
 *   endpoint          完整端点（azure-ws 可含 query，缺少的由 params 追加）；支持 {{key}} 占位
 *   auth              azure-ws 专用：{ mode:'query', param:'...' } 指明凭据参数名
 *   params            azure-ws 专用：固定 query 参数；值支持 {{conn}}、{{rand}} 与 {{key}}
 *   language/format   azure-ws 专用：识别语言与结果详略
 *   model             multipart 专用（如 whisper-1）
 *   maxBytes/maxMs    上限
 *   parse             multipart 专用：从响应取文本
 */
(function (root) {
  'use strict';

  var PROVIDERS = {
    deepseek: {
      label: 'DeepSeek',
      kind: 'multipart',
      endpoint: 'https://api.deepseek.com/v1/tools/asr',
      maxBytes: 8 * 1024 * 1024,
      maxMs: 120000,
      parse: function (d) { return d && typeof d.text === 'string' ? d.text : ''; }
    },
    openai: {
      label: 'OpenAI',
      kind: 'multipart',
      endpoint: 'https://api.openai.com/v1/audio/transcriptions',
      model: 'whisper-1',
      maxBytes: 25 * 1024 * 1024,
      maxMs: 120000,
      parse: function (d) { return d && typeof d.text === 'string' ? d.text : ''; }
    }
  };

  var BUILTIN = Object.keys(PROVIDERS);

  /* 导入项允许的字段：多一个都不收，避免把任意对象塞进运行时；凭据字段（key）不在其中 */
  var CUSTOM_FIELDS = ['id', 'label', 'kind', 'endpoint', 'auth',
    'params', 'language', 'format', 'model', 'maxBytes', 'maxMs'];

  /* ---------- 音频 ---------- */
  function toPcm16(f32) {
    var out = new Uint8Array(f32.length * 2);
    for (var i = 0; i < f32.length; i++) {
      var s = Math.max(-1, Math.min(1, f32[i]));
      var v = s < 0 ? s * 0x8000 : s * 0x7FFF;
      out[i * 2] = v & 0xff;
      out[i * 2 + 1] = (v >> 8) & 0xff;
    }
    return out;
  }

  /* 多段 PCM16 → WAV（单声道 16bit） */
  function pcmToWav(chunks, sampleRate) {
    var bytes = 0;
    for (var i = 0; i < chunks.length; i++) bytes += chunks[i].length;
    var buf = new ArrayBuffer(44 + bytes);
    var v = new DataView(buf);
    var u8 = new Uint8Array(buf);
    function str(off, s) { for (var k = 0; k < s.length; k++) v.setUint8(off + k, s.charCodeAt(k)); }
    str(0, 'RIFF');
    v.setUint32(4, 36 + bytes, true);
    str(8, 'WAVE');
    str(12, 'fmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, sampleRate, true);
    v.setUint32(28, sampleRate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    str(36, 'data');
    v.setUint32(40, bytes, true);
    var off = 44;
    for (var j = 0; j < chunks.length; j++) { u8.set(chunks[j], off); off += chunks[j].length; }
    return new Blob([buf], { type: 'audio/wav' });
  }

  /* ---------- 凭据 ---------- */
  /* 唯一来源：调用方传入的 cfg.key（来自密钥表的 voice 格）；配置里的 key 不参与 */
  function resolveKey(id, cfg) {
    return (cfg && cfg.key) ? String(cfg.key) : '';
  }

  function ready(id, cfg) {
    return !!PROVIDERS[id] && !!resolveKey(id, cfg);
  }

  function isStreaming(id) {
    return !!PROVIDERS[id] && PROVIDERS[id].kind === 'azure-ws';
  }

  /* ---------- multipart 传输 ---------- */
  function transcribe(id, cfg, chunks, sampleRate, cb) {
    var p = PROVIDERS[id];
    if (!p) { cb(new Error('未配置语音供应商')); return; }
    var key = resolveKey(id, cfg);
    if (!key) { cb(new Error('缺少语音 API Key，请在设置里填写')); return; }

    var wav = pcmToWav(chunks, sampleRate || 16000);
    var cap = p.maxBytes || 8 * 1024 * 1024;
    if (wav.size > cap) {
      cb(new Error('录音超过 ' + Math.round(cap / 1048576) + ' MB 上限，请缩短后重试'));
      return;
    }

    var fd = new FormData();
    fd.append('file', wav, 'audio.wav');
    if (p.model) fd.append('model', p.model);

    var settled = false;
    function end(err, text) { if (!settled) { settled = true; cb(err, text); } }

    // 不设 Content-Type：FormData 需要浏览器自己生成带 boundary 的头
    fetch(resolveEndpoint(p.endpoint, key), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key },
      body: fd
    }).then(function (r) {
      return r.text().then(function (t) {
        if (!r.ok) {
          var hint = r.status === 401 || r.status === 403 ? 'API Key 无效或没有权限'
            : r.status === 413 ? '音频文件过大'
            : r.status === 429 ? '请求过于频繁，请稍后再试'
            : r.status === 503 ? '服务繁忙，请稍后再试'
            : r.status === 504 ? '识别超时，请缩短录音'
            : '识别失败（HTTP ' + r.status + '）';
          throw new Error(hint);
        }
        var d;
        try { d = JSON.parse(t); } catch (e) { throw new Error('服务返回格式异常'); }
        end(null, typeof p.parse === 'function' ? p.parse(d) : (d && typeof d.text === 'string' ? d.text : ''));
      });
    }).catch(function (e) {
      end(new Error(e && e.message ? e.message : '网络请求失败'));
    });
  }

  /* ---------- azure-ws 传输 ---------- */
  function rand32() {
    var s = '';
    for (var i = 0; i < 16; i++) s += Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase();
    return s;
  }
  function rfc3339() { return new Date().toISOString(); }
  /* 配置值里的模板变量：{{conn}} 连接 ID、{{rand}} 随机 32 位、{{key}} 输入框里的 API Key。
     {{key}} 只写进配置当占位，真实密钥从不进 JSON；地址里的 {{key}} 单独做 URL 编码。 */
  function expand(v, conn, key) {
    return String(v)
      .replace(/\{\{conn\}\}/g, conn)
      .replace(/\{\{rand\}\}/g, rand32)
      .replace(/\{\{key\}\}/g, key == null ? '' : String(key));
  }
  function resolveEndpoint(ep, key) {
    return String(ep).replace(/\{\{key\}\}/g, encodeURIComponent(key || ''));
  }
  function headerBlock(path, reqid, ctype) {
    return 'Path: ' + path + '\r\nX-RequestId: ' + reqid + '\r\nX-Timestamp: ' + rfc3339()
      + '\r\nContent-Type: ' + ctype + '\r\n\r\n';
  }
  function audioFrame(reqid, payload) {
    var hb = new TextEncoder().encode(headerBlock('audio', reqid, 'audio/x-wav'));
    var frame = new Uint8Array(2 + hb.length + payload.length);
    frame[0] = (hb.length >> 8) & 0xff;
    frame[1] = hb.length & 0xff;
    frame.set(hb, 2);
    frame.set(payload, 2 + hb.length);
    return frame;
  }
  function speechConfig() {
    var ua = (typeof navigator !== 'undefined' && navigator && navigator.userAgent) || '';
    return JSON.stringify({
      context: {
        system: { name: 'SpeechSDK', version: '1.15.0', build: 'JavaScript', lang: 'JavaScript' },
        os: { platform: 'Browser/Win32', name: ua, version: ua },
        audio: {
          source: {
            bitspersample: 16, channelcount: 1, connectivity: 'Unknown',
            manufacturer: 'Speech SDK', model: 'Default - Microphone', samplerate: 16000, type: 'Microphones'
          }
        }
      },
      recognition: 'interactive'
    });
  }

  /* 拼连接地址：endpoint 上已有的 query 保留，缺少的由 params 追加 */
  function streamUrl(p, conn, cfgKey) {
    var list = [];
    list.push('language=' + encodeURIComponent(p.language || 'zh-CN'));
    list.push('format=' + encodeURIComponent(p.format || 'simple'));
    list.push('X-ConnectionId=' + conn);
    if (p.auth && p.auth.mode === 'query' && p.auth.param) {
      var k = cfgKey || '';
      list.push(encodeURIComponent(p.auth.param) + '=' + encodeURIComponent(k));
    }
    var extra = p.params || {};
    Object.keys(extra).forEach(function (k) {
      list.push(encodeURIComponent(k) + '=' + encodeURIComponent(expand(extra[k], conn, cfgKey)));
    });
    return resolveEndpoint(p.endpoint, cfgKey) + (p.endpoint.indexOf('?') >= 0 ? '&' : '?') + list.join('&');
  }

  /**
   * 建立流式会话。hooks: { onOpen, onText, onDone, onError }
   * 返回 { send(pcm), finish(), close() }；配置非法时返回 null 并回调 onError。
   */
  function stream(id, cfg, hooks) {
    var p = PROVIDERS[id];
    if (!p || p.kind !== 'azure-ws') {
      hooks.onError(new Error('该服务不支持流式识别'));
      return null;
    }
    var conn = rand32();
    var reqid = rand32();
    var key = resolveKey(id, cfg);
    var ws;
    try {
      ws = new WebSocket(streamUrl(p, conn, key));
    } catch (e) {
      hooks.onError(new Error('无法建立语音连接'));
      return null;
    }
    var closed = false;
    var gotFinal = false;

    ws.onopen = function () {
      if (closed) return;
      ws.send(headerBlock('speech.config', reqid, 'application/json') + speechConfig());
      ws.send(headerBlock('speech.context', reqid, 'application/json') + '{}');
      if (hooks.onOpen) hooks.onOpen();
    };

    ws.onmessage = function (e) {
      if (closed) return;
      var text = String(e.data);
      var cut = text.indexOf('\r\n\r\n');
      if (cut < 0) return;
      var head = text.slice(0, cut);
      var body = text.slice(cut + 4);
      var path = '';
      head.split('\r\n').forEach(function (line) {
        if (line.toLowerCase().indexOf('path:') === 0) path = line.slice(5).trim();
      });
      var data;
      try { data = JSON.parse(body); } catch (er) { return; }
      if (path === 'speech.hypothesis' && data.Text) {
        if (hooks.onText) hooks.onText(data.Text);
      } else if (path === 'speech.phrase') {
        gotFinal = true;
        if (data.RecognitionStatus === 'Success' && data.DisplayText) {
          hooks.onDone(data.DisplayText);
        } else {
          hooks.onDone(null);
        }
      }
    };

    ws.onerror = function () {
      if (!closed) hooks.onError(new Error('语音服务连接失败'));
    };
    ws.onclose = function () {
      // 服务端 turn.end 后关闭属正常；还没最终结果时按无结果处理
      if (!closed && !gotFinal && hooks.onDone) hooks.onDone(null);
    };

    return {
      send: function (pcm) {
        if (closed || ws.readyState !== 1) return;
        try { ws.send(audioFrame(reqid, pcm)); } catch (e) {}
      },
      finish: function () {
        if (closed || ws.readyState !== 1) return;
        try { ws.send(audioFrame(reqid, new Uint8Array(0))); } catch (e) {}
      },
      close: function () {
        closed = true;
        try { ws.close(); } catch (e) {}
      }
    };
  }

  /* ---------- 导入自定义配置 ---------- */
  function sanitize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var out = {};
    CUSTOM_FIELDS.forEach(function (k) {
      if (raw[k] !== undefined) out[k] = raw[k];
    });
    if (!out.id || !/^[a-z0-9][a-z0-9_-]{1,31}$/i.test(String(out.id))) return null;
    // 不得占用内置项：大小写不敏感（OpenAI / DeepSeek 等变体同样拒绝）
    if (BUILTIN.indexOf(String(out.id).toLowerCase()) >= 0) return null;
    if (out.kind !== 'multipart' && out.kind !== 'azure-ws') return null;
    // multipart 走 fetch（http / https），azure-ws 走 WebSocket（ws / wss）；本地部署通常不配证书，两种协议都放行
    var ep = String(out.endpoint || '');
    if (out.kind === 'multipart' ? !/^https?:\/\//i.test(ep) : !/^wss?:\/\//i.test(ep)) return null;
    // 名称只当纯文本用：去掉尖括号 / 引号等标记字符、控制字符与双向控制符并限长，防导入的 JSON 污染设置页下拉
    var cleanLabel = String(out.label == null ? '' : out.label)
      .replace(/[<>&"'`]/g, '')
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
      .replace(/\s+/g, ' ').trim().slice(0, 40);
    out.label = cleanLabel || String(out.id);
    if (out.auth && typeof out.auth !== 'object') delete out.auth;
    if (out.params && typeof out.params !== 'object') delete out.params;
    if (out.maxBytes !== undefined) out.maxBytes = Math.max(1024, Number(out.maxBytes) || 0) || undefined;
    if (out.maxMs !== undefined) out.maxMs = Math.max(1000, Number(out.maxMs) || 0) || undefined;
    return out;
  }

  /* 合并导入项（同 id 以最新为准） */
  function register(list) {
    var ok = [];
    (list || []).forEach(function (raw) {
      var p = sanitize(raw);
      if (!p) return;
      PROVIDERS[p.id] = p;
      ok.push(p.id);
    });
    return ok;
  }

  /* 移除全部导入项，只留内置 */
  function resetCustom() {
    Object.keys(PROVIDERS).forEach(function (id) {
      if (BUILTIN.indexOf(id) < 0) delete PROVIDERS[id];
    });
  }

  /* 凭据绑定指纹：决定 Key 会被发往哪里（传输方式 / 端点 / 鉴权位置 / 参数）；
     仅改 label / model / 上限等不改变去向的字段时指纹不变。 */
  function bindingOf(p) {
    if (!p || typeof p !== 'object') return '';
    var params = p.params && typeof p.params === 'object' ? p.params : {};
    var packed = Object.keys(params).sort().map(function (k) { return [k, String(params[k])]; });
    var auth = p.auth && typeof p.auth === 'object' ? [String(p.auth.mode || ''), String(p.auth.param || '')] : null;
    return JSON.stringify([String(p.kind || ''), String(p.endpoint || ''), auth, packed]);
  }

  /* 下拉与提示里显示的名称：导入项统一标注「（导入）」，与内置服务区分开 */
  function displayLabel(id) {
    var p = PROVIDERS[id];
    if (!p) return id || '';
    var label = p.label || id || '';
    return BUILTIN.indexOf(id) < 0 ? label + '（导入）' : label;
  }

  root.OverseasVoice = {
    providers: PROVIDERS,
    ids: function () { return Object.keys(PROVIDERS); },
    builtinIds: BUILTIN,
    displayLabel: displayLabel,
    bindingOf: bindingOf,
    ready: ready,
    resolveKey: resolveKey,
    expand: expand,
    resolveEndpoint: resolveEndpoint,
    isStreaming: isStreaming,
    transcribe: transcribe,
    stream: stream,
    register: register,
    resetCustom: resetCustom,
    sanitize: sanitize,
    toPcm16: toPcm16,
    pcmToWav: pcmToWav
  };
})(typeof window !== 'undefined' ? window : this);
