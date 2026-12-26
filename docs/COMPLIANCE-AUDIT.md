# 合规审计：第三方服务、素材与 Edge 商店规范

审核对象：Overseas 2.0.0（Edge 加载项商店包，49 个文件；`releases/unpacked/`）
审计日期：2026-12-26（2.0.0 合并审计；在 2026-12-24 审计基础上更新）
政策依据：Developer policies for the Microsoft Edge Add-ons website（`learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies`）

## 0. 结论摘要

**本版本可以提交。**
2026-12-09 审计发现的问题均已处置；1.9.0 移除的夸克页面注入保持移除。2.0.0 新增了极速验证、搜索去重、Decision 模型（TypeSafe / StartLux）、Web Fetch 服务与 Google / 百度支持，以下逐项更新。

| 级别 | 事项 | 依据 | 当前状态 |
|---|---|---|---|
| ~~P0~~ **已处置** | 语音搜索复用 Bing 内部语音端点 | 政策 2.8 | 已移除；语音改为用户自备 DeepSeek / OpenAI 密钥或自行导入的服务配置，代码与包内无 Bing 语音端点 |
| ~~P0~~ **已移除** | 夸克页面注入恢复被登录墙收回的搜索结果 | 政策 2.8 | `extsearch-boot.js` / `extsearch-main.js` 删除，manifest 无夸克 content script 与 `web_accessible_resources`，开关、弹窗、文案全部移除 |
| ~~P1~~ **已澄清** | 翻译请求移除 `Origin` 头 | 政策 2.8 | 哔哩哔哩官方免费公开 API；DNR 仅移除本扩展自身发往该接口的 `Origin`，与官方本地代理等价；文案如实说明 |
| ~~P2~~ **已落实** | 第三方名称 / 商标 / 设计体系标识的免责声明 | 政策 2.2 / 1.1.2 | `THIRD-PARTY-NOTICES.md` 随包分发；外观页按当前选中风格常驻显示声明；隐私政策与 README 均有非关联说明 |
| ~~P3~~ **已落实** | 隐私政策联系方式和日期 | 政策 1.5.2 | 使用仓库 Issues 链接；生效日期更新为 2026-12-26；仓库 `PRIVACY.md` 为公开版本 |

**正面事实：本扩展不包含任何第三方开源代码。** 无 `node_modules` / `package.json`、无 CDN 引用、无打包的第三方库；全部 JavaScript / CSS / HTML 为手写（图标为公开素材，见 §2）。不存在代码署名义务；需要披露的只有第三方服务、品牌标识与少量图标素材来源。

## 1. 第三方服务（运行时真实请求）

仅统计扩展现有文件；`example.com`、`localhost`、`a.b`、`host:1234` 为占位 / 本地判断示例，非真实请求。

