// Readify 每日签到：捕获登录头 + 定时签到（0-4分钟随机抖动）
const KEY = 'readify_auth_headers';
if (typeof $request !== 'undefined' && $request && $request.headers) {
  try { $persistentStore.write(JSON.stringify($request.headers), KEY); } catch(e) {}
  try {
    if ($request.method === 'POST' && $request.body) {
      const seg = $request.url.split('?')[0].split('/').slice(-2).join('_');
      $persistentStore.write(JSON.stringify({url:$request.url,headers:$request.headers,body:String($request.body)}), 'readify_last_POST_' + seg);
    }
  } catch(e) {}
  $done({});
} else {
  const delay = Math.floor(Math.random() * 240000);
  setTimeout(() => {
    const raw = $persistentStore.read(KEY);
    if (!raw) {
      $notification.post('Readify 签到', '未捕获登录信息', '请打开一次 Readify App 后再试');
      $done();
      return;
    }
    const headers = JSON.parse(raw);
    headers['content-type'] = 'application/json';
    headers['origin'] = 'https://readifyapp.voiceclub.cn';
    headers['referer'] = 'https://readifyapp.voiceclub.cn/activity/check-in/7DayChallenge?immersive=1';
    delete headers['content-length'];
    $httpClient.post({
      url: 'https://readifyapp.voiceclub.cn/api/campaigns/streaks',
      headers: headers,
      body: JSON.stringify({campaignId: 'reading-streak-7d-202607'})
    }, (err, resp, data) => {
      let msg = '';
      try { msg = JSON.parse(data).message || ''; } catch(e) {}
      $notification.post('Readify 签到', err ? '请求失败' : ('HTTP ' + (resp && resp.status)), msg || String(err || ''));
      $done();
    });
  }, delay);
}
