/**
 * 搜索与联想服务配置（唯一真源）
 *
 * 一个服务 = 一份记录；一个分类 = categories 里的一条记录。
 * 分类的键顺序就是界面顺序，服务的键顺序就是设置页下拉顺序。
 *
 * 服务字段 vendor = 界面文案里的服务商全名（如 Microsoft Bing）。占位符里只写 {name}，
 * 由脚本替换——不要在文案里写死服务商名字，否则改一次要翻遍所有分类。
 *
 * 分类字段：
 *   label        按钮文案（必填）
 *   icon         图标名，取自 ICONS（必填；新图形在 ICONS 里加一条即可复用）
 *   base         搜索地址前缀；省略则用服务级 base
 *   placeholder  输入框占位；省略则用服务级 placeholder，再省略按「在 <label> 中搜索」生成
 *   noTranslate  该分类不参与多语言翻译（如词典）
 *
 * 所以「加一个分类」= 在期望位置插一条记录（通常只有 label + icon 两个字段）。
 */
(function (root) {
  'use strict';

  /* 目标站用参数决定给哪套布局时，按运行环境判断，不写死平台。
     例：头条搜索要 dvpf=pc 才是桌面版，但手机上再传它就会拿到桌面布局。 */
  function isMobileUA(ua) {
    return /Android|iPhone|iPad|iPod|Mobile|HarmonyOS|Windows Phone/i.test(ua || '');
  }
  function currentUA() {
    return (typeof navigator !== 'undefined' && navigator && navigator.userAgent) || '';
  }

  /* 图标库：按语义命名，多个服务的同类分类共用一份，不在分类里重复写 SVG */
  var ICONS = {
    globe: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.3 4 5.4 4 9s-1.5 6.7-4 9c-2.5-2.3-4-5.4-4-9s1.5-6.7 4-9Z"/></svg>',
    image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-5 4 4 3-3 4 4"/></svg>',
    video: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>',
    live: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.5"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c4-4.2 7-7.6 7-11a7 7 0 1 0-14 0c0 3.4 3 6.8 7 11Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    cap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 3 8.5 12 13l9-4.5z"/><path d="M6 10.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H5z"/><path d="M19 4h-2a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h2z"/></svg>',
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h8v15H4z"/><path d="M12 8h8v12h-8z"/><path d="M7 8h2M7 11h2"/></svg>',
    news: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M7 9h6M7 13h6M7 17h4M17 9h1M17 13h1"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 13.8 9 19 10.8 13.8 12.6 12 18 10.2 12.6 5 10.8 10.2 9z"/><path d="M18.5 15.5 19.3 17.7 21.5 18.5 19.3 19.3 18.5 21.5 17.7 19.3 15.5 18.5 17.7 17.7z"/></svg>',
    article: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 10h7M7 14h5"/></svg>',
    clip: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="5"/><path d="m11 9 4 3-4 3z"/></svg>',
    music: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="17" r="3"/><path d="M11 17V5l8-2v10"/><circle cx="16" cy="13" r="3"/></svg>',
    org: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 19h18"/></svg>',
    media: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="14" height="11" rx="2"/><path d="M17 9.5 21 7v10l-4-2.5z"/></svg>',
    user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6"/></svg>',
    forum: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h16"/><path d="m7 15 3.5-4 3 2.5L18 8"/></svg>'
  };

  var ENGINES = {
    bing: {
      name: 'Bing',
      vendor: 'Microsoft Bing',
      home: 'https://cn.bing.com/',
      label: 'Bing',
      brand: '#1E61DE',
      logo: '',                       // 空表示沿用 DOM 里原有的内联图标
      suggest: {
        build: function (w) { return { url: 'https://api.bing.com/osjson.aspx?mkt=zh-CN&query=' + encodeURIComponent(w) }; },
        parse: function (d) {
          if (!Array.isArray(d) || !Array.isArray(d[1])) return [];
          var out = [];
          for (var i = 0; i < d[1].length && out.length < 8; i++) {
            var w = typeof d[1][i] === 'string' ? d[1][i].trim() : '';
            if (w) out.push(w);
          }
          return out;
        }
      },
      // 顺序照搬 cn.bing.com 的导航：网页 / 图片 / 视频 / 地图 / 学术 / 词典
      categories: {
        web: { label: '网页', icon: 'globe', base: 'https://cn.bing.com/search?q=', placeholder: '在 {name} 中搜索' },
        images: { label: '图片', icon: 'image', base: 'https://cn.bing.com/images/search?q=', placeholder: '在 {name} 中搜索图片' },
        videos: { label: '视频', icon: 'video', base: 'https://cn.bing.com/videos/search?q=', placeholder: '在 {name} 中搜索视频' },
        maps: { label: '地图', icon: 'pin', base: 'https://cn.bing.com/maps?q=', placeholder: '在 {name} 地图中搜索地点' },
        academic: { label: '学术', icon: 'cap', base: 'https://cn.bing.com/academic/search?q=', placeholder: '在 {name} 学术中搜索论文' },
        dict: { label: '词典', icon: 'book', base: 'https://cn.bing.com/dict/search?q=', placeholder: '在 {name} 词典中查词', noTranslate: true }
      }
    },
    google: {
      name: 'Google',
      vendor: 'Google',
      home: 'https://www.google.com/',
      label: 'Google',
      brand: '#4285F4',
      logo: 'icons/google.svg',
      suggest: {
        build: function (w) { return { url: 'https://suggestqueries.google.com/complete/search?client=firefox&hl=zh-CN&q=' + encodeURIComponent(w) }; },
        parse: function (d) {
          if (!Array.isArray(d) || !Array.isArray(d[1])) return [];
          var out = [];
          for (var i = 0; i < d[1].length && out.length < 8; i++) {
            var w = typeof d[1][i] === 'string' ? d[1][i].trim() : '';
            if (w && out.indexOf(w) < 0) out.push(w);
          }
          return out;
        }
      },
      // 全部 / 图片 / 视频 / 短视频 / 新闻 / 网页 / 图书 / 财经（取自 zh-CN 结果页顶部分类条）
      base: 'https://www.google.com/search?q=',
      placeholder: '在 {name} 中搜索',
      categories: {
        web: { label: '全部', icon: 'globe' },
        images: { label: '图片', icon: 'image', base: 'https://www.google.com/search?udm=2&q=', placeholder: '在 {name} 中搜索图片' },
        videos: { label: '视频', icon: 'video', base: 'https://www.google.com/search?udm=vids&q=', placeholder: '在 {name} 中搜索视频' },
        short_videos: { label: '短视频', icon: 'clip', base: 'https://www.google.com/search?udm=short_vids&q=', placeholder: '在 {name} 中搜索短视频' },
        news: { label: '新闻', icon: 'news', base: 'https://www.google.com/search?tbm=nws&q=', placeholder: '在 {name} 中搜索新闻' },
        webpages: { label: '网页', icon: 'article', base: 'https://www.google.com/search?udm=web&q=', placeholder: '在 {name} 中搜索网页' },
        books: { label: '图书', icon: 'book', base: 'https://www.google.com/search?udm=books&q=', placeholder: '在 {name} 中搜索图书' },
        finance: { label: '财经', icon: 'chart', base: 'https://www.google.com/finance?output=search&q=', placeholder: '在 {name} 财经中搜索' }
      }
    },
    baidu: {
      name: '百度',
      vendor: '百度',
      home: 'https://www.baidu.com/',
      label: '百度',
      brand: '#2932E1',
      logo: 'icons/baidu.svg',
      darkLogo: true,   // 品牌蓝偏暗，深色模式下提亮
      suggest: {
        build: function (w) { return { url: 'https://www.baidu.com/sugrec?prod=pc&wd=' + encodeURIComponent(w) }; },
        parse: function (d) {
          var rows = (d && Array.isArray(d.g)) ? d.g : [];
          var out = [];
          for (var i = 0; i < rows.length && out.length < 8; i++) {
            var w = rows[i] && typeof rows[i].q === 'string' ? rows[i].q.trim() : '';
            if (w && out.indexOf(w) < 0) out.push(w);
          }
          return out;
        }
      },
      // 综合 / 文心 / 图片 / 资讯 / 视频 / 笔记 / 地图 / 贴吧（顺序与地址取自百度首页搜索分类条）
      base: 'https://www.baidu.com/s?wd=',
      placeholder: '在{name}中搜索',
      categories: {
        web: { label: '综合', icon: 'globe' },
        wenxin: { label: '文心', icon: 'sparkle', base: 'https://chat.baidu.com/search?word=', placeholder: '在{name}文心中提问' },
        images: { label: '图片', icon: 'image', base: 'https://image.baidu.com/i?tn=baiduimage&ps=1&ct=201326592&lm=-1&cl=2&nc=1&ie=utf-8&word=', placeholder: '在{name}中搜索图片' },
        news: { label: '资讯', icon: 'news', base: 'https://www.baidu.com/s?rtt=1&bsst=1&cl=2&tn=news&ie=utf-8&word=', placeholder: '在{name}中搜索资讯' },
        videos: { label: '视频', icon: 'video', base: 'https://www.baidu.com/sf/vsearch?pd=video&tn=vsearch&ie=utf-8&wd=', placeholder: '在{name}中搜索视频' },
        note: { label: '笔记', icon: 'article', base: 'https://www.baidu.com/s?pd=note&rpf=pc&word=', placeholder: '在{name}中搜索笔记' },
        maps: { label: '地图', icon: 'pin', base: 'https://map.baidu.com/search/', placeholder: '在{name}地图中搜索地点' },
        tieba: { label: '贴吧', icon: 'forum', base: 'https://tieba.baidu.com/f?ie=utf-8&kw=', placeholder: '在{name}贴吧中搜索' }
      }
    },
    quark: {
      name: 'Quark',
      vendor: 'Quark',
      home: 'https://www.quark.cn/',
      label: '夸克',
      brand: '#0D53FF',
      logo: 'icons/quark.svg',
      suggest: {
        build: function (w) { return { url: 'https://sugs.m.sm.cn/pc?q=' + encodeURIComponent(w) + '&uc_param_str=xsfrutstkp' }; },
        parse: function (d) {
          var rows = (d && Array.isArray(d.r)) ? d.r : [];
          var out = [];
          for (var i = 0; i < rows.length && out.length < 8; i++) {
            var w = rows[i] && typeof rows[i].w === 'string' ? rows[i].w.trim() : '';
            if (w) out.push(w);
          }
          return out;
        }
      },
      base: 'https://www.quark.cn/s?q=',
      placeholder: '在 {name} 中搜索',
      categories: {
        web: { label: '网页', icon: 'globe' },
        images: { label: '图片', icon: 'image', base: 'https://www.quark.cn/vsearch/picture?q=', placeholder: '在 {name} 中搜索图片' },
        news: { label: '资讯', icon: 'news', base: 'https://www.quark.cn/vsearch/news?q=', placeholder: '在 {name} 中搜索资讯' },
        library: { label: '文档', icon: 'doc', base: 'https://www.quark.cn/vsearch/library?q=', placeholder: '在 {name} 中搜索文档' }
      }
    },
    yuanbao: {
      // 没有官方英文名，用中文；绿色与夸克的蓝区分开
      name: '元宝搜索',
      vendor: '元宝',
      home: 'https://so.qq.com/',
      label: '元宝',
      brand: '#00CC70',
      logo: 'icons/yuanbao.svg',
      suggest: {
        // 元宝联想是 JSONP + GBK：cb(["词",["建议"...]])，按 GBK 解码后剥掉回调壳
        build: function (w) {
          return {
            url: 'https://sor.html5.qq.com/api/getsug?type=pc&pid=search_web&pagename=sgresult'
              + '&key=' + encodeURIComponent(w) + '&m=cb',
            charset: 'gbk'
          };
        },
        parse: function (d) {
          if (!Array.isArray(d) || !Array.isArray(d[1])) return [];
          var out = [];
          for (var i = 0; i < d[1].length && out.length < 8; i++) {
            var w = typeof d[1][i] === 'string' ? d[1][i].trim() : '';
            if (w) out.push(w);
          }
          return out;
        }
      },
      // 顺序照搬站内：AI模式 / 全部 / 学术科普 / 公众号 / 视频 / 图片 / 组织机构 / 主流媒体
      categories: {
        aimode: { label: 'AI 模式', icon: 'sparkle', base: 'https://so.qq.com/iaimode/search?query=', placeholder: '在{name} AI 模式中提问' },
        web: { label: '全部', icon: 'globe', base: 'https://so.qq.com/isearch?query=', placeholder: '在{name}中搜索' },
        xueshu: { label: '学术科普', icon: 'cap', base: 'https://so.qq.com/isearch?tab=xueshu&query=', placeholder: '在{name}中搜索学术论文' },
        weixin_article: { label: '公众号', icon: 'article', base: 'https://so.qq.com/isearch?tab=weixin_article&query=', placeholder: '在{name}中搜索公众号文章' },
        videos: { label: '视频', icon: 'video', base: 'https://so.qq.com/isearch?tab=weixin_video&query=', placeholder: '在{name}中搜索视频' },
        images: { label: '图片', icon: 'image', base: 'https://so.qq.com/ipics?query=', placeholder: '在{name}中搜索图片' },
        gov: { label: '组织机构', icon: 'org', base: 'https://so.qq.com/isearch?tab=gov&query=', placeholder: '在{name}中搜索组织机构' },
        media: { label: '主流媒体', icon: 'media', base: 'https://so.qq.com/isearch?tab=media&query=', placeholder: '在{name}中搜索主流媒体' }
      }
    },
    toutiao: {
      name: '头条搜索',
      vendor: '头条',
      home: 'https://so.toutiao.com/',
      label: '头条',
      brand: '#FF373C',
      logo: 'icons/toutiao.svg',
      suggest: {
        // 搜索框同款接口（HeadBar 里 fetchAssociateList）：GET，返回 { data: [{ keyword }] }
        // pd 固定用综合：联想与当前分类无关，综合的召回最全
        build: function (w) {
          return {
            url: 'https://so.toutiao.com/2/article/search_sug/?keyword=' + encodeURIComponent(w)
              + '&aid=1455&pd=synthesis&ps_type=sug'
          };
        },
        parse: function (d) {
          var rows = (d && Array.isArray(d.data)) ? d.data : [];
          var out = [];
          for (var i = 0; i < rows.length && out.length < 8; i++) {
            var w = rows[i] && typeof rows[i].keyword === 'string' ? rows[i].keyword.trim() : '';
            if (w && out.indexOf(w) < 0) out.push(w);
          }
          return out;
        }
      },
      base: 'https://so.toutiao.com/search?keyword=',
      // 桌面版要显式要：不带 dvpf=pc，服务端直接返回移动版布局（body.global-android）。
      // 手机（Edge for Android 等能装扩展的环境）反过来——传了反而拿到桌面布局，所以按 UA 判断。
      suffix: function (cat) {
        return '&pd=' + (cat || 'synthesis') + (isMobileUA(currentUA()) ? '' : '&dvpf=pc');
      },
      // 顺序照搬站内 tab：综合 / 视频 / 资讯 / 小视频 / 图片 / 音乐 / 用户 / 微头条
      categories: {
        synthesis: { label: '综合', icon: 'globe', placeholder: '在{name}中搜索' },
        video: { label: '视频', icon: 'video', placeholder: '在{name}中搜索视频' },
        information: { label: '资讯', icon: 'news', placeholder: '在{name}中搜索资讯' },
        xiaoshipin: { label: '小视频', icon: 'clip', placeholder: '在{name}中搜索小视频' },
        atlas: { label: '图片', icon: 'image', placeholder: '在{name}中搜索图片' },
        music: { label: '音乐', icon: 'music', placeholder: '在{name}中搜索音乐' },
        user: { label: '用户', icon: 'user', placeholder: '在{name}中搜索用户' },
        weitoutiao: { label: '微头条', icon: 'article', placeholder: '在{name}中搜索微头条' }
      }
    },
    douyin: {
      name: 'AI抖音',
      vendor: 'AI抖音',
      home: 'https://search.douyin.com/',
      label: 'AI抖音',
      brand: '#FE2C55',
      logo: 'icons/douyin.svg',
      darkLogo: true,   // 图形主体为深蓝到黑，深色模式下需提亮才可见
      suggest: {
        // 页面同款公开联想接口
        build: function (w) {
          var q = new URLSearchParams({
            keyword: w,
            source: 'm_general',
            aid: '581610',
            app_name: 'website_douyin_search',
            device_brand: 'Chrome',
            in_tfs: 'PC'
          });
          return { url: 'https://so.douyin.com/aweme/v1/m_web/search/sug/?' + q.toString() };
        },
        parse: function (d) {
          var rows = (d && Array.isArray(d.sug_list)) ? d.sug_list : [];
          var out = [];
          for (var i = 0; i < rows.length && out.length < 8; i++) {
            var w = rows[i] && typeof rows[i].content === 'string' ? rows[i].content.trim() : '';
            if (w && out.indexOf(w) < 0) out.push(w);
          }
          return out;
        }
      },
      // 五个分类共用同一个入口，只靠 suffix 换 pd
      base: 'https://so.douyin.com/s?keyword=',
      categories: {
        general: { label: '综合', icon: 'globe', placeholder: '在 {name}中搜索' },
        ai_search: { label: 'AI搜索', icon: 'sparkle', placeholder: '在 {name}中提问' },
        video: { label: '视频', icon: 'video', placeholder: '在 {name}中搜索视频' },
        live: { label: '直播', icon: 'live', placeholder: '在 {name}中搜索直播' },
        user: { label: '用户', icon: 'user', placeholder: '在 {name}中搜索用户' }
      },
      // pd 跟随分类；in_tfs=PC 写进默认搜索地址
      suffix: function (cat) {
        return '&pd=' + (cat || 'general') + '&in_tfs=PC';
      }
    }
  };

  var SEARCH_IDS = Object.keys(ENGINES);
  var SUGGEST_IDS = SEARCH_IDS.filter(function (id) { return !!ENGINES[id].suggest; });

  root.OverseasEngines = {
    engines: ENGINES,
    searchIds: SEARCH_IDS,
    suggestIds: SUGGEST_IDS,
    icons: ICONS
  };
})(window);
