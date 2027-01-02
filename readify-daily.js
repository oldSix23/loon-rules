// Readify 每日签到：捕获登录头 + 定时签到（0-4分钟随机抖动）+ 连续签到奖励自动领取
// 领取规则（保守版）：签到后先 GET /api/campaigns/streaks/status，
// 仅当返回命中明确的「可领取」信号、且本地有捕获到的领取请求参数时，才 POST reward-claims；
// 无可领取或结构不明时绝不发领取请求，只把 status 字段结构（脱敏）并入签到通知带回来定版。
const KEY = 'readify_auth_headers';
const CLAIM_KEY = 'readify_last_POST_streaks_reward-claims';
const BASE = 'https://readifyapp.voiceclub.cn';

// ---- 连续签到奖励 ----
// 无歧义的「可领取」信号白名单（status 结构未确证前只认这些，其余一律不领）
const CLAIMABLE_BOOL = ['claimable','canClaim','rewardClaimable','claimAvailable','hasClaimableReward','hasUnclaimedReward','unclaimed'];
const CLAIMABLE_ARR  = ['claimableRewards','availableRewards','pendingRewards','unclaimedRewards','rewardsToClaim'];
const CLAIMABLE_NUM  = ['claimableCount','unclaimedCount','pendingRewardCount','claimableRewardCount'];

function findClaimable(node, depth) {
  if (!node || typeof node !== 'object' || depth > 4) return null;
  if (Array.isArray(node)) {
    for (const item of node) { const hit = findClaimable(item, depth + 1); if (hit) return hit; }
    return null;
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (CLAIMABLE_BOOL.indexOf(k) >= 0 && v === true) return k + '=true';
    if (CLAIMABLE_ARR.indexOf(k) >= 0 && Array.isArray(v) && v.length > 0) return k + '[' + v.length + ']';
    if (CLAIMABLE_NUM.indexOf(k) >= 0 && typeof v === 'number' && v > 0) return k + '=' + v;
  }
  for (const k of Object.keys(node)) {
    const hit = findClaimable(node[k], depth + 1);
    if (hit) return hit;
  }
  return null;
}

// 脱敏结构摘要：只留字段名与短标量值，敏感键名和长字符串一律遮掉
function summarize(node, depth) {
  if (depth > 4) return '…';
  if (node === null) return 'null';
  if (Array.isArray(node)) return '[' + node.length + (node.length ? ' x ' + summarize(node[0], depth + 1) : '') + ']';
  if (typeof node === 'object') {
    return '{' + Object.keys(node).map(k => {
      if (/token|auth|secret|password|cookie/i.test(k)) return k + ':***';
      return k + ':' + summarize(node[k], depth + 1);
    }).join(', ') + '}';
  }
  if (typeof node === 'string') return node.length <= 40 ? JSON.stringify(node) : '"<len ' + node.length + '>"';
  return String(node);
}

function checkReward(headers, signLine, signMsg) {
  const finish = (rewardLine) => {
    $notification.post('Readify 签到', signLine, [signMsg, rewardLine].filter(Boolean).join('\n'));
    $done();
  };
  $httpClient.get({
    url: BASE + '/api/campaigns/streaks/status',
    headers: headers
  }, (err, resp, data) => {
    if (err || !resp || resp.status !== 200) {
      finish('奖励状态查询失败' + (err ? '：' + err : '（HTTP ' + (resp && resp.status) + '）') + '，未领取');
      return;
    }
    let status = null;
    try { status = JSON.parse(data); } catch(e) {}
    if (!status || typeof status !== 'object') {
      finish('奖励状态返回无法解析，未领取');
      return;
    }
    const summary = summarize(status, 0).slice(0, 500);
    try { console.log('Readify streaks/status 结构: ' + summary); } catch(e) {}
    const signal = findClaimable(status, 0);
    if (!signal) {
      // 无明确可领取信号：绝不 POST，只把结构带回来
      finish('暂无可领取奖励（status 结构: ' + summary + '）');
      return;
    }
    // 有可领取信号：必须有捕获到的领取参数才 POST，参数不猜
    let captured = null;
    try { captured = JSON.parse($persistentStore.read(CLAIM_KEY) || 'null'); } catch(e) {}
    if (!captured || !captured.body) {
      finish('检测到可领取奖励（' + signal + '），但本地无捕获的领取参数，未自动领取，请手动领取一次');
      return;
    }
    $httpClient.post({
      url: BASE + '/api/campaigns/streaks/reward-claims',
      headers: headers,
      body: captured.body
    }, (cerr, cresp, cdata) => {
      let cmsg = '';
      try { cmsg = JSON.parse(cdata).message || ''; } catch(e) {}
      if (cerr) finish('奖励领取失败：' + cerr);
      else finish('奖励领取 HTTP ' + (cresp && cresp.status) + (cmsg ? '：' + cmsg : ''));
    });
  });
}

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
    headers['origin'] = BASE;
    headers['referer'] = BASE + '/activity/check-in/7DayChallenge?immersive=1';
    delete headers['content-length'];

    $httpClient.post({
      url: BASE + '/api/campaigns/streaks',
      headers: headers,
      body: JSON.stringify({campaignId: 'reading-streak-7d-202607'})
    }, (err, resp, data) => {
      let msg = '';
      try { msg = JSON.parse(data).message || ''; } catch(e) {}
      const signLine = err ? '请求失败' : ('HTTP ' + (resp && resp.status));
      if (err) {
        $notification.post('Readify 签到', signLine, msg || String(err || ''));
        $done();
        return;
      }
      checkReward(headers, signLine, msg);
    });
  }, delay);
}