| 服务 | 域名 | 用途 | 触发条件 | 性质 |
|---|---|---|---|---|
| Microsoft Bing 搜索 | `cn.bing.com` `www.bing.com` `global.bing.com` | 搜索引擎跳转；Bing 结果页 Prism 内容脚本 | 搜索 / 打开 Bing 结果页 | 公开服务 |
| Bing 联想 | `api.bing.com` | 联想词 | 输入时（选择 Bing 联想） | 公开接口 |
| Google 搜索 / 联想 | `www.google.com` `suggestqueries.google.com` | 搜索引擎跳转 / 联想 | 选择 Google 或 Google 联想 | 公开接口 |
| 百度搜索 / 联想 | `www.baidu.com` `image.baidu.com` `chat.baidu.com` `map.baidu.com` `tieba.baidu.com` | 搜索引擎跳转 / 联想 | 选择百度或百度联想 | 公开接口 |
| Microsoft Edge 加载项商店 | `microsoftedge.microsoft.com` | 内容脚本替换「获取」按钮；读取加载项名称 / 版本生成直链文件名 | 打开加载项页面或使用直链工具 | 公开站点 |
| Edge CRX 直链端点 | `edge.microsoft.com` | 生成官方 CRX 直链 | 用户点击「生成」或在商店页复制直链 | 官方商店端点（非第三方付费内容） |
| 哔哩哔哩 Index-Translate | `index-translate.bilibili.com` | 多语言搜索翻译 | 开启「多语言搜索」并提交 | 官方免费公开 API（无需密钥） |
| 夸克 | `www.quark.cn` `sugs.m.sm.cn` | 搜索跳转 / 夸克联想 | 选择夸克或夸克联想 | 仅发送关键词 |
| 元宝 | `so.qq.com` `sor.html5.qq.com` | 搜索跳转 / 元宝联想 | 选择元宝 | 仅发送关键词 / 页面跳转 |
| 头条 | `so.toutiao.com` | 搜索跳转 / 头条联想 | 选择头条 | 仅发送关键词 / 页面跳转 |
| AI抖音 | `so.douyin.com` | 搜索跳转 / 联想 | 选择 AI抖音 | 仅发送关键词 / 页面跳转 |
| DeepSeek | `api.deepseek.com` | 模型调用、语音识别、网页抓取 | 用户自配 Key | 用户与服务商协议 |
| OpenAI | `api.openai.com` | 模型调用、语音识别 | 用户自配 Key | 同上 |
| AnySearch | `api.anysearch.com` | 网页正文抓取（默认 Web Fetch，可匿名） | 使用深度概览或抓取测试 | 同上 |
| TypeSafe / StartLux | `api.typesafe.ai` `decision.startlux.com` | Decision 模型：极速验证 | 用户配置 Decision 模型 Key 且开启极速验证 | 同上 |
| 用户自定义端点 | 任意（`optional_host_permissions: <all_urls>`） | LM Studio / Ollama、自建模型 / 语音 / 抓取接口 | 用户填写并授权具体域名 | 用户自负 |

极速验证开启后，会向用户配置的 Decision 模型接口（TypeSafe / StartLux；未配置或失败时退回通用模型接口）发送当前搜索结果页的标题与简介（不含 URL、不抓取正文）。搜索去重为纯本地算法，不联网、不调用模型、不发送任何数据。

### 权限必要性（政策 1.6）

- **permissions（8）**：`bookmarks`（快捷方式，仅 `Tab-Bookmark` 目录）、`favicon`（本地图标缓存）、`declarativeNetRequestWithHostAccess`（仅翻译请求移除自身 `Origin`，规则在扩展内动态生成，无远程规则）、`storage`（本机配置）、`privacy` / `proxy`（仅「关于 · Browser Info」只读展示，不写入；进入「关于」分区时才读取）、`identity` / `identity.email`（仅判断浏览器账号登录与同步状态，不显示、不保存、不上传）。
- **host_permissions（9）**：`api.bing.com`、`suggestqueries.google.com`、`www.baidu.com`、`index-translate.bilibili.com`、`sugs.m.sm.cn`、`sor.html5.qq.com`、`microsoftedge.microsoft.com`、`so.toutiao.com`、`so.douyin.com`，与联想 / 搜索 / 商店用途一一对应。
- **内容脚本站点（2 处）**：Bing 搜索结果页（`dedupe.js` + `prism-content.js`，展示 AI 概览 / 极速验证 / 搜索去重）、Edge 加载项商店（`edge-store.js`，无感下载开启时替换按钮）。
- **optional_host_permissions（`<all_urls>`）**：仅用于用户填写自定义模型 / Decision / 语音 / 抓取接口，保存时按具体域名单独询问。
- **DNR 规则**：由 `newtab.js` 本地调用 `chrome.declarativeNetRequest.updateDynamicRules()` 生成，无远程导入；只移除本扩展发往 `index-translate.bilibili.com` 的 POST 的 `Origin` 头，不改请求体、不读响应。

## 2. 第三方素材与商标

