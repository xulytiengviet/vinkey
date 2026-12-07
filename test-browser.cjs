'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),{spawn,spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,label,timeout=20000){const until=Date.now()+timeout;let error;while(Date.now()<until){try{const v=await fn();if(v)return v;}catch(e){error=e;}await sleep(100);}throw Error('Timeout '+label+(error?' '+error.message:''));}
async function main(){
 const bin=process.env.CHROME_BIN||['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(b=>spawnSync(b,['--version'],{stdio:'ignore'}).status===0);if(!bin)throw Error('Chrome/Chromium required');
 const root=process.cwd(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'vinkey-chrome-')),server=http.createServer((req,res)=>{try{let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p===root)p=path.join(root,'index.html');if(!p.startsWith(root+path.sep))throw Error();const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.jsonl':'text/plain; charset=utf-8'};res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/index.html';
 const child=spawn(bin,['--headless','--no-sandbox','--disable-dev-shm-usage','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
 let ws;try{
 const port=await wait(()=>{const p=path.join(dir,'DevToolsActivePort');return fs.existsSync(p)&&fs.readFileSync(p,'utf8').split('\n')[0];},'Chrome port');
 const page=await wait(async()=>{const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();return pages.find(p=>p.type==='page');},'CDP page');
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});let seq=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);}};
 const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});
 const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const check=(expr,label)=>wait(()=>ev(expr),label);
 const change=(id,v)=>ev(`(()=>{const x=document.getElementById(${JSON.stringify(id)});if(x.type==='checkbox')x.checked=${JSON.stringify(v)};else x.value=${JSON.stringify(v)};x.dispatchEvent(new Event('change'));return true;})()`);
 const click=id=>ev(`document.getElementById(${JSON.stringify(id)}).click();true`);
 const read=()=>ev("VinKeyMemory.open().then(db=>VinKeyMemory.load(db,document.getElementById('profile').value).finally(()=>db.close()))");
 await send('Page.navigate',{url});await check("document.getElementById('entry-save')&&!document.getElementById('entry-save').disabled",'initial IndexedDB');assert.equal((await read()).enabled,false);
 await change('personal-enabled',true);await check("document.getElementById('learning').disabled===false",'enabled');await change('learning',true);await check("VinKeyPersonalUI.snapshot()?.learning===true",'learning');
 await change('domain','ai-nlp');await check("VinKeyPersonalUI.snapshot()?.domain==='ai-nlp'",'domain');
 await ev("document.getElementById('entry-alias').value='kqnc';document.getElementById('entry-text').value='kết quả nghiên cứu';document.getElementById('entry-kind').value='snippet';true");await click('entry-save');await check("document.getElementById('personal-entries').textContent.includes('kqnc')",'entry stored');
 await ev("document.getElementById('raw').value='kqnc';document.getElementById('raw').dispatchEvent(new Event('input'));true");await check("document.getElementById('personal-suggestions').textContent.includes('kết quả nghiên cứu')",'snippet in Worker');
 await ev("document.querySelector('#personal-suggestions button').click();true");await check("document.getElementById('out').value==='kết quả nghiên cứu'",'confirmed snippet output');
 await ev("document.getElementById('raw').value='nguyen';document.getElementById('raw').dispatchEvent(new Event('input'));true");await check("document.querySelectorAll('#review button').length>1",'candidate review');
 await ev("Array.from(document.querySelectorAll('#review button')).find(b=>b.textContent!=='nguyen').click();true");await check("VinKeyPersonalUI.snapshot()?.choices.length===1",'explicit feedback saved');
 await send('Page.reload');await check("document.getElementById('personal-entries')?.textContent.includes('kqnc')",'reload persistence');assert.equal((await read()).choices.length,1);
 await change('profile','work');await check("document.getElementById('entry-save')&&!document.getElementById('entry-save').disabled&&!document.getElementById('personal-enabled').checked",'isolated profile');assert.equal((await read()).entries.length,0);
 await change('profile','default');await check("document.getElementById('personal-entries')?.textContent.includes('kqnc')",'return profile');
 await change('learning',false);await check("VinKeyPersonalUI.snapshot()?.learning===false",'learning disabled');await ev("VinKeyPersonalUI.learn({type:'choose',key:'ban',text:'bạn',context:''});true");assert.equal((await read()).choices.length,1);
 await ev("window.confirm=()=>true;true");await click('memory-forget');await check("VinKeyPersonalUI.snapshot()?.choices.length===0",'forget');assert.equal((await read()).entries.length,1);
 await click('memory-reset');await check("!document.getElementById('personal-enabled').checked&&document.getElementById('personal-entries').textContent===''",'reset');assert.equal((await read()).entries.length,0);
 console.log('Chrome actual UI/Worker, IndexedDB reload, isolated profiles, opt-in feedback, snippet, forget/reset PASS');
 }finally{ws?.close();child.kill();await new Promise(r=>server.close(r));await sleep(300);fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
