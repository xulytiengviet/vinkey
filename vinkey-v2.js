/* VinKey v0.2: data-driven 1–5-gram context evidence, bounded beam, baseline safety gates. */
(function(root){const api=(function factory(B,R){
'use strict';
const norm=s=>s.normalize('NFC').toLowerCase();
const fold=s=>R.strip(norm(s));
const cmp=(a,b)=>a<b?-1:a>b?1:0;
class ContextModel{
 constructor(pack){
  if(pack.format!=='vinkey-ngram/2'||pack.maxOrder!==5||pack.grams?.length!==5)throw Error('Invalid ngram format');
  this.maps=pack.grams.map((rows,i)=>{const map=new Map();for(const [key,count] of rows){if(typeof key!=='string'||key.split(' ').length!==i+1||!Number.isSafeInteger(count)||count<1||map.has(key))throw Error('Invalid ngram row');map.set(key,count);}return map;});
  this.outgoing=this.maps.map((m,i)=>{const out=new Map();if(i===0)return out;for(const [k,count] of m){const j=k.lastIndexOf(' '),h=k.slice(0,j),word=k.slice(j+1);if(!out.has(h))out.set(h,[]);out.get(h).push({word,count});}for(const v of out.values())v.sort((a,b)=>b.count-a.count||cmp(a.word,b.word));return out;});
  this.counts=pack.retained;
  this.folded=this.maps.map((m,i)=>{const index=new Map();if(i<2)return index;for(const key of m.keys()){const f=fold(key);if(!index.has(f))index.set(f,[]);index.get(f).push(key);}return index;});
 }
 // Interpolated, smoothed counts with the established base LM as fallback.
 // Only positive evidence from order >=3 triggers reranking, not an invented trigram from bigram.
 evidence(history,word){
  let bonus=0,order=1;
  for(let n=3;n<=5&&n<=history.length+1;n++){
   const h=history.slice(1-n).join(' '), k=h+' '+word, count=this.maps[n-1].get(k)||0;
   if(count){const denominator=Math.max(count,this.maps[n-2].get(h)||count);const strength=count/(count+3);bonus=Math.max(bonus,Math.log1p(12*strength*count/denominator)+(n-3)*.18);order=n;}
  }
  return {bonus,order};
 }
 next(history){
  for(let n=Math.min(5,history.length+1);n>=2;n--){const h=history.slice(1-n).join(' '),a=this.outgoing[n-1].get(h);if(a?.length)return {order:n,rows:a};}
  return {order:1,rows:[]};
 }
}
class VinKeyV2 extends B.VinKey{
 constructor(model,pack,{guard=[],entities=[],spelling=[]}={}){
  super(model);this.context=new ContextModel(pack);this.guard=new Set(guard);this.entities=entities.map(x=>typeof x==='string'?x:x.text);this.spelling=new Map(spelling.filter(x=>x.input!==x.target).map(x=>[norm(x.input),x.target]));
 }
 options(p,repair){if(p.kind==='word'&&this.guard.has(p.raw))return [{id:-1,word:p.raw,route:'protected',cost:0}];return super.options(p,repair);}
 solve(chain,repair){
  super.solve(chain,repair);
  if(!this.useContext||chain.length<3)return;
  // Fast gate: only search when a retained higher-order gram actually proposes
  // a different spelling of the baseline's accentless sequence.
  const output=chain.map(p=>norm(p.output??p.raw)), folded=output.map(fold);
  let potential=false;
  for(let i=0;i<chain.length&&!potential;i++)for(let n=3;n<=5&&i+n<=chain.length;n++){
   const f=folded.slice(i,i+n).join(' '),original=output.slice(i,i+n).join(' ');
   for(const key of this.context.folded[n-1].get(f)||[]){
    if(key===original)continue;
    const w=key.split(' ');
    if(w.every((word,j)=>word===output[i+j]||chain[i+j].route==='accentless')&&w.some((word,j)=>word!==output[i+j]&&this.lm.ids.has(word))){potential=true;break;}
   }
  }
  if(!potential)return;
  // Use baseline candidate generation and safety decisions. Only exact unaccented
  // alternatives participate in higher-order decoding; literal, spelling, Unicode and explicit codec are frozen.
  const lists=chain.map(p=>{
   const original={word:p.output??p.raw,id:this.lm.ids.get(norm(p.output??p.raw))??-1,route:p.route,cost:0};
   if(p.route!=='accentless')return [original];
   return [original,...this.options(p,false).filter(o=>o.route==='accentless'&&o.word!==original.word).slice(0,31)];
  });
  const width=32;
  function historyStep(h,o){return o.id<0?[]:[...h,norm(o.word)].slice(-4)}
  const step=(state,o,original)=>{
   const e=o.id<0?{bonus:0,order:1}:this.context.evidence(state.history,norm(o.word));
   const probability=state.last<0||o.id<0?Math.log(this.lm.probability(o.id)):this.lm.transition(state.last,o.id);
   return {history:historyStep(state.history,o),last:o.id,score:state.score+probability+e.bonus-(o.word===original.word?0:0.6),order:Math.max(state.order,e.order),node:{o,prev:state.node}};
  };
  let beam=[{history:[],last:-1,score:0,order:1,node:null}],baseline=beam[0];
  for(const list of lists){
   baseline=step(baseline,list[0],list[0]);
   const next=new Map();
   for(const state of beam)for(const o of list){const s=step(state,o,list[0]);const key=s.history.join(' ')+'|'+s.last;const previous=next.get(key);if(!previous||s.score>previous.score)next.set(key,s);}
   beam=[...next.values()].sort((a,b)=>b.score-a.score||cmp(a.history.join(' '),b.history.join(' '))).slice(0,width);
  }
  const best=beam[0];if(!best||best.order<3||best.score<baseline.score+1.1)return;
  const path=[];for(let node=best.node;node;node=node.prev)path.push(node.o);path.reverse();
  // Re-evaluate changes locally in the chosen path. A change must have direct 3–5 gram
  // evidence in a window containing the changed token. Pruned beams are not calibrated confidence.
  for(let i=0;i<chain.length;i++){
   const p=chain[i],o=path[i];if(p.route!=='accentless'||o.word===p.output)continue;
   let order=1;
   for(let end=i;end<Math.min(path.length,i+5);end++)for(let n=3;n<=5&&end-n+1>=0;n++){
    if(end-n+1>i)continue;const part=path.slice(end-n+1,end+1);if(part.some(a=>a.id<0))continue;
    const key=part.map(a=>norm(a.word)).join(' ');if(this.context.maps[n-1].has(key))order=Math.max(order,n);
   }
   if(order<3)continue;
   p.candidates=[...new Set([o.word,p.output,...(p.candidates||[])])].slice(0,8);
   // Higher-order model is still a pilot: suggest, and auto-apply only outside cautious mode.
   p.contextOrder=order;p.review=true;p.margin=null;if(!this.cautious){p.output=o.word;p.route='accentless-ngram';}
  }
 }
 decode(raw,options={}){
  this.useContext=options.order!==2;this.cautious=!!options.cautious;
  const result=super.decode(raw,options);result.engine=this.useContext?'v0.2-ngram5':'v0.1-bigram';result.maxOrder=this.useContext?5:2;
  if(!this.useContext)return result;
  // Curated error entries provide review suggestions; they never auto-replace an entire phrase.
  result.spellingSuggestions=[];
  for(const [input,target] of this.spelling){if(norm(raw)===input)result.spellingSuggestions.push(target);}
  const history=[];for(const p of result.parts){if(p.kind==='gap')continue;if(p.route==='protected'||p.route==='literal'||p.route?.startsWith('unknown')||p.review){history.length=0;continue;}if(p.kind==='word'||p.kind==='cvnss')history.push(norm(p.output??p.raw));else history.length=0;}
  const predictions=[];let maxOrder=2;
  if(history.length){
   const initial=this.context.next(history);
   if(initial.order>=3){
    for(const start of initial.rows.slice(0,5)){
     const words=[start.word];let h=[...history,start.word];
     for(let i=0;i<3;i++){const n=this.context.next(h);if(n.order<3||!n.rows.length)break;words.push(n.rows[0].word);h.push(n.rows[0].word);}
     predictions.push(start.word);if(words.length>1)predictions.push(words.join(' '));
    }maxOrder=initial.order;
   }
  }
  result.prediction=[...new Set([...predictions,...result.prediction])].slice(0,6);result.predictionOrder=maxOrder;
  const last=result.parts.at(-1);result.entitySuggestions=last?.kind==='word'&&last.raw.length>=2?this.entities.filter(e=>fold(e).startsWith(fold(last.raw))&&e!==last.raw).slice(0,5):[];
  return result;
 }
}
return {VinKeyV2,ContextModel};
})(typeof module==='object'?require('./vinkey-core.js'):root.VinKeyCore,typeof module==='object'?require('./restorer-core.js'):root.RestorationCore);if(typeof module==='object')module.exports=api;else root.VinKeyV2=api;})(globalThis);