| 素材 | 来源 / 位置 | 权利状态与用途 |
|---|---|---|
| Prism 标识（三层菱形） | 项目自绘，`UI-BASELINE.md` §9 | 自有 |
| 搜索引擎图标与名称 | `icons/*.svg`、`icons/bing.svg`、`engines.js`、`newtab.html` | 各自权利人商标；仅作搜索引擎标识（Bing 为 Simple Icons / 官方公开标识，Google 为 Iconify `logos:google-icon`，百度为 Simple Icons，其余为既有现成矢量） |
| 服务商图标与名称 | `icons/providers/*.svg` | 各自权利人；仅标识 AI 服务 / 供应商（DeepSeek、LM Studio、Ollama、百度为 Simple Icons；OpenAI、AnySearch、TypeSafe、StartLux 为官网公开 favicon 或内联标识；自定义 / 通用服务器为 Lucide） |
| 浏览器 / 系统标识 | 设置页「关于 · Browser Info」内联 SVG | SVG Logos（CC0-1.0）、Material Design Icons（Apache-2.0，经 Iconify）、Ladybird 官方 logomark（BSD-2-Clause）；仅标识当前环境 |
| 外观风格卡厂商徽标与设计体系名称 | 设置页「外观」 | Microsoft Fluent 2 / Google Chrome / Firefox Project Nova / HarmonyOS 7 沉浸光感，仅说明设计风格参考；界面为独立实现，未使用官方组件、代码、字体或主题包 |
| 字体 | 无打包，使用系统字体栈 | 合规：不分发字体文件 |

依据政策 2.2 与 1.1.2，以上名称与标识仅用于标识当前服务、浏览器环境或说明设计体系来源，已在三处声明：包内 `THIRD-PARTY-NOTICES.md`、设置页 `#themeNotice`（随当前选中风格常驻显示，含「不代表授权、认证、合作或背书」）、隐私政策与 README 的非关联声明。未声称与 Microsoft、Google、百度、Mozilla、华为、阿里巴巴、腾讯、字节跳动、哔哩哔哩等公司存在合作、赞助、授权或背书关系。

## 3. 与 Edge 商店政策的逐条对照

| 条款 | 要求 | 本项目状态 |
|---|---|---|
| 1.1.1 单一用途 | 功能聚焦、可概括 | ✅ 新标签页搜索 + 搜索辅助（Prism、快捷方式、翻译、Edge 商店工具） |
| 1.1.2 准确描述 | 不冒用他人名义，名称图标自有，不暗示背书 | ✅ 名称与 Prism 图标自有；商店描述逐项对应现有功能；第三方标识均有非关联声明 |
| 1.1.7 设置变更须披露 | 更改新标签页 / 搜索引擎须说明 | ✅ `chrome_url_overrides` 标准 API，listing 首屏即说明替换 Bing 搜索页 |
| 1.2 安全 / 最小权限 | 权限最小化、规则本地声明、无远程代码 | ✅ 见 §1；全部脚本随包分发，CSP 限制 `script-src 'self'` |
| 1.5.1 最小化收集 | 仅处理必要数据 | ✅ 无服务器、无统计、无广告、无遥测 |
| 1.5.2 隐私政策 | 提供并维护隐私政策 | ✅ `PRIVACY.md`（生效日期 2026-12-26）包含全部数据流与权限用途 |
| 1.5.3 第三方共享披露 | 披露数据接收方 | ✅ 隐私政策「数据流一览」逐项列出（含 TypeSafe / StartLux、Google / 百度联想） |
| 1.5.6 敏感信息 | 麦克风 / API Key 特别说明 | ✅ 语音仅在用户配置服务后启用，密钥仅存本机并说明明文存储风险 |
| 1.6 权限 | 只申请必要权限，不预留 | ✅ 8 权限与 9 主机权限均与功能对应；可选 `<all_urls>` 按域名询问 |
| 2.2 内容与商标 | 第三方内容原创或获授权；未授权加免责声明 | ✅ 全部 JS/CSS/HTML 原创；素材来源与免责声明见 §2 与 `THIRD-PARTY-NOTICES.md` |
| 2.8 禁止行为 | 不得绕过付费墙 / 登录限制；不得利用或欺骗 Microsoft 系统；不得协助盗版内容 | ✅ 无页面注入、无绕过限制或风控参数（夸克页面注入等已移除，详见 §4）；CRX 直链仅指向官方商店自身端点 |

