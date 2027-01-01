// 只匹配签到接口本身，不碰频道 WebSocket
(function () {
  try {
    var h = $request.headers || {};
    var pick = {};
    Object.keys(h).forEach(function (k) {
      var lk = k.toLowerCase();
      if (lk === "authorization" || lk === "x-device-fingerprint" || lk === "user-agent") pick[k] = h[k];
    });
    if (pick.Authorization || pick.authorization) {
      var prev = $persistentStore.read("mengmaai_checkin_auth");
      var cur = JSON.stringify(pick);
      if (prev !== cur) {
        $persistentStore.write(cur, "mengmaai_checkin_auth");
        $notification.post("萌马 AI", "签到凭证已捕获", "之后每天 07:00 后随机 0–4 分钟自动签到抽奖");
      }
    }
  } catch (e) { console.log("mengmaai capture error: " + e); }
  $done({});
})();
