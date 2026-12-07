'use strict';const fs=require('node:fs'),path=require('node:path');const root=__dirname;const read=p=>fs.readFileSync(path.join(root,p),'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);const write=(p,v)=>fs.writeFileSync(path.join(root,p),v);const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();const compiler=function compiler(rows,seedRows){
 const maps=Array.from({length:5},()=>new Map()),lex=new Map();let tokens=0, sentences=0;const seen=new Set();
 for(const row of [...rows,...seedRows]){
  if(row.split!=='train')throw Error('non-train record');
  const line=row.text.normalize('NFC').toLowerCase().trim();if(seen.has(line))continue;seen.add(line);sentences++;
  // Only letter runs; punctuation, identifiers and numbers terminate context.
  const runs=line.match(/[\p{L}\p{M}]+(?:[ \t]+[\p{L}\p{M}]+)*/gu)||[];
  for(const run of runs){const w=run.split(/[ \t]+/).filter(Boolean);tokens+=w.length;
   for(let i=0;i<w.length;i++){lex.set(w[i],(lex.get(w[i])||0)+1);for(let n=1;n<=5&&n<=i+1;n++){const key=w.slice(i+1-n,i+1).join(' ');maps[n-1].set(key,(maps[n-1].get(key)||0)+1)}}}
 }
 // Preserve observed counts; prune singletons except 3–5 grams from seed and selected corpus via bounded counts.
 const seedKeys=new Set();for(const row of seedRows){const w=row.text.toLowerCase().split(' ');for(let i=0;i<w.length;i++)for(let n=1;n<=5&&i+n<=w.length;n++)seedKeys.add(w.slice(i,i+n).join(' '));}
 const cmp=(a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0;
 const grams=maps.map((m,i)=>[...m].filter(([k,v])=>i===0||v>=2||seedKeys.has(k)).sort(cmp));
 return {format:'vinkey-ngram/2',maxOrder:5,training:{sentences,tokens,sourceRows:rows.length,seedRows:seedRows.length},observed:maps.map(m=>m.size),retained:grams.map(a=>a.length),grams};
};const train=read('03-context/ud-vtb-train.jsonl'),seed=read('03-context/seed-train.jsonl');const pack=compiler(train,seed);write('03-context/ngram-v2.json',JSON.stringify(pack)+'\n');write('02-lexicon/wordlist.jsonl',pack.grams[0].map(([text,count])=>JSON.stringify({text,count,ascii:fold(text),quality:'corpus-observed'})).join('\n')+'\n');write('02-lexicon/phrases.jsonl',pack.grams.slice(1).flat().filter(([w,c])=>c>=2).map(([text,count])=>JSON.stringify({text,count,quality:'corpus-observed'})).join('\n')+'\n');console.log(JSON.stringify({training:pack.training,retained:pack.retained}));module.exports={compiler};
