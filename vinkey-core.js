/* VinKey 0.1 — accentless-first weighted decoder. */
(function(root){const api=(function factory(root, R, C) {
'use strict';
const fold=s=>R.strip(s.normalize('NFC')).toLowerCase();
const lower=s=>s.normalize('NFC').toLowerCase();
const toneKeys={'\u0301':['s','1'],'\u0300':['f','2'],'\u0309':['r','3'],'\u0303':['x','4'],'\u0323':['j','5']};
const shapes={'\u0302':{a:['aa','a6'],e:['ee','e6'],o:['oo','o6']},'\u0306':{a:['aw','a8']},'\u031b':{o:['ow','o7'],u:['uw','u7']}};
function aliases(word,method){
 const m=method==='telex'?0:1, units=[];let tone='',at=-1;
 for(const ch of lower(word).normalize('NFD')){
  if(toneKeys[ch]){tone=toneKeys[ch][m];at=units.length-1;}
  else if(shapes[ch]){const u=units.at(-1);if(u&&shapes[ch][u.base])u.shape=shapes[ch][u.base][m].slice(1);}
  else if(/^[a-zđ]$/.test(ch))units.push({base:ch==='đ'?'d':ch,shape:ch==='đ'?(m?'9':'d'):''});
  else return [];
 }
 const full=units.map(u=>u.base+u.shape), variants=[full.join('')+tone];
 if(at>=0)variants.push(full.map((u,i)=>u+(i===at?tone:'')).join(''));
 const marks=units.map(u=>u.shape).join('');
 variants.push(units.map(u=>u.base).join('')+marks+tone);
 if(marks&&tone)variants.push(units.map(u=>u.base).join('')+tone+marks);
 for(let i=0;i<units.length-1;i++)if(units[i].base==='u'&&units[i+1].base==='o'&&units[i].shape===(m?'7':'w')&&units[i+1].shape===units[i].shape){
  const a=full.slice();a[i]='u';variants.push(a.join('')+tone);
  const b=full.slice();b[i]='u';b[i+1]='o';variants.push(b.join('')+(m?'7':'w')+tone);
 }
 return [...new Set(variants)].filter(x=>x!==fold(word));
}
function caseLike(raw,w){if(raw===raw.toUpperCase()&&raw!==raw.toLowerCase())return w.toUpperCase();if(/^\p{Lu}/u.test(raw))return w[0].toUpperCase()+w.slice(1);return w;}
function delKeys(s){return [...new Set([s,...Array.from({length:s.length},(_,i)=>s.slice(0,i)+s.slice(i+1))])];}
function near(a,b){if(a===b)return 0;if(Math.abs(a.length-b.length)>1)return 2;let i=0;while(a[i]===b[i]&&i<Math.min(a.length,b.length))i++;if(a.length===b.length){if(a.slice(i+1)===b.slice(i+1))return 1;if(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2))return 1;return 2;}if(a.length>b.length)return a.slice(i+1)===b.slice(i)?1:2;return b.slice(i+1)===a.slice(i)?1:2;}
const tokenRE=/`[^`\r\n]*`|https?:\/\/[^\s<>]+|www\.[^\s<>]+|[\p{L}\p{M}\d._%+-]+@[\p{L}\p{M}\d.-]+\.[\p{L}]{2,}|(?:~|=)[\p{L}\p{M}\d_]+|(?:[A-Za-z]:[\\/]|\/)[^\s<>]+|[\p{L}\p{M}\d_]+(?:[._+/@\-][\p{L}\p{M}\d_]+)+|\d+(?:[.,:]\d+)*|[\p{L}\p{M}][\p{L}\p{M}\d]*|[ \t]+|\r\n|\n|[^\s]|\s/gu;
function scan(text){
 const english=new Set(R.tokenize(text).filter(p=>p.english).map(p=>p.start));
 return [...text.matchAll(tokenRE)].map(m=>{
  const raw=m[0], start=m.index, key=lower(raw);
  let kind='protected';
  if(/^[ \t]+$/.test(raw))kind='gap';
  else if(raw[0]==='~'&&raw.length>1)kind='cvnss';
  else if(raw[0]==='='&&raw.length>1)kind='literal';
  else if(/^[\p{L}\p{M}][\p{L}\p{M}\d]*$/u.test(raw)&&!english.has(start)&&!(/^[A-Z\d]{2,}$/.test(raw))&&!(/[a-z][A-Z]/.test(raw)))kind='word';
  return {raw,start,key,kind};
 });
}
// Small hand-authored phrase prior, editable independently of the statistical model.
const PHRASES=["cái bàn gỗ","cái bàn học","cái bàn ăn","bàn gỡ hòa","bàn gỡ hoà","văn bản pháp luật","nghiên cứu khoa học","hệ thống thông tin địa lý","công nghệ thông tin","trí tuệ nhân tạo","quản lý tài nguyên","bảo vệ môi trường","sửa chữa máy","sữa tươi nguyên chất","công trình xây dựng","trân trọng cảm ơn","hợp đồng lao động","cơ sở dữ liệu","đào tạo đại học","kết quả nghiên cứu","phương pháp nghiên cứu","điện thoại thông minh","chữ quốc ngữ","tiếng việt có dấu","tiếng việt không dấu"].map(p=>({words:p.split(' '),key:fold(p).split(' ')}));
class VinKey {
 constructor(model){
  this.lm=new R.BigramRestorer(model);this.words=model.words;
  this.alias=new Map();this.deletes=new Map();this.outgoing=new Map();
  const add=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v);};
  for(let i=0;i<this.words.length;i++){
   const w=this.words[i];if(!/^[\p{L}\p{M}]+$/u.test(w))continue;
   for(const method of ['telex','vni'])for(const a of aliases(w,method))add(this.alias,a,{id:i,route:method});
  }
  for(const k of this.lm.variants.keys())if(/^[a-z]{2,12}$/.test(k))for(const d of delKeys(k))add(this.deletes,d,k);
  for(const [a,b,n] of model.bigrams)add(this.outgoing,a,{id:b,n});
  for(const a of this.outgoing.values())a.sort((x,y)=>y.n-x.n||x.id-y.id);
 }
 fuzzy(key){
  if(!/^[a-z]{3,12}$/.test(key))return [];
  const found=new Set();for(const d of delKeys(key))for(const k of this.deletes.get(d)||[])if(near(key,k)===1)found.add(k);
  return [...new Set([...found].flatMap(k=>this.lm.variants.get(k)||[]))].sort((a,b)=>this.lm.counts[b]-this.lm.counts[a]||a-b).slice(0,24);
 }
 options(p,repair){
  const raw=p.raw,k=p.key, opts=[];
  const add=(id,route,cost,word)=>{const w=word??caseLike(raw,this.words[id]);if(!opts.some(o=>o.word===w&&o.cost<=cost))opts.push({id,word:w,route,cost});};
  if(p.kind==='literal')return [{id:-1,word:raw.slice(1),route:'literal',cost:0}];
  if(p.kind==='cvnss'){
   const code=raw.slice(1), hits=C.candidatesForWord(lower(code))||[];
   for(const w of hits)if(C.fromCqn(w).cvss.toLowerCase()===lower(code))add(this.lm.ids.get(w)??-1,'cvnss',0,caseLike(code,w));
   return opts.length?opts:[{id:-1,word:raw,route:'unknown-cvnss',cost:0}];
  }
  if(p.kind!=='word')return [{id:-1,word:raw,route:'protected',cost:0}];
  const accented=fold(raw)!==k;
  if(accented){add(this.lm.ids.get(k)??-1,'unicode',0,raw);if(repair)for(const id of this.lm.variants.get(fold(raw))||[])add(id,'spelling',4);return opts;}
  const exact=this.lm.variants.get(k)||[];
  for(const id of exact)add(id,'accentless',0);
  // An exact accentless key wins the routing gate. Explicit repair only adds alternatives.
  if(!exact.length||repair)for(const a of this.alias.get(k)||[])add(a.id,a.route,exact.length?4:0.8);
  if(!exact.length&&!opts.length||repair)for(const id of this.fuzzy(k))add(id,'spelling',exact.length?5:4);
  if(!exact.length&&!opts.some(o=>o.route==='telex'||o.route==='vni'))add(-1,'unknown',0,raw);
  return opts.length?opts:[{id:-1,word:raw,route:'unknown',cost:0}];
 }
 transition(a,b){if(a.id<0||b.id<0)return Math.log(this.lm.probability(b.id));return this.lm.transition(a.id,b.id);}
 // Weighted Viterbi with a backward pass: margins compare complete paths, not just local frequency.
 solve(chain,repair){
  const options=chain.map(p=>this.options(p,repair));
  // Exact phrase evidence only; never modify protected, marked or Unicode input.
  const preferred=chain.map(()=>new Set());
  for(let i=0;i<chain.length;i++)for(const p of PHRASES){if(i+p.words.length>chain.length)continue;if(p.key.every((k,j)=>chain[i+j].kind==='word'&&chain[i+j].key===k))p.words.forEach((w,j)=>preferred[i+j].add(w));}
  options.forEach((list,i)=>{if(preferred[i].size===1)for(const o of list)if(o.route==='accentless'&&preferred[i].has(lower(o.word)))o.cost-=6;});
  const forward=[],back=[];
  for(let i=0;i<options.length;i++){
   const layer=[],parents=[];
   for(const cur of options[i]){
    let best=-Infinity,parent=0;
    if(!i)best=Math.log(this.lm.probability(cur.id));
    else for(let j=0;j<options[i-1].length;j++){const s=forward[i-1][j]+this.transition(options[i-1][j],cur);if(s>best){best=s;parent=j;}}
    layer.push(best-cur.cost);parents.push(parent);
   }forward.push(layer);back.push(parents);
  }
  let j=forward.at(-1).indexOf(Math.max(...forward.at(-1)));const indices=[];
  for(let i=options.length-1;i>=0;i--){indices[i]=j;j=back[i][j];}
  let suffix=options.at(-1).map(()=>0);
  for(let i=options.length-1;i>=0;i--){
   const p=chain[i],list=options[i],chosen=list[indices[i]],rank=list.map((o,k)=>({...o,score:forward[i][k]+suffix[k]})).sort((a,b)=>b.score-a.score||a.word.localeCompare(b.word,'vi'));
   const alternative=rank.find(o=>o.word!==chosen.word),margin=alternative?forward[i][indices[i]]+suffix[indices[i]]-alternative.score:Infinity;
   const prev=i?options[i-1][indices[i-1]]:null,next=i+1<options.length?options[i+1][indices[i+1]]:null;
   const support=(a,b)=>a&&b&&a.id>=0&&b.id>=0&&(this.lm.bigram.get(a.id*this.lm.size+b.id)||0)>0;
   let output=chosen.word,route=chosen.route;
   // Never silently autocorrect a real spelling or unfamiliar identifier. Suggest corrections;
   // only auto-apply fuzzy correction for an unknown word with contextual evidence and a clear margin.
   if(route==='spelling'&&(fold(p.raw)!==p.key||this.lm.variants.has(p.key)||/^\p{Lu}/u.test(p.raw)||margin<Math.log(8)||!(support(prev,chosen)||support(chosen,next)))){output=p.raw;route='review-spelling';}
   if((route==='cvnss'||route==='telex'||route==='vni')&&margin<Math.log(2)){output=p.raw;route='review-'+route;}
   p.output=output;p.route=route;p.margin=Number.isFinite(margin)?margin:null;
   p.candidates=[...new Set([output,...rank.map(o=>o.word),p.raw])].slice(0,8);
   p.review=route.startsWith('review')||route.startsWith('unknown')||margin<Math.log(2);
   if(i>0)suffix=options[i-1].map(prev=>Math.max(...list.map((cur,k)=>this.transition(prev,cur)-cur.cost+suffix[k])));
  }
 }
 decode(raw,{repair=false,cautious=false}={}){
  if(typeof raw!=='string'||raw.length>20000)throw Error('Giới hạn 20.000 ký tự.');
  const parts=scan(raw);let chain=[];
  const flush=()=>{if(chain.length)this.solve(chain,repair);chain=[];};
  for(const p of parts){
   if(p.kind==='gap')continue;
   if(p.kind==='word'||p.kind==='cvnss')chain.push(p);
   else{flush();const o=this.options(p,false)[0];p.output=o.word;p.route=o.route;}
  }flush();
  for(const p of parts)if(cautious&&p.review&&p.route==='accentless')p.output=p.raw;
  const text=parts.map(p=>p.output??p.raw).join('');
  const last=[...parts].reverse().find(p=>p.kind!=='gap');
  const prediction=[];
  if(last&&['word','cvnss'].includes(last.kind)){
   const id=this.lm.ids.get(lower(last.output??last.raw));
   if(id!==undefined)for(const n of (this.outgoing.get(id)||[]).slice(0,30)){
    const w=this.words[n.id];if(!/^[\p{L}\p{M}]+$/u.test(w))continue;
    prediction.push(w);
    const n2=(this.outgoing.get(n.id)||[]).find(a=>/^[\p{L}\p{M}]+$/u.test(this.words[a.id]));
    if(n2)prediction.push(w+' '+this.words[n2.id]);if(prediction.length>=6)break;
   }
  }
  let completion=[];
  if(last?.kind==='word'&&last.start+last.raw.length===raw.length&&/^[a-z]{2,12}$/.test(last.key)){
   completion=[...this.lm.variants.entries()].filter(([k])=>k.startsWith(last.key)&&k!==last.key).flatMap(([,ids])=>ids).sort((a,b)=>this.lm.counts[b]-this.lm.counts[a]).slice(0,6).map(id=>this.words[id]);
  }
  return {text,parts,prediction:[...new Set(prediction)].slice(0,6),completion,review:parts.filter(p=>p.review).length};
 }
}
return {VinKey,aliases,scan,near};
})(root,typeof module==='object'?require('./restorer-core.js'):root.RestorationCore,typeof module==='object'?require('./converter.js'):root.CVNSSConverter);if(typeof module==='object')module.exports=api;else root.VinKeyCore=api;})(globalThis);
