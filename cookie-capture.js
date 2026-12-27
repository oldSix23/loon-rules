// 通用 Cookie 抓取（Loon http-request）
// 只本地剪贴板/日志/通知与持久化存储，不外发。cookie 是登录凭证，抓完请关闭插件、删除通知与日志。
(function () {
  try {
    var arg = typeof $argument !== "undefined" ? $argument : "";
    var domainsRaw = "";
    var forceRaw = null;
    if (arg && typeof arg === "object") {
      domainsRaw = arg.domains || "";
      if (typeof arg.force !== "undefined") forceRaw = arg.force;
    } else if (typeof arg === "string") {
      try {
        var parsed = JSON.parse(arg);
        domainsRaw = parsed.domains || "";
        if (typeof parsed.force !== "undefined") forceRaw = parsed.force;
      } catch (e) { domainsRaw = arg; }
    }
    // force 默认开：每次抓到都通知/复制，方便重抓；force=false/0/off 时恢复同值去重。
    var force = true;
    if (forceRaw !== null && typeof forceRaw !== "undefined" && forceRaw !== "") {
      force = !(forceRaw === false || forceRaw === 0 ||
        /^(false|0|off|no)$/i.test(String(forceRaw).trim()));
    }
    var patterns = String(domainsRaw || "*.gog.com")
      .split(/[,;\s]+/).map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    var url = ($request && $request.url) || "";
    var host = "";
    try { host = new URL(url).hostname.toLowerCase(); } catch (e) {}
    function matchHost(h) {
      return patterns.some(function (p) {
        if (p.indexOf("*.") === 0) { var suf = p.slice(2); return h === suf || h.endsWith("." + suf); }
        return h === p;
      });
    }
    if (!host || !matchHost(host)) { $done({}); return; }
    var headers = ($request && $request.headers) || {};
    var cookie = headers.Cookie || headers.cookie || "";
    if (!cookie) { $done({}); return; }
    var key = "cookie-capture:" + host;
    var prev = "";
    try { prev = $persistentStore.read(key) || ""; } catch (e) {}
    if (!force && prev === cookie) { $done({}); return; }
    // 频率限制：同域名 60 秒内只通知/写剪贴板一次，cookie 变化也受限，60 秒后下个请求再发。
    var tsKey = key + ":ts";
    var now = Date.now();
    var lastTs = 0;
    try { lastTs = parseInt($persistentStore.read(tsKey) || "0", 10) || 0; } catch (e) {}
    if (now - lastTs < 60000) { $done({}); return; }
    try { $persistentStore.write(String(now), tsKey); } catch (e) {}
    try { $persistentStore.write(cookie, key); } catch (e) {}

    // 脚本日志输出全文，通知复制不了时去日志里复制。
    try { console.log("[Cookie抓取] " + host + "\n" + cookie); } catch (e) {}

    // 尝试写入剪贴板，兼容不同客户端 API 形态，任一成功即停。
    var copied = false;
    var clipAttempts = [
      function () { if (typeof $clipboard !== "undefined" && $clipboard && typeof $clipboard.set === "function") { $clipboard.set(cookie); return true; } return false; },
      function () { if (typeof $clipboard !== "undefined" && $clipboard && typeof $clipboard.writeText === "function") { $clipboard.writeText(cookie); return true; } return false; },
      function () { if (typeof $clipboard !== "undefined" && $clipboard && typeof $clipboard.copy === "function") { $clipboard.copy(cookie); return true; } return false; },
      function () { if (typeof $clipboard !== "undefined" && typeof $clipboard === "function") { $clipboard(cookie); return true; } return false; },
      function () { if (typeof $pasteboard !== "undefined" && $pasteboard && typeof $pasteboard.set === "function") { $pasteboard.set(cookie); return true; } return false; },
      function () { if (typeof $pasteboard !== "undefined" && $pasteboard && typeof $pasteboard.writeText === "function") { $pasteboard.writeText(cookie); return true; } return false; },
      function () { if (typeof $utils !== "undefined" && $utils && typeof $utils.copy === "function") { $utils.copy(cookie); return true; } return false; },
      function () { if (typeof $utils !== "undefined" && $utils && $utils.clipboard && typeof $utils.clipboard.set === "function") { $utils.clipboard.set(cookie); return true; } return false; }
    ];
    for (var i = 0; i < clipAttempts.length && !copied; i++) {
      try { copied = !!clipAttempts[i](); } catch (e) { copied = false; }
    }

    $notification.post(
      "Cookie 已抓取：" + host,
      copied
        ? "已尝试复制到剪贴板，直接粘贴到目标 Secret；粘贴不到就去脚本日志复制全文。抓完删除通知/日志并关闭插件"
        : "剪贴板写入未成功，去脚本日志复制 cookie 全文，粘贴到目标 Secret 后删除通知/日志并关闭插件",
      cookie
    );
  } catch (e) {}
  $done({});
})();
