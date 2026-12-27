// 通用 Cookie 抓取（Loon http-request）
// 只本地通知与持久化存储，不外发。cookie 是登录凭证，抓完请关闭插件并删除通知。
(function () {
  try {
    var arg = typeof $argument !== "undefined" ? $argument : "";
    var domainsRaw = "";
    if (arg && typeof arg === "object") domainsRaw = arg.domains || "";
    else if (typeof arg === "string") {
      try { domainsRaw = JSON.parse(arg).domains || ""; } catch (e) { domainsRaw = arg; }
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
    if (prev === cookie) { $done({}); return; }
    try { $persistentStore.write(cookie, key); } catch (e) {}
    $notification.post("Cookie 已抓取：" + host, "长按通知复制全文，粘贴到目标 Secret 后删除本通知并关闭插件", cookie);
  } catch (e) {}
  $done({});
})();
