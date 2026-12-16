// No Cache API, no persistence of HTML, notes, credentials or API responses.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.mode!=='navigate'||new URL(request.url).origin!==self.location.origin||new URL(request.url).pathname.startsWith('/api/'))return;
  event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>new Response(
    '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BYTE BACK 오프라인</title><body style="background:#101a28;color:#ecf4ff;font:18px system-ui;padding:30px"><h1>오프라인 · 자료실 잠김</h1><p>인터넷에 연결한 뒤 새로고침하세요. 보호 자료는 오프라인에 저장하지 않습니다.</p></body></html>',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})));
});
