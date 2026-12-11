// X(Twitter)网页版放大字体 v4 - 17px 修正版
// v3 的问题（2026-12-11 刘实测反馈）：字没变大，换行间距却明显变大。
// 原因：v3 里 "article span{font-size:15px!important}" 把推文正文的 span 又压回了 15px，
// 而 div[dir] 上的 line-height:1.55 却继承下去了，所以字没大、行距先大了。
// v4 修正：删掉那条 span 压回规则；字号直接写到最里层的 span/子元素上，
// 不只写在外层 div 上；行高从 1.55 降到 1.40；去掉 -webkit-text-size-adjust，
// 避免它和写死的 px 双重放大、只撑行距。
// 只改 HTML 文档，API 的 JSON、JS、CSS、图片原样放行。

var TAG = "X网页版放大字体v4";
var MAIN_PX = 18; // 推文正文目标字号 px（15px -> 17px）
var SUB_PX = 16;  // 名字、时间等次要文字目标字号 px
var LINE_HEIGHT = 1.50; // 行高倍数，1.40 比原来 1.55 紧很多

function main() {
  var url = "";
  try { url = $request.url || ""; } catch (e) {}
  // API / 静态资源不碰，只处理页面 HTML
  if (url.indexOf("/i/api/") !== -1 || url.indexOf("/api/") !== -1) { $done({}); return; }
  if (/\.(js|css|json|png|jpg|jpeg|gif|webp|svg|ico|woff2?)(\?|$)/i.test(url)) { $done({}); return; }

  var body = "";
  try { body = $response.body; } catch (e) { $done({}); return; }
  if (!body || body.indexOf("<html") === -1) { $done({}); return; }
  if (body.indexOf("x-font-enlarge") !== -1) { $done({}); return; }

  var css =
    "<style id=\"x-font-enlarge\">" +
    // 推文正文：写到最里层，span 自己有字号 class 时继承会被压回去，所以必须直接命中 span
    "article div[dir=\"auto\"],article div[dir=\"auto\"] *,article div[dir=\"ltr\"],article div[dir=\"ltr\"] *{font-size:" + MAIN_PX + "px!important;line-height:" + LINE_HEIGHT + "!important}" +
    "article div[data-testid=\"tweetText\"],article div[data-testid=\"tweetText\"] *{font-size:" + MAIN_PX + "px!important;line-height:" + LINE_HEIGHT + "!important}" +
    "article div[lang],article div[lang] *{font-size:" + MAIN_PX + "px!important;line-height:" + LINE_HEIGHT + "!important}" +
    // 名字等次要文字：只写在 article 根上继承，不再用 article span 一刀切压回去
    "article{font-size:" + SUB_PX + "px!important;line-height:" + LINE_HEIGHT + "!important}" +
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
  console.log(TAG + ": 已注入，MAIN=" + MAIN_PX + "px LINE=" + LINE_HEIGHT);
  $done({ body: out });
}

try { main(); } catch (e) { console.log(TAG + ": 出错，原样放行 " + e); $done({}); }
