// X(Twitter)网页版放大字体 v3 - 17px 版
// 原理：新版手机网页版 x-web 里没有字体大小开关，
// 所以用 Clash 的 http-response 脚本，在 x.com 返回 HTML 文档时，
// 在 </head> 前注入一段 <style>，用 CSS 把推文区文字放大。
// CSS 一次注入后就留在页面里，后面滚动加载的新推文也会自动套用同一套规则，
// 不用每条推文都改。只改 HTML 文档，API 的 JSON、JS、CSS、图片原样放行。
// 想再大/再小，只改下面 SCALE 一个数：1.15 = 放大 15%，1.20 更大，1.25 更大。
// 注意：15px 是旧版网页版推文正文的长期默认值，未在 2026-11 新版 x-web 上实测验证；
// 这里是直接把正文强制写成 17px，不管原来是多少，装完都是 17px。

var TAG = "X网页版放大字体v3";
var SCALE = 1.15; // 放大倍数，改这里就行
var MAIN_PX = 17; // 推文正文目标字号 px（15px -> 17px）
var SUB_PX = 15;  // 名字、时间等次要文字目标字号 px

function main() {
  var url = "";
  try { url = $request.url || ""; } catch (e) {}
  // API / 静态资源不碰，只处理页面 HTML
  if (url.indexOf("/i/api/") !== -1 || url.indexOf("/api/") !== -1) { $done({}); return; }
  if (/\\.(js|css|json|png|jpg|jpeg|gif|webp|svg|ico|woff2?)(\\?|$)/i.test(url)) { $done({}); return; }

  var body = "";
  try { body = $response.body; } catch (e) { $done({}); return; }
  if (!body || body.indexOf("<html") === -1) { $done({}); return; }
  if (body.indexOf("x-font-enlarge") !== -1) { $done({}); return; }

  var css =
    "<style id=\"x-font-enlarge\">" +
    "html{-webkit-text-size-adjust:" + Math.round(SCALE * 100) + "%!important;text-size-adjust:" + Math.round(SCALE * 100) + "%!important}" +
    "article{font-size:" + SUB_PX + "px!important}" +
    "article div[dir=\"auto\"],article div[dir=\"ltr\"]{font-size:" + MAIN_PX + "px!important;line-height:1.55!important}" +
    "article div[data-testid=\"tweetText\"],article div[data-testid=\"tweetText\"] span{font-size:" + MAIN_PX + "px!important;line-height:1.55!important}" +
    "article span{font-size:" + SUB_PX + "px!important}" +
    "</style>";

  var out = body;
  var idx = body.toLowerCase().indexOf("</head>");
  if (idx !== -1) {
    out = body.slice(0, idx) + css + body.slice(idx);
  } else {
    var h = body.toLowerCase().indexOf("<head>");
    if (h !== -1) out = body.slice(0, h + 6) + css + body.slice(h + 6);
    else { $done({}); return; }
  }
  console.log(TAG + ": 已注入，SCALE=" + SCALE + " MAIN=" + MAIN_PX + "px");
  $done({ body: out });
}

try { main(); } catch (e) { console.log(TAG + ": 出错，原样放行 " + e); $done({}); }
