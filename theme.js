/* Overseas — 外观风格
 * 偏好（chrome.storage.local.appearanceConfig.theme）：
 *   'auto'（默认）—— 按当前浏览器自动匹配，映射见 AUTO_MATCH
 *   'fluent' / 'chrome' / 'acorn' / 'immersive' —— 手动指定
 * 可维护性：
 *   THEMES 是风格元数据的唯一来源（名称、说明、design、logo）；设置页「外观」的卡片由它生成。
 *   新增风格 = THEMES 加一项 + themes.css 写该 id 的令牌块与 .theme-preview-<id> 预览，
 *   需要参与自动匹配时在 AUTO_MATCH 加一行，无需改设置页 HTML。
 * 首帧：先按 localStorage（overseas.theme，存的是偏好）同步解析并设置 <html data-ui-theme>，
 *   避免闪回默认风格；再读存储校正，storage.onChanged 让已打开的扩展页面即时切换。
 *   写在 html 属性上的永远是具体风格 id，不写 'auto'。 */
(function () {
  'use strict';

  var KEY = 'appearanceConfig';
  var CACHE = 'overseas.theme';
  var AUTO = 'auto';
  var DEFAULT = AUTO;

  /* 风格对应的品牌标识（内联 SVG，随注册表走，不新增散落资源文件）。 */
  var LOGOS = {
    fluent: "<svg class=\"theme-logo-svg\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\"><path fill=\"#f1511b\" d=\"M121.666 121.666H0V0h121.666z\"/><path fill=\"#80cc28\" d=\"M256 121.666H134.335V0H256z\"/><path fill=\"#00adef\" d=\"M121.663 256.002H0V134.336h121.663z\"/><path fill=\"#fbbc09\" d=\"M256 256.002H134.335V134.336H256z\"/></svg>",
    chrome: "<svg class=\"theme-logo-svg\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 256\"><path fill=\"#fff\" d=\"M128.003 199.216c39.335 0 71.221-31.888 71.221-71.223S167.338 56.77 128.003 56.77S56.78 88.658 56.78 127.993s31.887 71.223 71.222 71.223\"/><path fill=\"#229342\" d=\"M35.89 92.997Q27.92 79.192 17.154 64.02a127.98 127.98 0 0 0 110.857 191.981q17.671-24.785 23.996-35.74q12.148-21.042 31.423-60.251v-.015a63.993 63.993 0 0 1-110.857.017Q46.395 111.19 35.89 92.998\"/><path fill=\"#fbc116\" d=\"M128.008 255.996A127.97 127.97 0 0 0 256 127.997A128 128 0 0 0 238.837 64q-36.372-3.585-53.686-3.585q-19.632 0-57.152 3.585l-.014.01a63.99 63.99 0 0 1 55.444 31.987a63.99 63.99 0 0 1-.001 64.01z\"/><path fill=\"#1a73e8\" d=\"M128.003 178.677c27.984 0 50.669-22.685 50.669-50.67s-22.685-50.67-50.67-50.67c-27.983 0-50.669 22.686-50.669 50.67s22.686 50.67 50.67 50.67\"/><path fill=\"#e33b2e\" d=\"M128.003 64.004H238.84a127.973 127.973 0 0 0-221.685.015l55.419 95.99l.015.008a63.993 63.993 0 0 1 55.415-96.014z\"/></svg>",
    acorn: "<svg class=\"theme-logo-svg\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 256 265\"><defs><radialGradient id=\"SVGyidrs6Xz\" cx=\"-7907.187\" cy=\"-8515.121\" r=\"80.797\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".129\" stop-color=\"#ffbd4f\"/><stop offset=\".186\" stop-color=\"#ffac31\"/><stop offset=\".247\" stop-color=\"#ff9d17\"/><stop offset=\".283\" stop-color=\"#ff980e\"/><stop offset=\".403\" stop-color=\"#ff563b\"/><stop offset=\".467\" stop-color=\"#ff3750\"/><stop offset=\".71\" stop-color=\"#f5156c\"/><stop offset=\".782\" stop-color=\"#eb0878\"/><stop offset=\".86\" stop-color=\"#e50080\"/></radialGradient><radialGradient id=\"SVG0IVpgbgM\" cx=\"-7936.711\" cy=\"-8482.089\" r=\"80.797\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".3\" stop-color=\"#960e18\"/><stop offset=\".351\" stop-color=\"#b11927\" stop-opacity=\".74\"/><stop offset=\".435\" stop-color=\"#db293d\" stop-opacity=\".343\"/><stop offset=\".497\" stop-color=\"#f5334b\" stop-opacity=\".094\"/><stop offset=\".53\" stop-color=\"#ff3750\" stop-opacity=\"0\"/></radialGradient><radialGradient id=\"SVG5bHMjbfc\" cx=\"-7926.97\" cy=\"-8533.457\" r=\"58.534\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".132\" stop-color=\"#fff44f\"/><stop offset=\".252\" stop-color=\"#ffdc3e\"/><stop offset=\".506\" stop-color=\"#ff9d12\"/><stop offset=\".526\" stop-color=\"#ff980e\"/></radialGradient><radialGradient id=\"SVGEHoaNdMW\" cx=\"-7945.648\" cy=\"-8460.984\" r=\"38.471\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".353\" stop-color=\"#3a8ee6\"/><stop offset=\".472\" stop-color=\"#5c79f0\"/><stop offset=\".669\" stop-color=\"#9059ff\"/><stop offset=\"1\" stop-color=\"#c139e6\"/></radialGradient><radialGradient id=\"SVG6OUB2b6N\" cx=\"-7935.62\" cy=\"-8491.546\" r=\"20.397\" gradientTransform=\"matrix(3.21411 -.77707 .90934 3.76302 33365.914 25904.014)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".206\" stop-color=\"#9059ff\" stop-opacity=\"0\"/><stop offset=\".278\" stop-color=\"#8c4ff3\" stop-opacity=\".064\"/><stop offset=\".747\" stop-color=\"#7716a8\" stop-opacity=\".45\"/><stop offset=\".975\" stop-color=\"#6e008b\" stop-opacity=\".6\"/></radialGradient><radialGradient id=\"SVGfyXvUXoB\" cx=\"-7937.731\" cy=\"-8518.427\" r=\"27.676\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#ffe226\"/><stop offset=\".121\" stop-color=\"#ffdb27\"/><stop offset=\".295\" stop-color=\"#ffc82a\"/><stop offset=\".502\" stop-color=\"#ffa930\"/><stop offset=\".732\" stop-color=\"#ff7e37\"/><stop offset=\".792\" stop-color=\"#ff7139\"/></radialGradient><radialGradient id=\"SVGT2ddtPSF\" cx=\"-7915.977\" cy=\"-8535.981\" r=\"118.081\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".113\" stop-color=\"#fff44f\"/><stop offset=\".456\" stop-color=\"#ff980e\"/><stop offset=\".622\" stop-color=\"#ff5634\"/><stop offset=\".716\" stop-color=\"#ff3647\"/><stop offset=\".904\" stop-color=\"#e31587\"/></radialGradient><radialGradient id=\"SVGH7WrGcHb\" cx=\"-7927.165\" cy=\"-8522.859\" r=\"86.499\" gradientTransform=\"matrix(.3472 3.29017 -2.15928 .22816 -15491.597 28008.376)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#fff44f\"/><stop offset=\".06\" stop-color=\"#ffe847\"/><stop offset=\".168\" stop-color=\"#ffc830\"/><stop offset=\".304\" stop-color=\"#ff980e\"/><stop offset=\".356\" stop-color=\"#ff8b16\"/><stop offset=\".455\" stop-color=\"#ff672a\"/><stop offset=\".57\" stop-color=\"#ff3647\"/><stop offset=\".737\" stop-color=\"#e31587\"/></radialGradient><radialGradient id=\"SVGLGsqnb9u\" cx=\"-7938.383\" cy=\"-8508.176\" r=\"73.72\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".137\" stop-color=\"#fff44f\"/><stop offset=\".48\" stop-color=\"#ff980e\"/><stop offset=\".592\" stop-color=\"#ff5634\"/><stop offset=\".655\" stop-color=\"#ff3647\"/><stop offset=\".904\" stop-color=\"#e31587\"/></radialGradient><radialGradient id=\"SVGYSHzlc1q\" cx=\"-7918.923\" cy=\"-8503.861\" r=\"80.686\" gradientTransform=\"translate(26367.938 28186.305)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".094\" stop-color=\"#fff44f\"/><stop offset=\".231\" stop-color=\"#ffe141\"/><stop offset=\".509\" stop-color=\"#ffaf1e\"/><stop offset=\".626\" stop-color=\"#ff980e\"/></radialGradient><linearGradient id=\"SVGyUi6ncnI\" x1=\"70.786\" x2=\"6.447\" y1=\"12.393\" y2=\"74.468\" gradientTransform=\"translate(-2.999 -.01)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".048\" stop-color=\"#fff44f\"/><stop offset=\".111\" stop-color=\"#ffe847\"/><stop offset=\".225\" stop-color=\"#ffc830\"/><stop offset=\".368\" stop-color=\"#ff980e\"/><stop offset=\".401\" stop-color=\"#ff8b16\"/><stop offset=\".462\" stop-color=\"#ff672a\"/><stop offset=\".534\" stop-color=\"#ff3647\"/><stop offset=\".705\" stop-color=\"#e31587\"/></linearGradient><linearGradient id=\"SVG1UrWScUt\" x1=\"70.013\" x2=\"15.267\" y1=\"12.061\" y2=\"66.806\" gradientTransform=\"translate(-2.999 -.01)scale(3.3067)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".167\" stop-color=\"#fff44f\" stop-opacity=\".8\"/><stop offset=\".266\" stop-color=\"#fff44f\" stop-opacity=\".634\"/><stop offset=\".489\" stop-color=\"#fff44f\" stop-opacity=\".217\"/><stop offset=\".6\" stop-color=\"#fff44f\" stop-opacity=\"0\"/></linearGradient></defs><path fill=\"url(#SVGyUi6ncnI)\" d=\"M248.033 88.713c-5.569-13.399-16.864-27.866-25.71-32.439a133.2 133.2 0 0 1 12.979 38.9l.023.215c-14.49-36.126-39.062-50.692-59.13-82.41a155 155 0 0 1-3.019-4.907a41 41 0 0 1-1.412-2.645a23.3 23.3 0 0 1-1.912-5.076a.33.33 0 0 0-.291-.331a.5.5 0 0 0-.241 0c-.016 0-.043.03-.063.037s-.063.036-.092.049l.049-.086c-32.19 18.849-43.113 53.741-44.118 71.194a64.1 64.1 0 0 0-35.269 13.593a38 38 0 0 0-3.307-2.506a59.4 59.4 0 0 1-.36-31.324a94.9 94.9 0 0 0-30.848 23.841h-.06c-5.079-6.438-4.722-27.667-4.431-32.102a23 23 0 0 0-4.279 2.272a93.4 93.4 0 0 0-12.526 10.73a112 112 0 0 0-11.98 14.375v.019v-.023A108.3 108.3 0 0 0 4.841 108.92l-.171.846a204 204 0 0 0-1.26 8.003c0 .096-.02.185-.03.281a122 122 0 0 0-2.08 17.667v.662c.086 98.661 106.944 160.23 192.344 110.825a128.17 128.17 0 0 0 62.12-89.153c.215-1.653.39-3.29.582-4.96a131.8 131.8 0 0 0-8.313-64.378M100.322 189.031c.599.288 1.161.599 1.776.873l.089.057a69 69 0 0 1-1.865-.93m135.013-93.612v-.123l.023.136z\"/><path fill=\"url(#SVGyidrs6Xz)\" d=\"M248.033 88.713c-5.569-13.399-16.864-27.866-25.71-32.439a133.2 133.2 0 0 1 12.979 38.9v.122l.023.136a116.07 116.07 0 0 1-3.988 86.497c-14.688 31.516-50.242 63.819-105.894 62.248c-60.132-1.703-113.089-46.323-122.989-104.766c-1.802-9.216 0-13.888.906-21.378a95.4 95.4 0 0 0-2.06 17.684v.662c.086 98.661 106.944 160.23 192.344 110.825a128.17 128.17 0 0 0 62.12-89.153c.215-1.653.39-3.29.582-4.96a131.8 131.8 0 0 0-8.313-64.378\"/><path fill=\"url(#SVG0IVpgbgM)\" d=\"M248.033 88.713c-5.569-13.399-16.864-27.866-25.71-32.439a133.2 133.2 0 0 1 12.979 38.9v.122l.023.136a116.07 116.07 0 0 1-3.988 86.497c-14.688 31.516-50.242 63.819-105.894 62.248c-60.132-1.703-113.089-46.323-122.989-104.766c-1.802-9.216 0-13.888.906-21.378a95.4 95.4 0 0 0-2.06 17.684v.662c.086 98.661 106.944 160.23 192.344 110.825a128.17 128.17 0 0 0 62.12-89.153c.215-1.653.39-3.29.582-4.96a131.8 131.8 0 0 0-8.313-64.378\"/><path fill=\"url(#SVG5bHMjbfc)\" d=\"M185.754 103.778c.278.195.536.39.797.585a69.8 69.8 0 0 0-11.904-15.525C134.815 48.999 164.208 2.457 169.165.093l.049-.073c-32.19 18.849-43.113 53.741-44.118 71.194c1.495-.103 2.976-.229 4.504-.229a64.68 64.68 0 0 1 56.154 32.793\"/><path fill=\"url(#SVGEHoaNdMW)\" d=\"M129.683 111.734c-.212 3.188-11.475 14.182-15.413 14.182c-36.443 0-42.359 22.046-42.359 22.046c1.614 18.564 14.55 33.854 30.187 41.942c.714.371 1.439.705 2.163 1.032a71 71 0 0 0 3.763 1.541a57 57 0 0 0 16.675 3.217c63.876 2.996 76.25-76.384 30.154-99.419a44.24 44.24 0 0 1 30.901 7.503A64.68 64.68 0 0 0 129.6 70.985c-1.521 0-3.009.126-4.504.229a64.1 64.1 0 0 0-35.269 13.593c1.954 1.654 4.16 3.863 8.806 8.442c8.696 8.568 31 17.443 31.05 18.485\"/><path fill=\"url(#SVG6OUB2b6N)\" d=\"M129.683 111.734c-.212 3.188-11.475 14.182-15.413 14.182c-36.443 0-42.359 22.046-42.359 22.046c1.614 18.564 14.55 33.854 30.187 41.942c.714.371 1.439.705 2.163 1.032a71 71 0 0 0 3.763 1.541a57 57 0 0 0 16.675 3.217c63.876 2.996 76.25-76.384 30.154-99.419a44.24 44.24 0 0 1 30.901 7.503A64.68 64.68 0 0 0 129.6 70.985c-1.521 0-3.009.126-4.504.229a64.1 64.1 0 0 0-35.269 13.593c1.954 1.654 4.16 3.863 8.806 8.442c8.696 8.568 31 17.443 31.05 18.485\"/><path fill=\"url(#SVGfyXvUXoB)\" d=\"M83.852 80.545a82 82 0 0 1 2.645 1.756a59.4 59.4 0 0 1-.36-31.324a94.9 94.9 0 0 0-30.849 23.841c.625-.017 19.216-.351 28.564 5.727\"/><path fill=\"url(#SVGT2ddtPSF)\" d=\"M2.471 139.411c9.89 58.443 62.857 103.063 122.989 104.766c55.652 1.574 91.205-30.732 105.894-62.248a116.07 116.07 0 0 0 3.988-86.497v-.122c0-.096-.02-.153 0-.123l.023.215c4.547 29.684-10.552 58.443-34.155 77.889l-.073.166c-45.989 37.455-90.002 22.598-98.91 16.533a65 65 0 0 1-1.865-.929c-26.814-12.817-37.891-37.247-35.517-58.198a32.91 32.91 0 0 1-30.359-19.096a48.34 48.34 0 0 1 47.117-1.891a63.82 63.82 0 0 0 48.119 1.891c-.049-1.042-22.353-9.92-31.05-18.484c-4.646-4.58-6.851-6.786-8.805-8.442a38 38 0 0 0-3.307-2.507c-.761-.519-1.617-1.081-2.645-1.756c-9.348-6.078-27.939-5.744-28.554-5.727h-.059c-5.079-6.438-4.722-27.667-4.431-32.101a23 23 0 0 0-4.279 2.271a93.4 93.4 0 0 0-12.526 10.73a112 112 0 0 0-12.03 14.342v.019v-.023A108.3 108.3 0 0 0 4.841 108.92c-.062.261-4.616 20.167-2.37 30.491\"/><path fill=\"url(#SVGH7WrGcHb)\" d=\"M174.654 88.838a69.8 69.8 0 0 1 11.904 15.542a27 27 0 0 1 1.921 1.574c29.056 26.784 13.832 64.646 12.698 67.341c23.603-19.447 38.688-48.205 34.155-77.89c-14.497-36.142-39.069-50.708-59.137-82.426a155 155 0 0 1-3.019-4.907a41 41 0 0 1-1.412-2.645a23.3 23.3 0 0 1-1.912-5.076a.33.33 0 0 0-.291-.331a.5.5 0 0 0-.241 0c-.016 0-.043.03-.063.037s-.063.036-.092.049c-4.957 2.351-34.35 48.893 5.489 88.732\"/><path fill=\"url(#SVGLGsqnb9u)\" d=\"M188.459 105.937a27 27 0 0 0-1.921-1.574c-.261-.195-.519-.39-.797-.585a44.24 44.24 0 0 0-30.901-7.503c46.095 23.048 33.728 102.415-30.154 99.419a57 57 0 0 1-16.675-3.217a67 67 0 0 1-3.763-1.541c-.725-.331-1.449-.661-2.163-1.032l.089.057c8.908 6.081 52.907 20.938 98.91-16.534l.073-.165c1.147-2.679 16.371-40.55-12.698-67.325\"/><path fill=\"url(#SVGYSHzlc1q)\" d=\"M71.911 147.962s5.916-22.046 42.359-22.046c3.938 0 15.211-10.994 15.413-14.182a63.82 63.82 0 0 1-48.119-1.892a48.34 48.34 0 0 0-47.118 1.892a32.91 32.91 0 0 0 30.359 19.096c-2.374 20.955 8.703 45.385 35.517 58.198c.599.288 1.161.599 1.776.873c-15.65-8.085-28.573-23.375-30.187-41.939\"/><path fill=\"url(#SVG1UrWScUt)\" d=\"M248.033 88.713c-5.569-13.399-16.864-27.866-25.71-32.439a133.2 133.2 0 0 1 12.979 38.9l.023.215c-14.49-36.126-39.062-50.692-59.13-82.41a155 155 0 0 1-3.019-4.907a41 41 0 0 1-1.412-2.645a23.3 23.3 0 0 1-1.912-5.076a.33.33 0 0 0-.291-.331a.5.5 0 0 0-.241 0c-.016 0-.043.03-.063.037s-.063.036-.092.049l.049-.086c-32.19 18.849-43.113 53.741-44.118 71.194c1.495-.103 2.976-.229 4.504-.229a64.68 64.68 0 0 1 56.154 32.793a44.24 44.24 0 0 0-30.901-7.503c46.096 23.048 33.729 102.415-30.154 99.419a57 57 0 0 1-16.675-3.217a67 67 0 0 1-3.763-1.541c-.724-.331-1.449-.661-2.163-1.032l.089.057a69 69 0 0 1-1.865-.93c.599.288 1.161.599 1.776.873c-15.65-8.088-28.573-23.378-30.187-41.942c0 0 5.916-22.046 42.359-22.046c3.938 0 15.211-10.994 15.413-14.182c-.05-1.042-22.354-9.92-31.05-18.485c-4.646-4.579-6.852-6.785-8.806-8.442a38 38 0 0 0-3.307-2.506a59.4 59.4 0 0 1-.36-31.324a94.9 94.9 0 0 0-30.848 23.841h-.06c-5.079-6.438-4.722-27.667-4.431-32.102a23 23 0 0 0-4.279 2.272a93.4 93.4 0 0 0-12.526 10.73a112 112 0 0 0-11.98 14.375v.019v-.023A108.3 108.3 0 0 0 4.841 108.92l-.171.846c-.242 1.128-1.323 6.855-1.479 8.085c0 .093 0-.096 0 0A149 149 0 0 0 1.3 135.717v.662c.086 98.661 106.944 160.23 192.344 110.825a128.17 128.17 0 0 0 62.12-89.153c.215-1.653.39-3.29.582-4.96a131.8 131.8 0 0 0-8.313-64.378m-12.715 6.583l.024.136z\"/></svg>",
    immersive: "<svg class=\"theme-logo-svg\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path fill=\"#CF0A2C\" d=\"M3.67 6.14S1.82 7.91 1.72 9.78v.35c.08 1.51 1.22 2.4 1.22 2.4c1.83 1.79 6.26 4.04 7.3 4.55c0 0 .06.03.1-.01l.02-.04v-.04C7.52 10.8 3.67 6.14 3.67 6.14M9.65 18.6c-.02-.08-.1-.08-.1-.08l-7.38.26c.8 1.43 2.15 2.53 3.56 2.2c.96-.25 3.16-1.78 3.88-2.3c.06-.05.04-.09.04-.09zm.08-.78C6.49 15.63.21 12.28.21 12.28c-.15.46-.2.9-.21 1.3v.07c0 1.07.4 1.82.4 1.82c.8 1.69 2.34 2.2 2.34 2.2c.7.3 1.4.31 1.4.31c.12.02 4.4 0 5.54 0c.05 0 .08-.05.08-.05v-.06c0-.03-.03-.05-.03-.05M9.06 3.19a3.42 3.42 0 0 0-2.57 3.15v.41c.03.6.16 1.05.16 1.05c.66 2.9 3.86 7.65 4.55 8.65c.05.05.1.03.1.03a.1.1 0 0 0 .06-.1c1.06-10.6-1.11-13.42-1.11-13.42c-.32.02-1.19.23-1.19.23m8.299 2.27s-.49-1.8-2.44-2.28c0 0-.57-.14-1.17-.22c0 0-2.18 2.81-1.12 13.43c.01.07.06.08.06.08c.07.03.1-.03.1-.03c.72-1.03 3.9-5.76 4.55-8.64c0 0 .36-1.4.02-2.34m-2.92 13.07s-.07 0-.09.05c0 0-.01.07.03.1c.7.51 2.85 2 3.88 2.3c0 0 .16.05.43.06h.14c.69-.02 1.9-.37 3-2.26l-7.4-.25zm7.83-8.41c.14-2.06-1.94-3.97-1.94-3.98c0 0-3.85 4.66-6.67 10.8c0 0-.03.08.02.13l.04.01h.06c1.06-.53 5.46-2.77 7.28-4.54c0 0 1.15-.93 1.21-2.42m1.52 2.14s-6.28 3.37-9.52 5.55c0 0-.05.04-.03.11c0 0 .03.06.07.06c1.16 0 5.56 0 5.67-.02c0 0 .57-.02 1.27-.29c0 0 1.56-.5 2.37-2.27c0 0 .73-1.45.17-3.14\"/></svg>",
  };

  /* 风格元数据统一放这里：desc 是上方简单介绍，design 用于下方「依据 …」，brand 是署名品牌色（纯色或渐变），
     有 logo 的风格在底部渲染 Logo + 说明；design 全名含「设计 / Design」时不再追加「设计语言」。 */
  var THEMES = [
    { id: 'fluent', name: 'Fluent', desc: 'Mica 材质、圆角与强调色。',
      design: 'Microsoft Fluent 2', brand: '#0078D4', logo: LOGOS.fluent },
    { id: 'chrome', name: 'Chrome', desc: 'Material You 配色、圆角与胶囊控件。',
      design: 'Material Design 3',
      brand: 'linear-gradient(90deg, #4285F4 0%, #A142F4 30%, #EA4335 56%, #F9AB00 78%, #34A853 100%)',
      logo: LOGOS.chrome },
    { id: 'acorn', name: 'Acorn', desc: '暖光渐变、圆角与烟紫配色。',
      design: 'Firefox Project Nova', brand: '#7844F0', logo: LOGOS.acorn },
    { id: 'immersive', name: 'Immersive Live', desc: '通透材质、光晕与悬浮组件。',
      design: 'HarmonyOS 7 沉浸光感', brand: '#CF0A2C', logo: LOGOS.immersive }
  ];
  var AUTO_ENTRY = {
    id: AUTO,
    name: 'Auto',
    desc: '依据浏览器特征自动匹配。'
  };
  var OPTIONS = [AUTO_ENTRY].concat(THEMES);
  var IDS = THEMES.map(function (t) { return t.id; });
  var PREFERENCES = OPTIONS.map(function (t) { return t.id; });

  // 浏览器引擎 → 风格。Gecko 映射留给将来的 Firefox 版本，当前扩展只发行 Chromium 版，界面上不显示。
  var AUTO_MATCH = { edge: 'fluent', blink: 'chrome', gecko: 'acorn', harmony: 'immersive', ladybird: 'fluent' };
  var AUTO_FALLBACK = 'fluent';

  function hasTheme(id) {
    return IDS.indexOf(id) >= 0;
  }

  function normalize(value) {
    return PREFERENCES.indexOf(value) >= 0 ? value : DEFAULT;
  }

  function entry(value) {
    for (var i = 0; i < OPTIONS.length; i++) {
      if (OPTIONS[i].id === value) return OPTIONS[i];
    }
    return null;
  }

  function themeName(value) {
    var e = entry(value);
    return e ? e.name : '';
  }

  /* design 全名本身含「设计 / Design」时不再追加「设计语言」；中文名后直接接，英文名后留空格。 */
  function designSuffix(design) {
    var s = String(design || '');
    if (/设计|design/i.test(s)) return '';
    return /[A-Za-z0-9]$/.test(s) ? ' 设计语言' : '设计语言';
  }

  function readUA() {
    try {
      return (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    } catch (e) {
      return '';
    }
  }

  function readBrands() {
    try {
      var list = typeof navigator !== 'undefined' && navigator.userAgentData && navigator.userAgentData.brands;
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  // 参数仅用于测试注入；不传时读取当前浏览器环境。
  // 顺序：Ladybird 先判（独立引擎 LibWeb，UA 同时带 AppleWebKit 与 Chrome/ 兼容串）；Gecko 次之
  // （Firefox 的 UA 同时带 Gecko/）；华为鸿蒙浏览器要在通用 Blink 之前判，因为它的 UA 同时含 Chrome/ 与
  // HuaweiBrowser/、ArkWeb/、HarmonyOS；再看 Edge；其余 Chromium 归 blink。
  function detectEngine(ua, brands) {
    var s = ua === undefined ? readUA() : String(ua || '');
    var b = brands === undefined ? readBrands() : (brands || []);
    if (/Ladybird\//i.test(s)) return 'ladybird';
    if (/Firefox\/|Gecko\//.test(s) && !/Chrome\/|Chromium\/|Edg\//.test(s)) return 'gecko';
    var harmonyUA = /HuaweiBrowser\/|ArkWeb\/|HarmonyOS|OpenHarmony/i.test(s);
    var harmonyBrand = false;
    var edgeBrand = false;
    var anyBrand = false;
    for (var i = 0; i < b.length; i++) {
      var name = (b[i] && b[i].brand) || '';
      if (/Huawei|Harmony/i.test(name)) harmonyBrand = true;
      if (/Microsoft Edge/i.test(name)) edgeBrand = true;
      if (name) anyBrand = true;
    }
    if (harmonyUA || harmonyBrand) return 'harmony';
    if (/\bEdg\//.test(s) || edgeBrand) return 'edge';
    if (/Chrome\/|Chromium\//.test(s) || anyBrand) return 'blink';
    return 'unknown';
  }

  function resolve(value) {
    var pref = normalize(value);
    if (pref !== AUTO) return pref;
    var hit = AUTO_MATCH[detectEngine()];
    return hit && hasTheme(hit) ? hit : AUTO_FALLBACK;
  }

  function current() {
    try {
      return normalize(localStorage.getItem(CACHE));
    } catch (e) {
      return DEFAULT;
    }
  }

  function apply(value) {
    var pref = normalize(value);
    var id = resolve(pref);
    document.documentElement.setAttribute('data-ui-theme', id);
    try { localStorage.setItem(CACHE, pref); } catch (e) {}
    return id;
  }

  // 首帧前先按缓存设置，避免先以默认风格绘制再跳到所选风格
  apply(current());

  try {
    chrome.storage.local.get(KEY, function (res) {
      void chrome.runtime.lastError;
      apply(res && res[KEY] && res[KEY].theme);
    });
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'local' || !changes[KEY]) return;
      var next = changes[KEY].newValue;
      apply(next && next.theme);
    });
  } catch (e) {}

  window.OverseasTheme = {
    AUTO: AUTO,
    DEFAULT: DEFAULT,
    THEMES: THEMES,
    AUTO_ENTRY: AUTO_ENTRY,
    OPTIONS: OPTIONS,
    IDS: IDS,
    PREFERENCES: PREFERENCES,
    AUTO_MATCH: AUTO_MATCH,
    AUTO_FALLBACK: AUTO_FALLBACK,
    normalize: normalize,
    resolve: resolve,
    detectEngine: detectEngine,
    themeName: themeName,
    designSuffix: designSuffix,
    current: current,
    apply: apply
  };
})();
