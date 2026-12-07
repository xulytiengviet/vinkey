/* VinKey 0.2.2: local, opt-in, confirmation-only personalization. */
(function(root){
'use strict';
const packs=typeof module==='object'?require('./data/domains/packs.js'):root.VinKeyDomains;
const SCHEMA=1,MAX=1500,PROFILES=['default','work','research'],DAY=86400000;
const norm=s=>s.normalize('NFC').toLowerCase().trim();
const fold=s=>norm(s).normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
const clean=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&s===s.trim()&&!/[\p{Cc}\p{Cf}]/u.test(s);
const sensitive=s=>/https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\d{6,}|(?:password|passwd|api[_ -]?key|secret|token)\s*[:=]/i.test(s);
const safeText=(s,n)=>clean(s,n)&&!sensitive(s);
const keyOK=s=>safeText(s,48)&&/^[\p{L}\p{M}\d _-]+$/u.test(s);
const wordOK=s=>safeText(s,96)&&/^[\p{L}\p{M}\d ._+-]+$/u.test(s);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const domainOK=d=>Object.hasOwn(packs,d);
const empty=()=>({schema:SCHEMA,enabled:false,learning:false,domain:'general',entries:[],choices:[],grams:[]});
function validate(s){
 if(!s||s.schema!==SCHEMA||typeof s.enabled!=='boolean'||typeof s.learning!=='boolean'||!domainOK(s.domain)||!Array.isArray(s.entries)||!Array.isArray(s.choices)||!Array.isArray(s.grams)||s.entries.length>MAX||s.choices.length>MAX||s.grams.length>MAX)throw Error('Invalid personal profile');
 const entries=s.entries.map(r=>{if(!keyOK(r.alias)||!wordOK(r.text)||!domainOK(r.domain)||!['word','snippet'].includes(r.kind))throw Error('Invalid entry');return {alias:norm(r.alias),text:r.text.normalize('NFC'),domain:r.domain,kind:r.kind};});
 const stats=(rows,gram)=>rows.map(r=>{if(!keyOK(r.key)||!wordOK(r.text)||!domainOK(r.domain)||!Number.isInteger(r.count)||r.count<1||r.count>10000||!Number.isSafeInteger(r.at)||r.at<0||r.at>Date.now()+DAY||(!gram&&r.context!==''&&!wordOK(r.context)))throw Error('Invalid feedback');return {key:norm(r.key),text:r.text.normalize('NFC'),domain:r.domain,...(!gram?{context:norm(r.context)}:{}),count:r.count,at:r.at};});
 const choices=stats(s.choices,false),grams=stats(s.grams,true);
 for(const [rows,id] of [[entries,r=>[r.domain,r.alias,r.kind].join('|')],[choices,r=>[r.domain,r.key,r.context,r.text].join('|')],[grams,r=>[r.domain,r.key,r.text].join('|')]])if(new Set(rows.map(id)).size!==rows.length)throw Error('Duplicate personal record');
 return {schema:SCHEMA,enabled:s.enabled,learning:s.enabled&&s.learning,domain:s.domain,entries,choices,grams};
}
function update(s,e,now=Date.now()){
 s=validate(s);if(!e||typeof e.type!=='string')throw Error('Invalid event');
 if(e.type==='settings'){if(typeof e.enabled!=='boolean'||typeof e.learning!=='boolean'||!domainOK(e.domain))throw Error('Invalid settings');return {...s,enabled:e.enabled,learning:e.enabled&&e.learning,domain:e.domain};}
 if(e.type==='reset')return empty();
 if(e.type==='put'){const r={alias:norm(e.alias||''),text:e.text,domain:e.domain,kind:e.kind};s.entries=s.entries.filter(x=>!(x.alias===r.alias&&x.domain===r.domain&&x.kind===r.kind));s.entries.push(r);return validate(s);}
 if(e.type==='delete'){s.entries=s.entries.filter(x=>!(x.alias===e.alias&&x.domain===e.domain&&x.kind===e.kind));return s;}
 if(e.type==='forget'){s.choices=[];s.grams=[];return s;}
 if(!s.enabled||!s.learning)return s;
 if(e.type!=='choose'&&e.type!=='predict')throw Error('Unknown event');
 if(!keyOK(e.key)||!wordOK(e.text)||!domainOK(e.domain)||e.domain!==s.domain||(!(!e.context||wordOK(e.context))))return s;
 const list=e.type==='choose'?s.choices:s.grams;
 const r={key:norm(e.key),text:e.text.normalize('NFC'),domain:e.domain,...(e.type==='choose'?{context:norm(e.context||'')}:{}),count:1,at:now};
 const i=list.findIndex(x=>x.key===r.key&&x.text===r.text&&x.domain===r.domain&&x.context===r.context);
 if(i>=0){r.count=Math.min(10000,list[i].count+1);list.splice(i,1);}
 list.push(r);if(list.length>MAX)list.sort((a,b)=>b.at-a.at||b.count-a.count).splice(MAX);
 return validate(s);
}
function context(parts,i){for(let j=i-1;j>=0;j--){const p=parts[j];if(p.kind==='gap')continue;if(p.kind==='word'&&!['protected','literal'].includes(p.route)&&!p.review&&wordOK(p.output??p.raw))return norm(p.output??p.raw);break;}return '';}
const weight=(r,now)=>Math.log1p(r.count)*Math.pow(.5,Math.max(0,now-r.at)/(90*DAY));
function personalize(result,raw,state,now=Date.now()){
 const s=validate(state);if(!s.enabled)return result;
 const active=s.domain,entries=s.entries.filter(r=>r.domain==='general'||r.domain===active);
 const terms=packs[active],domainWords=new Set(terms.flatMap(t=>t.split(' ').map(norm)));
 for(let i=0;i<result.parts.length;i++){
  const p=result.parts[i];if(p.kind!=='word'||!['accentless','accentless-ngram','unknown','review-spelling','review-telex','review-vni'].includes(p.route)||!keyOK(p.raw))continue;
  const key=norm(p.raw),ctx=context(result.parts,i),scores=new Map(),existing=p.candidates||[p.output??p.raw];
  existing.forEach((w,j)=>scores.set(w,1-j*.05+(domainWords.has(norm(w))?.25:0)));
  for(const r of entries)if(r.kind==='word'&&r.alias===key)scores.set(r.text,8);
  for(const r of s.choices)if(r.key===key&&r.domain===active&&(!r.context||r.context===ctx))scores.set(r.text,(scores.get(r.text)||0)+Math.min(5,weight(r,now)*(r.context?2:1)));
  const ordered=[...scores].sort((a,b)=>b[1]-a[1]||cmp(a[0],b[0])).map(x=>x[0]).slice(0,8);
  p.candidates=ordered; // never silently rewrite global output
 }
 const lastIndex=result.parts.findLastIndex(p=>p.kind!=='gap'),last=result.parts[lastIndex],end=last?.start+last?.raw.length===raw.length;
 result.personalSuggestions=[];
 if(end&&last?.kind==='word'&&keyOK(last.raw)&&!['protected','literal','unicode'].includes(last.route)){
  // Find matching alias or phrase suffix without retaining the full document.
  for(const r of entries){const tail=raw.slice(Math.max(0,raw.length-r.alias.length));if(norm(tail)===r.alias&&(raw.length===r.alias.length||/\s/.test(raw[raw.length-r.alias.length-1]))){
   const start=raw.length-r.alias.length,span=result.parts.filter(p=>p.start>=start);if(span.every(p=>p.kind==='word'||p.kind==='gap')&&span.every(p=>!['protected','literal','unicode','cvnss'].includes(p.route)))result.personalSuggestions.push({start,length:r.alias.length,text:r.text,kind:r.kind});
  }}
  for(const t of terms)if(fold(t).startsWith(fold(last.raw))&&fold(last.raw).length>=2&&norm(t)!==norm(last.raw))result.personalSuggestions.push({start:last.start,length:last.raw.length,text:t,kind:'domain'});
 }
 result.personalSuggestions=result.personalSuggestions.slice(0,8);
 if(last?.kind==='word'&&!last.review&&!['protected','literal','unknown'].includes(last.route)&&wordOK(last.output??last.raw)){
  const history=[];for(let i=lastIndex;i>=0&&history.length<4;i--){const p=result.parts[i];if(p.kind==='gap')continue;if(p.kind!=='word'||p.review||['protected','literal','unknown'].includes(p.route)||!wordOK(p.output??p.raw))break;history.unshift(norm(p.output??p.raw));}
  const keys=history.map((_,i)=>history.slice(i).join(' ')),learned=s.grams.filter(r=>r.domain===active&&keys.includes(r.key)).sort((a,b)=>b.key.split(' ').length-a.key.split(' ').length||weight(b,now)-weight(a,now)).map(r=>r.text);
  const domainNext=[];for(const t of terms){const w=t.split(' ');for(let k=Math.min(history.length,w.length-1);k>=1;k--)if(w.slice(0,k).map(norm).join(' ')===history.slice(-k).join(' ')){domainNext.push(w.slice(k).join(' '));break;}}
  result.prediction=[...new Set([...learned,...domainNext,...result.prediction])].slice(0,6);
  result.personalContext=keys[0]||'';
 }
 result.personalized=true;result.domain=active;return result;
}
const api={empty,validate,update,personalize,context,packs,PROFILES,MAX,sensitive};if(typeof module==='object')module.exports=api;else root.VinKeyPersonal=api;
})(globalThis);
