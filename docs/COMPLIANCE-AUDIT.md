# 合规审计：第三方服务、素材与 Edge 商店规范

审计对象：Overseas 5.19.53（25 个文件的商店包）
审计日期：2026-12-09
政策依据：Developer policies for the Microsoft Edge Add-ons website（`learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies`）

## 0. 结论摘要

| 级别 | 事项 | 依据 | 处置 |
|---|---|---|---|
| **P0 阻断** | 夸克页面注入恢复被登录墙收回的搜索结果 | 政策 **2.8**：不得通过绕过登录限制提供对网站内容的未授权访问 | 提交前必须移除或改实现 |
| ~~P0~~ **已处置** | 语音搜索复用 Bing 内部语音端点 | 政策 2.8 | **v5.19.55 已改为用户自备 DeepSeek/OpenAI 密钥**：端点、伪装参数、假 key 全部删除，端点配置见 `voice.js`，密钥表见 `keys.js` |
| ~~P1 高~~ **已澄清** | 翻译请求移除 `Origin` 头（原记"以避开发送方风控"） | 政策 **2.8** | 2026-12-18 核实：该接口是哔哩哔哩官方免费公开 API（无需密钥、OpenAI 兼容），官方接入说明对浏览器插件建议经本地代理调用（转发不带 Origin）。已删除"规避风控"表述，改为如实说明，见 §4.2 |
| **P2 中** | Bing 商标、"Microsoft Bing" 名称、整页 Bing 复刻；四个第三方引擎标识 | 政策 **2.2**：第三方内容须原创或获授权；引用 Microsoft 商标须在必要范围且不得修改；**未获授权应加免责声明** | 加免责声明（本次已产出 `THIRD-PARTY-NOTICES.md`） |
| ~~P3 形式~~ **已处置** | 隐私政策联系方式（原为占位符） | 政策 **1.5.2**：须维护隐私政策 | 已改为 GitHub Issues 链接（`https://github.com/cutepanda-whyis/overseas`），隐私政策托管于仓库主页 |

**一句话结论：当前包不能提交。** 两条 P0 都属于政策明文禁止且处罚最重的那一类（2.8 明确写"可致扩展移除与账号暂停/终止"），不是审核概率问题。

**正面结论：本扩展不含任何第三方开源代码。** 无 `node_modules`、无 `package.json`、无 CDN 引用、无打包的第三方库；全部 JS/CSS 为手写。因此不存在 MIT/Apache/BSD 的署名义务需要履行——需要披露的只有**第三方服务**与**第三方商标**。

---

## 1. 第三方服务（运行时真实请求）

只统计打包内文件。`example.com`、`localhost`、`192.168.*` 等为实现中的回环判断或占位文本，非真实请求。

| 服务 | 域名 | 用途 | 触发条件 | 授权状态 |
|---|---|---|---|---|
| Microsoft Bing 搜索 | `cn.bing.com` `www.bing.com` `global.bing.com` | 搜索引擎跳转；Prism 内容脚本注入 | 搜索 / 打开 Bing 结果页 | 公开服务，受 Microsoft 服务协议约束 |
| Bing 联想 | `api.bing.com` | 联想词 | 输入时（选用 Bing 联想） | 同上（内部接口，见 §4 备注） |
| ~~Bing 语音识别~~ | —（已移除） | ~~语音搜索~~ | — | **v5.19.55 已改为用户自备服务**，见 §4.1 |
| Edge 加载项商店 | `microsoftedge.microsoft.com` `edge.microsoft.com` | 检查更新、构造 CRX 直链 | 打开商店页 / 点下载 | 公开站点，受 Microsoft 服务协议约束 |
| **哔哩哔哩 Index-Translate** | `index-translate.bilibili.com` | 多语言搜索翻译 | 开启"多语言搜索"并回车 | 官方免费公开 API（2026-10-04 开放，兼容 OpenAI、无需密钥）；移除 `Origin` 头见 §4.2 |
| 神马搜索 | `sugs.m.sm.cn` | 夸克联想 | 选用夸克联想 | 第三方内部接口，未获授权但仅发送关键词 |
| 腾讯 | `sor.html5.qq.com` `so.qq.com` | 元宝联想 / 搜索 | 选用元宝 | 同上 |
| 夸克 | `www.quark.cn` `*.quark.cn` | 搜索；结果页注入 | 选用夸克 / 打开夸克结果页 | ⚠️ 注入行为违反 2.8，见 §4.3 |
| 字节跳动 | `so.toutiao.com` `so.douyin.com` `search.douyin.com` | 头条 / AI抖音搜索与联想 | 选用对应引擎 | 第三方内部接口，仅发送关键词 |
| DeepSeek | `api.deepseek.com` | 模型调用、网页抓取 | 用户自配 Key | 用户与服务商之间的协议 |
| OpenAI | `api.openai.com` | 模型调用 | 用户自配 Key | 同上 |
| AnySearch | `api.anysearch.com` | 网页正文抓取 | 用户自配 Key | 同上 |
| 用户自定义端点 | 任意（`optional_host_permissions: <all_urls>`） | LM Studio / Ollama 等本地或自建服务 | 用户填写并授权 | 用户自负 |

