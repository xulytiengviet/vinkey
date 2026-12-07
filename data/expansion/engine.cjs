/* Adaptation of tamnd/gao normalize.Fold and mill.Key, MIT Copyright (c) 2026 Tam Nguyen. See data/licenses/GAO-MIT.txt. Matching only, never rewrite display text. */
'use strict';
function foldY(text){
 const a=[...text.normalize('NFC')],base=c=>c?.normalize('NFD')[0]||'',v=c=>!!c&&'aeiouyAEIOUY'.includes(base(c));
 for(let i=0;i<a.length;i++){const b=base(a[i]);if(b!=='y'&&b!=='Y')continue;const qu=i>=2&&base(a[i-1]).toLowerCase()==='u'&&base(a[i-2]).toLowerCase()==='q';if((v(a[i-1])&&!qu)||v(a[i+1]))continue;const d=[...a[i].normalize('NFD')];d[0]=b==='y'?'i':'I';a[i]=d.join('').normalize('NFC');}return a.join('');
}
function key(text){return foldY(text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim());}
function bare(s){return s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,c=>c==='đ'?'d':'D').toLowerCase();}
function extract(raw,source){
 const rows=[];let fenced=false,front=false,comment=false;
 for(const [i,line] of raw.split(/\r?\n/).entries()){
  let s=line.trim();if(source.kind==='markdown'){
   if(i===0&&s==='---'){front=true;continue;}if(front){if(s==='---')front=false;continue;}
   if(/^(```|~~~)/.test(s)){fenced=!fenced;continue;}if(fenced)continue;
   if(s.includes('<!--'))comment=true;if(comment){if(s.includes('-->'))comment=false;continue;}
   if(!s||/^([#<>{}|]|[-*]\s|\d+\.\s)/.test(s))continue;
   s=s.replace(/!\[[^\]]*\]\([^)]*\)/g,' ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/`[^`]*`/g,' ').replace(/\*\*|__/g,'').replace(/<[^>]*>/g,' ');
  }else{if(!s||/^[#{}:*]|[|]/.test(s))continue;}
  if(/[^\x09\x20-\x7e\u00a0-\u024f\u0300-\u036f\u1e00-\u1eff\u2000-\u206f]/u.test(s))continue;
  if(/https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:\+?84|0)\d{8,10}\b|\b\d{12}\b/i.test(s))continue;
  s=s.normalize('NFC').replace(/\s+/g,' ').trim();if(s.length>3000)continue;
  const words=s.match(/\p{L}+/gu)||[];if(words.length<4||!/[ăâđêôơưáàảãạéèẻẽẹíìỉĩịóòỏõọúùủũụýỳỷỹỵ\u1ea0-\u1ef9]/i.test(s))continue;
  rows.push({id:source.path+':'+(i+1),document:source.path,source:source.repo,split:source.split,text:s});
 }return rows;
}
function nameComponents(raw){return [...new Set(raw.split(/\r?\n/).map(s=>s.trim().normalize('NFC').replace(/Ð/g,'Đ').replace(/ð/g,'đ')).filter(s=>/^[\p{L}\p{M}]+$/u.test(s)&&s.length>=2&&s.length<=12).map(s=>s[0].toUpperCase()+s.slice(1).toLowerCase()))].sort();}
function prepare(train,validation,oldTrain,oldDev){
 const blocked=new Set([...validation,...oldDev].map(r=>bare(key(r.text))));const seen=new Set(oldTrain.map(r=>key(r.text)));let duplicate=0,heldout=0;const rows=[];
 for(const r of train){if(r.split!=='train')throw Error('invalid split');const k=key(r.text);if(blocked.has(bare(k))){heldout++;continue;}if(seen.has(k)){duplicate++;continue;}seen.add(k);rows.push(r);}
 return {rows,duplicate,heldout};
}
function compile(oldPack,rows){
 const maps=oldPack.grams.map(a=>new Map(a)),newCounts=Array.from({length:5},()=>new Map());let tokens=0;
 for(const r of rows){if(r.split!=='train')throw Error('invalid split');const runs=r.text.toLowerCase().match(/[\p{L}\p{M}]+(?:[ \t]+[\p{L}\p{M}]+)*/gu)||[];for(const run of runs){const w=run.split(/\s+/);tokens+=w.length;for(let i=0;i<w.length;i++)for(let n=1;n<=5&&n<=i+1;n++){const k=w.slice(i+1-n,i+1).join(' ');const m=newCounts[n-1];m.set(k,(m.get(k)||0)+1);}}}
 for(let i=0;i<5;i++)for(const [k,c] of newCounts[i])if(i===0||c>=2||maps[i].has(k))maps[i].set(k,(maps[i].get(k)||0)+c);
 const grams=maps.map(m=>[...m].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0));
 return {format:'vinkey-ngram/2',maxOrder:5,training:{...oldPack.training,expansionSegments:rows.length,expansionTokens:tokens},observed:newCounts.map(m=>m.size),retained:grams.map(a=>a.length),grams};
}
module.exports={foldY,key,bare,extract,nameComponents,prepare,compile};
