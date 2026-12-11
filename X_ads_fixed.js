// X(Twitter)网页版去广告 v2
// 针对 2026-11 新版 x-web：旧脚本只认 GraphQL HomeTimeline/HomeLatestTimeline，
// 但新版首页已不再提供 HomeTimeline 这个 operation，首页走的是老 v2 REST
// GET /i/api/2/timeline/home.json（{ globalObjects, timeline.instructions }），
// 搜索改叫 SearchByRawQuery，个人页改叫 UserOriginalsTimeline。
// 所以旧脚本根本触发不到，广告就回来了。
// 本脚本不写死固定路径，递归扫所有 entries 数组，兼容 GraphQL 和 REST 两种结构。
// 只删广告条目：entryId 含 promoted、带 promotedMetadata、Carousel 广告轮播、
// 或 REST 里 globalObjects.tweets 对应推文带 promoted 标记。
// 光标（cursor-top/bottom）和正常推文不动；没删到任何东西时原样放行，不改 body。

var TAG = "X网页版去广告v2";

function isCursor(id) {
  return id.indexOf("cursor-") === 0;
}

// 在对象里递归找指定 key（不进 full_text/text 字符串值，只查 key 名），防误伤正文提到 promoted 的正常推文
function hasKey(obj, keys, depth) {
  if (!obj || typeof obj !== "object" || depth > 6) return false;
  for (var k in obj) {
    if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
    if (keys.indexOf(k) !== -1) return true;
    if (k === "full_text" || k === "text" || k === "description" || k === "items") continue;
    var v = obj[k];
    if (v && typeof v === "object" && hasKey(v, keys, depth + 1)) return true;
  }
  return false;
}

function getTweetId(entry) {
  try {
    var c = entry.content || {};
    // REST v2: content.item.content.tweet.id
    if (c.item && c.item.content && c.item.content.tweet && c.item.content.tweet.id) {
      return String(c.item.content.tweet.id);
    }
    // GraphQL: content.itemContent.tweet_results.result.rest_id / legacy.id_str
    var ic = c.itemContent;
    if (ic && ic.tweet_results && ic.tweet_results.result) {
      var r = ic.tweet_results.result;
      if (r.rest_id) return String(r.rest_id);
      if (r.legacy && r.legacy.id_str) return String(r.legacy.id_str);
    }
  } catch (e) {}
  return null;
}

function isPromotedTweetInGlobalObjects(entry, root) {
  if (!root || !root.globalObjects || !root.globalObjects.tweets) return false;
  var id = getTweetId(entry);
  if (!id) return false;
  var t = root.globalObjects.tweets[id];
  if (!t || typeof t !== "object") return false;
  if (t.promoted_metadata || t.promoted_content || t.promoted === true || t.is_promoted === true) return true;
  if (t.legacy && (t.legacy.promoted_metadata || t.legacy.promoted_content)) return true;
  return false;
}

// 返回 true=删掉整条，false=保留；items 被部分过滤时就地改写
function isPromoted(entry, root, stats) {
  if (!entry || typeof entry !== "object") return false;
  var id = String(entry.entryId || entry.entry_id || "").toLowerCase();
  if (isCursor(id)) return false;
  if (id.indexOf("promoted") !== -1) { stats.byId++; return true; }

  var content = entry.content && typeof entry.content === "object" ? entry.content : {};
  if (content.displayType === "Carousel") { stats.carousel++; return true; }
  if (content.itemContent && content.itemContent.promotedMetadata) { stats.byMeta++; return true; }
  if (hasKey(content, ["promotedMetadata", "promoted_metadata", "promoted_content"], 0)) { stats.byMeta++; return true; }
  if (isPromotedTweetInGlobalObjects(entry, root)) { stats.byGlobal++; return true; }

  // 模块里的子项：只删带广告标记的子项，删空了才删整个模块
  if (Array.isArray(content.items)) {
    var kept = [];
    for (var i = 0; i < content.items.length; i++) {
      var item = content.items[i];
      var inner = (item && item.item && item.item.itemContent) || (item && item.itemContent) || item;
      var itemId = String((item && item.entryId) || "").toLowerCase();
      if (itemId.indexOf("promoted") !== -1 || (inner && inner.promotedMetadata) || hasKey(inner, ["promotedMetadata"], 0)) {
        stats.byModuleItem++;
      } else {
        kept.push(item);
      }
    }
    if (kept.length !== content.items.length) {
      if (kept.length === 0) return true;
      content.items = kept;
      stats.changed++;
    }
  }
  return false;
}

function walk(node, root, stats, depth) {
  if (!node || typeof node !== "object" || depth > 12) return;
  if (Array.isArray(node)) {
    for (var i = 0; i < node.length; i++) walk(node[i], root, stats, depth + 1);
    return;
  }
  for (var k in node) {
    if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
    var v = node[k];
    if (k === "entries" && Array.isArray(v)) {
      var kept = [];
      for (var j = 0; j < v.length; j++) {
        stats.total++;
        if (isPromoted(v[j], root, stats)) stats.removed++;
        else kept.push(v[j]);
      }
      node[k] = kept;
    } else if (k !== "entry") {
      walk(v, root, stats, depth + 1);
    }
  }
}

function main() {
  var body = "";
  try { body = $response.body; } catch (e) { $done({}); return; }
  if (!body) { $done({}); return; }
  var data;
  try { data = JSON.parse(body); } catch (e) { $done({}); return; }
  var stats = { total: 0, removed: 0, changed: 0, byId: 0, byMeta: 0, byGlobal: 0, carousel: 0, byModuleItem: 0 };
  try { walk(data, data, stats, 0); } catch (e) { console.log(TAG + ": walk 出错，原样放行 " + e); $done({}); return; }
  console.log(TAG + ": entries " + stats.total + " removed " + stats.removed +
    " (byId " + stats.byId + " byMeta " + stats.byMeta + " byGlobal " + stats.byGlobal +
    " carousel " + stats.carousel + " moduleItems " + stats.byModuleItem + ")");
  if (stats.removed === 0 && stats.changed === 0) { $done({}); return; }
  $done({ body: JSON.stringify(data) });
}

try { main(); } catch (e) { console.log(TAG + ": 出错，原样放行 " + e); $done({}); }