**权限必要性说明（对应政策 1.6）**：`host_permissions` 八条与上表一一对应，无多余项；`optional_host_permissions: <all_urls>` 仅用于用户自填的模型端点，在保存时按具体域名单独询问，符合"不得为未来预留而申请"的要求。

**`declarativeNetRequest` 规则（对应政策 1.2）**：规则由 `newtab.js` 内 `chrome.declarativeNetRequest.updateDynamicRules()` 在本地生成，**没有远程导入**，符合"规则须在扩展内明确声明"。

---

## 2. 第三方素材与商标

| 素材 | 文件 / 位置 | 来源 | 权利状态 |
|---|---|---|---|
| Prism 标识（三层菱形） | `icons/prism-*.png`、各页内联 `MARK_SVG` | 项目自绘，数值定义在 `UI-BASELINE.md` §9 | 自有 |
| 夸克图标 | `icons/quark.svg` | 由官方 PNG 经 Unlimited-SVG 重绘 | ⚠️ 夸克（阿里巴巴）商标 |
| 元宝图标 | `icons/yuanbao.svg` | 同上 | ⚠️ 腾讯商标 |
| AI抖音图标 | `icons/douyin.svg` | 同上 | ⚠️ 字节跳动商标 |
| 头条搜索图标 | `icons/toutiao.svg` | 官方 favicon 位图描迹 | ⚠️ 字节跳动商标 |
| Bing "b" 标识 | `newtab.html` 内联 base64 SVG（244×358，5 个 path） | 取自 Bing 页面原样，**未修改** | ⚠️ Microsoft 商标 |
| 分类图标（globe/image/video/pin/cap/book/clip/music/user/news/article） | `engines.js` 的 `ICONS` | 项目手写路径 | 自有（简单几何，无版权性） |
| 字体 | 无打包；使用系统字体栈 | Windows / macOS / Linux 系统字体 | 合规：不打包、不分发 |

**政策 2.2 原文**：
> All content in your extension and associated metadata must be originally created by you or appropriately licensed from a rights holder… The content must reference Microsoft trademarks only to the extent necessary, and should not modify or alter the trademarks in any way. **If not created or appropriately licensed, a disclaimer should be added stating the same.**

据此：在"搜索引擎切换器/搜索框左侧显示当前引擎"这一必要范围内引用各服务标识，属于可接受的指代性使用；**但必须加免责声明**。这就是 `THIRD-PARTY-NOTICES.md` 的作用——它不是客套话，是政策要求的合规要件。

**同时注意 1.1.2**：
> Your extension may not use a name or icon similar to that of other extensions, must not reference other browsers, and **must not claim to represent a company… if you don't have permission to make that representation.**

扩展名 `Overseas`、图标 Prism 均为自有，未声称代表 Microsoft。但 listing 描述里"与 Windows、Edge 融为一体"这类表述容易被读成关联暗示，**建议改为描述视觉风格而非暗示关系**（如"沿用 Fluent 视觉语言"）。

---

## 3. 与 Edge 商店政策的逐条对照

| 条款 | 要求 | 本项目状态 |
|---|---|---|
| 1.1.1 单一用途 | 功能须聚焦 | ✅ 新标签页 + 搜索增强，可归为一个用途 |
| 1.1.2 准确描述 | 不得使用近似他人扩展的名称/图标；不得声称代表他人 | ⚠️ 名称图标自有；**描述措辞建议调整**（见 §2） |
| 1.1.7 设置变更须披露 | 改动新标签页/搜索引擎须在描述中说明，且用标准 API | ✅ `chrome_url_overrides` 标准 API，listing 已说明新标签页 |
| 1.2 安全 | 权限须全部声明且最小化；dNR 规则本地声明 | ✅ 权限与功能一一对应；dNR 规则本地生成 |
| 1.5.1 最小化收集 | 仅在必要时收集个人信息 | ✅ 无服务器、无统计、无遥测 |
| 1.5.2 隐私政策 | 须维护隐私政策 | ✅ 完整政策；联系方式已改为仓库 Issues；主页 https://github.com/cutepanda-whyis/overseas |
| 1.5.3 第三方共享 | 须披露共享对象 | ✅ 政策"数据流一览"表已逐项列明 |
| 1.5.6 高度敏感信息 | 麦克风/密钥须特别说明 | ✅ 语音、API Key 均已披露 |
| 1.6 权限 | 只申请必要权限，不得预留 | ✅ 见 §1 |
| 2.2 内容与商标 | 第三方内容须原创或授权；未授权加免责声明 | ⚠️ 需免责声明（本次已产出） |
| **2.8 禁止行为** | **不得绕过付费墙或登录限制提供未授权访问；不得利用/欺骗 Microsoft 系统** | ❌ **两处违反**（§4.1、§4.3） |
| 2.8 禁止行为 | 不得提供/鼓励未授权下载受版权内容 | ✅ CRX 直链指向官方商店自身产物，非第三方付费内容 |

