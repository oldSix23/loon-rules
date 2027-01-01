// 每天 07:00 触发，随机等 0-4 分钟再签到（与 Readify 同口径）
(function () {
  var delay = Math.floor(Math.random() * 241) * 1000;
  setTimeout(run, delay);

  function run() {
    var raw = $persistentStore.read("mengmaai_checkin_auth");
    if (!raw) {
      $notification.post("萌马 AI 签到", "还没捕获到凭证", "打开一次 mengmaai.pro 的签到页即可自动捕获");
      return $done();
    }
    var saved = JSON.parse(raw);
    var headers = { Origin: "https://mengmaai.pro", Referer: "https://mengmaai.pro/checkin" };
    Object.keys(saved).forEach(function (k) { headers[k] = saved[k]; });
    var url = "https://mengmaai.pro/api/user/checkin";

    $httpClient.get({ url: url, headers: headers }, function (err, resp, data) {
      if (err) return fail("查询失败：" + err);
      var st = {};
      try { st = JSON.parse(data || "{}"); } catch (e) {}
      if (resp.status === 401 || resp.status === 403) return fail("登录已失效，打开签到页重新捕获");
      if (st.checked_today) { console.log("mengmaai: today already checked"); return $done(); }
      if (st.enabled === false) { console.log("mengmaai: checkin not enabled"); return $done(); }

      $httpClient.post({ url: url, headers: headers }, function (err2, resp2, data2) {
        if (err2) return fail("签到失败：" + err2);
        var r = {};
        try { r = JSON.parse(data2 || "{}"); } catch (e) {}
        if (resp2.status >= 200 && resp2.status < 300 && r.reward !== undefined) {
          var msg = "抽到 " + r.reward + " 积分";
          if (typeof r.balance === "number") msg += "，余额 " + r.balance;
          $notification.post("萌马 AI 签到成功", msg, "");
        } else {
          fail("签到未成功（HTTP " + resp2.status + "）" + (r.error ? "：" + r.error : ""));
        }
        $done();
      });
    });

    function fail(m) { $notification.post("萌马 AI 签到", m, "可打开签到页手动签"); $done(); }
  }
})();
