// Readify 接口抓取：记录请求结构到日志，不外发
const url = $request.url;
const method = $request.method;
const headers = $request.headers || {};
const safeHeaders = {};
for (const k in headers) {
  const lk = k.toLowerCase();
  if (lk.includes('authorization') || lk.includes('token') || lk.includes('cookie')) {
    safeHeaders[k] = '<已脱敏 len=' + String(headers[k]).length + '>';
  } else {
    safeHeaders[k] = headers[k];
  }
}
let body = '';
try { body = $request.body ? String($request.body).slice(0, 500) : ''; } catch(e) {}
console.log('[Readify抓取] ' + method + ' ' + url);
console.log('[Readify抓取] headers=' + JSON.stringify(safeHeaders));
if (body) console.log('[Readify抓取] body=' + body);
// 保存完整请求头到本地存储，供后续自动任务插件读取（不出手机）
try {
  $persistentStore.write(JSON.stringify({url, method, headers, body, time: Date.now()}), 'readify_last_' + method + '_' + url.split('?')[0].split('/').slice(-2).join('_'));
} catch(e) {}
$done({});
