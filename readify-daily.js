// Readify 每日签到+扭蛋：捕获登录头 + 定时扭蛋
const KEY = 'readify_auth_headers';
function uuid(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c=='x'?r:(r&0x3|0x8)).toString(16);});}
if (typeof $request !== 'undefined' && $request && $request.headers) {
  // 捕获模式：保存请求头（只存手机本地）
  try { $persistentStore.write(JSON.stringify($request.headers), KEY); } catch(e) {}
  try {
    if ($request.method === 'POST' && $request.body) {
      const seg = $request.url.split('?')[0].split('/').slice(-2).join('_');
      $persistentStore.write(JSON.stringify({url:$request.url,headers:$request.headers,body:String($request.body)}), 'readify_last_POST_' + seg);
    }
  } catch(e) {}
  $done({});
} else {
  // 定时模式
  const raw = $persistentStore.read(KEY);
  if (!raw) {
    $notification.post('Readify 扭蛋', '未捕获登录信息', '请打开一次 Readify App 后再试');
    $done();
  } else {
    const headers = JSON.parse(raw);
    headers['content-type'] = 'application/json';
    headers['origin'] = 'https://readifyapp.voiceclub.cn';
    headers['referer'] = 'https://readifyapp.voiceclub.cn/activity/check-in/christmas-lottery?immersive=1';
    delete headers['content-length'];
    let count = 0;
    const maxDraws = 20;
    function draw() {
      $httpClient.post({
        url: 'https://readifyapp.voiceclub.cn/api/campaigns/christmas/draws',
        headers: headers,
        body: JSON.stringify({requestId: uuid(), count: 1})
      }, (err, resp, data) => {
        if (err) {
          $notification.post('Readify 扭蛋', '请求失败', String(err));
          $done(); return;
        }
        let ok = resp && resp.status === 200;
        let msg = '';
        try { const j = JSON.parse(data); msg = j.message || j.msg || ''; if (j.code !== undefined && j.code !== 0 && j.code !== 200) ok = false; } catch(e) {}
        if (ok && count < maxDraws) {
          count++;
          setTimeout(draw, 1500);
        } else {
          $notification.post('Readify 扭蛋完成', '本次扭蛋 ' + count + ' 次', msg || (resp ? 'HTTP ' + resp.status : ''));
          $done();
        }
      });
    }
    // 先签到，再扭蛋
    const checkHeaders = Object.assign({}, headers);
    checkHeaders['referer'] = 'https://readifyapp.voiceclub.cn/activity/check-in/7DayChallenge?immersive=1';
    $httpClient.post({
      url: 'https://readifyapp.voiceclub.cn/api/campaigns/streaks',
      headers: checkHeaders,
      body: JSON.stringify({campaignId: 'reading-streak-7d-202607'})
    }, (err, resp, data) => {
      let msg = '';
      try { msg = JSON.parse(data).message || ''; } catch(e) {}
      $notification.post('Readify 签到', err ? '请求失败' : ('HTTP ' + (resp && resp.status)), msg || String(err || ''));
      draw();
    });
  }
}