---

## 3.5 自定义语音供应商（导入机制）的合规边界

语音支持两种传输：`multipart`（整段上传）与 `azure-ws`（Azure Speech 的 WebSocket 协议）。
两者都是**通用实现**，端点、凭据与查询参数全部来自配置。

- **包内只预置 DeepSeek 与 OpenAI** 两家公开服务。包内、文档、示例里**不得出现任何非公开端点**，
  也不得出现伪装来源用的参数（如自定义 `referer`）。
- 用户可导入自己的 JSON 配置（`voiceCustom`），**导入项不随包分发**。设置页明确提示
  "端点与请求参数由你填写，合规性自行确认"。
- 导入项只接受白名单字段（id/label/kind/endpoint/key/auth/params/language/format/model/maxBytes/maxMs），
  且不能覆盖内置项；`sanitize()` 会丢弃额外字段与非法值。
- **判断线**：通用能力合规（任何扩展都允许用户填自定义 API 端点，与 AI 配置的"任意 OpenAI 兼容地址"同理）；
  一旦把某个非公开端点写进内置配置或文档，就退回"内置违规实现"，风险等级回到 P0。

## 4. 三条需要处置的发现

### 4.1 语音搜索：复用 Bing 内部端点（P0）

```js
STT_URL = 'wss://<Bing 语音网关>/…/speech/recognition/interactive/cognitiveservices/v1'
+ '?clientbuild=…&referer=…&form=…'     // 三个参数用于冒充 Bing 网页端
+ '&Ocp-Apim-Subscription-Key=key'      // 字面量，不是有效密钥
```

> 完整地址与参数值不再记录——保留它们等于提供一份可直接复制的模板。

这是 Azure Speech 协议，但项目**没有 Azure 订阅**：`Subscription-Key` 写死成字面量 `key`，靠 `referer` 与 `clientbuild` 冒充 Bing 网页端。注释也写明"走 Bing 网页版搜索框麦克风同一接口…无需用户 API Key"。

性质：未经授权使用 Microsoft 计费服务，并对请求来源作不实陈述。政策 2.8 的措辞是：

> Extensions manipulating, cheating, or exploiting Microsoft systems, causing revenue loss… are **strictly prohibited**… **Non-compliance may result in extension removal and account suspension or termination.**

**处置（二选一）**
- 移除语音搜索功能；或
- 改为用户自备 Azure Speech 的 key 与区域，走公开的 Speech SDK，并在设置页说明（这会增加使用门槛，但合规）。

不建议保留现状：它不仅违反政策，还随时会因 Bing 改端点而失效。

### 4.2 翻译：移除 `Origin` 头（原记 P1，2026-12-18 复核澄清）

**原记录**：隐私政策第五节曾写"仅移除发往 `index-translate.bilibili.com` 的翻译请求中的 `Origin` 请求头，**以避开发送方风控**"，并把该接口记为"未公开的内部 API"。这句话在审核语境里等于自认规避技术措施。

**2026-12-18 复核事实**
- **该接口是哔哩哔哩官方开放的免费公网 API**：项目 `github.com/bilibili/Index-Translate` 的 README 写明
  2026-10-04 起"正式开放 35B-A3B 免费公网 API 接口（index-translate.bilibili.com/v1），完全兼容 OpenAI 规范"，
  Base URL `https://index-translate.bilibili.com/v1`，模型 `Index-Translate-35B-A3B`，**无需 API Key**。
- **官方文档正面处理了浏览器扩展的接入限制**：README 在「沉浸式翻译等浏览器插件配置」下说明
  "浏览器扩展受同源策略 (CORS) 与请求头限制……请在本地启动代理服务：`python inference/llm/call_api.py --serve`"；
  并提到"针对浏览器插件特有的跨域保护 (CORS)、WAF 协议头……官方提供零配置本地桥接代理"。