## 4. 历史发现处置记录

- **4.1 语音搜索（原 P0，已处置）**：旧版使用 Bing 内部语音端点并伪装来源参数。现已完全删除；语音录音在本地完成，由用户自备 DeepSeek / OpenAI 密钥或自行导入的 ASR 服务配置调用公开接口；未配置时新标签页不显示麦克风入口。
- **4.2 翻译 `Origin` 头（原 P1，已澄清）**：`index-translate.bilibili.com` 是哔哩哔哩官方免费公开 API（Gateway 对浏览器扩展来源返回 412，官方建议本地代理且转发不带 `Origin`）。DNR 规则作用域限定为本扩展发起的 POST 与该域名，与官方路径等价。
- **4.3 夸克页面注入（原 P0，已移除）**：删除 `extsearch-boot.js`、`extsearch-main.js`；manifest 移除 `https://*.quark.cn/*` 的 content script 与 `web_accessible_resources`；删除设置页夸克专属卡片、`quarkNoLogin` 字段与相关代码；夸克仅保留为普通搜索引擎与联想来源。
- **4.4 测试回归锁**：`tests/prism-test.js` 含合规断言，保证 manifest 不再出现夸克 content script / `web_accessible_resources`，相关文件不存在，不出现 `quarkNoLogin`、`douyinNoLogin` 等单独开关。

## 5. 提交前检查

- [x] 包内文件与 `releases/unpacked/` 一致（49 个文件，manifest 2.0.0）
- [x] manifest 权限、主机权限与内容脚本与隐私政策 / 权限说明逐项一致（8 permissions / 9 host_permissions / 2 处内容脚本）
- [x] 隐私政策（2026-12-26）覆盖全部权限（含 privacy / proxy / identity）、内容脚本访问、极速验证与第三方数据流
- [x] 第三方声明随包分发，并同步覆盖 AI 服务商与搜索引擎图标来源
- [x] 清单描述与当前功能一致（无已移除功能，无「官方」「认证」等背书措辞）
- [x] 数据使用披露包含：身份验证信息（API Key）、个人身份信息（账号邮箱仅本地判空，不保存不上传）、网站内容
- [x] 自动化测试：`node tests/prism-test.js` 211 项通过（主线 / 仓库各一份）
- [x] 无远程代码、无 `eval` / `new Function` / 外部脚本；`importScripts('keys.js' / 'services.js' / 'dedupe.js')` 仅加载包内文件

## 6. 审计方法与复现

1. 枚举 `releases/unpacked/` 全部文件（49 个）与 `manifest.json`，逐字段核对权限、主机权限、内容脚本与 CSP。
2. 对包内 `.js/.html/.css/.json` 提取所有 `http(s)://` / `ws(s)://` 域名，与 §1 表逐项核对。
3. 扫描 `eval(` / `new Function` / `importScripts` / `document.write` / `srcdoc`：`importScripts` 只加载包内 `keys.js` / `services.js` / `dedupe.js`；`innerHTML` 均为内置常量或经 `textContent` 写入的数据。
4. 扫描 `quarkNoLogin` / `douyinNoLogin`：运行时代码、界面与包内文档零命中。
5. 对照 `docs/UI-BASELINE.md`、`PRIVACY.md`、`README.md` 与 `tests/prism-test.js` 交叉验证。
6. 运行 `node tests/prism-test.js`：211 项通过。
