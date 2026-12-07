/* Local storage UI: serialized mutations, profile capture, fail closed on storage errors. */
(function(root){
'use strict';
const P=root.VinKeyPersonal,M=root.VinKeyMemory,$=id=>document.getElementById(id);
let db=null,state=P.empty(),profile='default',serial=Promise.resolve(),ready=false,onChange=()=>{};
const note=t=>$('memory-status').textContent=t;
function reflect(){
 $('personal-enabled').checked=state.enabled;$('learning').checked=state.learning;$('learning').disabled=!ready||!state.enabled;$('domain').value=state.domain;
 for(const id of ['personal-enabled','domain','entry-save','memory-export','memory-import','memory-forget','memory-reset'])$(id).disabled=!ready;
 const box=$('personal-entries');box.replaceChildren();
 for(const r of state.entries){const row=document.createElement('div'),label=document.createElement('span'),b=document.createElement('button');label.textContent=r.alias+' → '+r.text+' ['+r.domain+' / '+r.kind+'] ';b.textContent='Xóa';b.onclick=()=>change({type:'delete',alias:r.alias,domain:r.domain,kind:r.kind});row.append(label,b);box.append(row);}
 if(ready)note(state.entries.length+' mục · '+state.choices.length+' lựa chọn · '+state.grams.length+' ngữ cảnh · lưu cục bộ');
}
function fail(e){ready=false;state=P.empty();reflect();note('Bộ nhớ không khả dụng; cá nhân hóa đã tắt. '+String(e.message||e));onChange();}
function enqueue(fn){serial=serial.then(fn).catch(fail);return serial;}
function change(event){if(!ready)return Promise.resolve();const target=profile;return enqueue(async()=>{if(!db)return;const next=await M.change(db,target,event);if(profile===target){state=next;reflect();onChange();}});}
function load(id){ready=false;state=P.empty();profile=id;reflect();onChange();return enqueue(async()=>{if(!db)return;const next=await M.load(db,id);if(profile===id){state=next;ready=true;reflect();onChange();}});}
function settings(){change({type:'settings',enabled:$('personal-enabled').checked,learning:$('learning').checked,domain:$('domain').value});}
function snapshot(){return ready&&state.enabled&&$('personal-enabled').checked&&$('domain').value===state.domain?state:null;}
function learn(e){if(!snapshot()||!state.learning||!$('learning').checked)return;const domain=state.domain;return change({...e,domain});}
function init(cb){onChange=cb;reflect();$('profile').onchange=()=>load($('profile').value);
 $('personal-enabled').onchange=$('learning').onchange=$('domain').onchange=settings;
 $('entry-save').onclick=()=>{const alias=$('entry-alias').value.trim(),text=$('entry-text').value.trim();try{P.update(state,{type:'put',alias,text,domain:state.domain,kind:$('entry-kind').value});}catch(e){note('Mục không hợp lệ: '+e.message);return;}change({type:'put',alias,text,domain:state.domain,kind:$('entry-kind').value});};
 $('memory-forget').onclick=()=>{if(confirm('Xóa các thống kê đã học của hồ sơ này?'))change({type:'forget'});};
 $('memory-reset').onclick=()=>{if(confirm('Xóa từ điển và thiết lập của hồ sơ này?'))change({type:'reset'});};
 $('memory-export').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='vinkey-'+profile+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('memory-import').onchange=async()=>{const file=$('memory-import').files[0],target=profile;$('memory-import').value='';if(!file||file.size>2*1024*1024){note('Tệp vượt giới hạn 2 MiB hoặc không hợp lệ.');return;}try{const imported=P.validate(JSON.parse(await file.text()));if(!ready||target!==profile||!confirm('Thay thế hồ sơ '+target+' bằng bản sao lưu?'))return;await enqueue(async()=>{const next=await M.replace(db,target,{...imported,enabled:false,learning:false});if(profile===target){state=next;reflect();onChange();}});}catch(e){note('Từ chối nhập: '+e.message);}};
 enqueue(async()=>{db=await M.open();const target=profile,next=await M.load(db,target);if(profile===target){state=next;ready=true;reflect();onChange();}});
}
root.VinKeyPersonalUI={init,snapshot,learn};
})(globalThis);
