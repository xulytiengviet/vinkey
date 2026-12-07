/* VinKey v0.2.1: optional expanded context; data-derived aliases are review-only. */
(function(root){
'use strict';
const V=typeof module==='object'?require('./vinkey-v2.js'):root.VinKeyV2;
const R=typeof module==='object'?require('./restorer-core.js'):root.RestorationCore;
const norm=s=>s.normalize('NFC').toLowerCase(),fold=s=>R.strip(norm(s));
class VinKeyExpansion extends V.VinKeyV2{
 constructor(model,baseline,expansion,opts={}){
  super(model,baseline,opts);this.baseContext=this.context;this.expandedContext=new V.ContextModel(expansion);
  this.baseEntities=this.entities;this.expandedEntities=[...new Set([...this.entities,...(opts.names||[]).map(x=>x.text)])];
  this.expandedAliases=new Map();this.aliasCount=0;
  for(const r of opts.aliases||[]){
   if(!r.roundtrip||!r.unicode||!Number.isSafeInteger(r.count)||r.count<2)throw Error('invalid expansion alias');
   this.aliasCount++;
   for(const k of new Set([r.ascii,...r.telex,...r.vni].map(norm))){
    if(!this.expandedAliases.has(k))this.expandedAliases.set(k,[]);this.expandedAliases.get(k).push(r);
   }
  }
  for(const a of this.expandedAliases.values())a.sort((x,y)=>y.count-x.count||(x.unicode<y.unicode?-1:1));
 }
 decode(raw,options={}){
  const expanded=options.order===6;
  this.context=expanded?this.expandedContext:this.baseContext;this.entities=expanded?this.expandedEntities:this.baseEntities;
  const result=super.decode(raw,{...options,order:expanded?5:options.order});
  if(!expanded)return result;
  result.engine='v0.2.1-expansion';result.aliasCount=this.aliasCount;
  for(const p of result.parts){
   if(p.kind!=='word'||!['accentless','unknown','review-spelling','review-telex','review-vni','accentless-ngram'].includes(p.route))continue;
   if(fold(p.raw)!==norm(p.raw))continue;
   const words=(this.expandedAliases.get(norm(p.raw))||[]).slice(0,8).map(r=>/^\p{Lu}/u.test(p.raw)?r.unicode[0].toUpperCase()+r.unicode.slice(1):r.unicode);
   p.candidates=[...new Set([p.output??p.raw,...words,...(p.candidates||[])])].slice(0,8);
  }
  return result;
 }
}
const api={VinKeyExpansion};if(typeof module==='object')module.exports=api;else root.VinKeyExpansion=api;
})(globalThis);