- **官方代理转发时不带 `Origin`**：`inference/llm/call_api.py` 的 `run_proxy_server` 向上游只发
  `Content-Type` 与 `User-Agent` 两个请求头。
- **实测（2026-12-18，curl）**：同一 POST，不带 `Origin` → 200；`Origin: chrome-extension://…` → 412；
  `Origin: https://index-translate.bilibili.com` / `https://www.bilibili.com` / `null` → 200；
  `OPTIONS` 预检带扩展 Origin → 412。即 412 来自网关对非 B 站 `Origin` 的拦截，不是登录、付费、配额或密钥校验。

**判断**
- 该接口没有任何访问控制（公开、免密钥、可直接 curl），不存在需要"绕过"的授权、付费或登录限制；
  `Origin` 是浏览器自动附加的头，不属于该 API 协议（OpenAI 兼容）的请求字段。
- 官方为浏览器插件提供的标准接入方式（本地代理）在效果上就是"上游请求不带 `Origin`"。
  扩展用 DNR 移除自己发往该接口的 `Origin`，与该官方路径等价，且作用域限定为
  `initiatorDomains = 本扩展 ID`、`requestMethods = POST`、`urlFilter = index-translate.bilibili.com`，
  不改请求体、不读响应。
- **结论**：不构成政策 2.8 的"未授权访问 / 规避技术措施"。**但文案必须去掉"规避风控/避开发送方风控"的说法**，
  改为如实陈述接口性质、网关行为与官方代理做法。

**已执行**
- `releases/1.0.0/store/privacy-policy.md` 第五节改为如实说明（接口公开免费、网关对扩展来源返回 412、
  官方建议本地代理且转发不带该头）。
- `releases/1.0.0/store/permission-justifications.md` 与 Partner Center 表单的 DNR 理由同步重写。
- `newtab.js` 注释与 412 失败提示改为"翻译服务暂时拒绝请求，请稍后重试 / 请重新加载扩展后重试"。

**残余风险**
- 该免费 API 未发布正式服务条款、SLA 与限流说明，网关策略或端点可能随时调整；若未来 B 站收紧来源校验，
  应改为本地代理或换用带公开条款的翻译服务。
- 本功能仅在用户开启"多语言搜索"并提交时触发一次请求。

### 4.3 夸克页面注入：绕过登录墙（P0）

`extsearch-main.js` 的行为：监听 `.pc-s-grid` 被移除，若判定为"受限收回"（出现登录弹窗 / `no-data-box` 含"请先登录"），把结果节点插回 DOM。

这正是政策 2.8 明令禁止的情形：

> Your extension must not provide **unauthorized access to website content, such as by circumventing paywalls or login restrictions**.

**处置**
- 移除该注入（保留"夸克免登录"开关将失去意义，应一并删除）；
- 或改为只做视觉整理（不恢复被收回的内容），但那与现有卖点不同，需重新定位。

**注意**：这是一项对外宣传过的功能（工具栏面板有开关、listing 提到"跳过登录"）。移除会改变产品能力，需你确认。

---

## 5. 提交前 checklist

- [ ] **（P0）** 移除或改造语音搜索的 Bing 内部端点调用
- [ ] **（P0）** 移除或改造夸克结果页注入（含面板开关与 listing 文案）
- [x] **（P1）** 处理翻译请求的 `Origin` 头问题，并从隐私政策里删掉"规避风控"表述（2026-12-18 核实后已改写）
- [ ] **（P2）** 将 `THIRD-PARTY-NOTICES.md` 纳入包；关于页加一行免责声明（可选）
- [ ] **（P2）** 调整 listing 描述中"与 Edge 融为一体"一类措辞
- [x] **（P3）** 隐私政策填入真实联系邮箱（两处）→ 改为 GitHub Issues 链接（2026-12-18）
- [ ] 复核 `permission-justifications.md` 与实际权限一致（目前一致）

---

## 6. 审计方法

- 域名：仅对打包清单内 17 个源文件做 `grep`，排除 `tests/`、`backups/`、`docs/` 中的测试用假域名
- 远程代码：扫描 `eval(` / `new Function` / `importScripts` / `document.write` / `srcdoc` —— **零命中**
- 依赖：确认无 `node_modules`、无 `package.json`、无 CDN `<script src>`
- 政策：抓取 `learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies` 原文，逐条比对（条款号见引用）
- 商标素材：逐个追溯 `icons/` 与内联 SVG 的来源与生成方式（见 §2）
- 字体：核对 `Segoe Fluent Icons` 官方 EULA 与 Font redistribution FAQ，结论为"不得打包分发"，项目未打包，合规
