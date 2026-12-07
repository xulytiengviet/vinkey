'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),E=require('./engine.cjs'),R=require('../../restorer-core'),C=require('../../converter'),B=require('../../vinkey-core');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),lines=p=>read(p).trim().split(/\r?\n/).filter(Boolean).map(JSON.parse),jsonl=a=>a.map(x=>JSON.stringify(x)).join('\n')+'\n';
const blob=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const base='data/expansion/',allow=new Set(['CC-BY-4.0','Public-Domain','MIT']);
const output={};let rows=[],names=[],verified=0;
for(const [lock,stage] of [['react-a.json','stage-a.jsonl'],['react-b-literature-names.json','stage-b.jsonl']]){
 const batch=[];
 for(const s of JSON.parse(read(base+'locks/'+lock))){
  if(!allow.has(s.license)||!s.ref||!s.blob||!s.repo||!s.local.startsWith(base+'raw/')||s.local.includes('..'))throw Error('unapproved source');
  const raw=read(s.local);if(blob(raw)!==s.blob)throw Error('source blob mismatch '+s.local);verified++;
  if(s.kind==='name-components'){if(s.split!=='lexicon')throw Error('invalid name partition');names.push(...E.nameComponents(raw));}
  else {if(!['train','validation'].includes(s.split))throw Error('invalid split');batch.push(...E.extract(raw,s));}
 }
 rows.push(...batch);output[base+stage]=jsonl(batch);
}
output['data/05-entity/name-components-v021.jsonl']=jsonl([...new Set(names)].sort().map(text=>({text,source:'duyet/vietnamese-namedb',quality:'suggestion-only'})));
const oldTrain=[...lines('data/03-context/ud-vtb-train.jsonl'),...lines('data/03-context/seed-train.jsonl')],oldDev=lines('data/03-context/ud-vtb-dev.jsonl'),val=rows.filter(r=>r.split==='validation'),train=rows.filter(r=>r.split==='train'),prepared=E.prepare(train,val,oldTrain,oldDev),pack=E.compile(JSON.parse(read('data/03-context/ngram-v2.json')),prepared.rows);
const candidates=pack.grams[0].filter(([w,c])=>c>=2&&/^[a-zăâđêôơư\u00e0-\u00ff\u1ea0-\u1ef9]{1,12}$/u.test(w)).map(([w,count])=>{const code=C.fromCqn(w).cvss;return {unicode:w,ascii:R.strip(w),cvnss:code,roundtrip:!!code&&C.candidatesForWord(code).includes(w),telex:B.aliases(w,'telex'),vni:B.aliases(w,'vni'),count,quality:'observed-suggestion-only'};});
const passed=candidates.filter(x=>x.roundtrip&&/^[a-z]+$/i.test(x.cvnss));
const report={schema:'vinkey-expansion-report/1',rawSegments:rows.length,trainBeforeDedup:train.length,validationSegments:val.length,retainedTrainSegments:prepared.rows.length,duplicate:prepared.duplicate,blockedHeldout:prepared.heldout,newTokens:pack.training.expansionTokens,retained:pack.retained,observedNew:pack.observed,candidatesReviewed:candidates.length,codecCandidates:passed.length,excludedCandidates:candidates.length-passed.length,quality:'corpus-observed; not human gold; roundtrip is not phonotactic validation',attribution:'UD-VTB CC BY-SA 4.0; React docs CC BY 4.0; public-domain literature, see locks'};
Object.assign(output,{[base+'train.jsonl']:jsonl(prepared.rows),[base+'validation.jsonl']:jsonl(val),'data/03-context/ngram-v021.json':JSON.stringify(pack)+'\n','data/04-typing/expansion-aliases.jsonl':jsonl(passed),[base+'report.json']:JSON.stringify(report,null,2)+'\n'});
for(const [p,s] of Object.entries(output)){if(process.argv.includes('--write'))fs.writeFileSync(path.join(root,p),s);else if(read(p)!==s)throw Error('non-reproducible '+p);}
console.log(JSON.stringify({verifiedSourceBlobs:verified,generatedFiles:Object.keys(output).length,...report},null,2));
