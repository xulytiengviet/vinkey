'use strict';
// Local-only intake. No network, no automatic publication or training.
const fs=require('node:fs'),fsp=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),readline=require('node:readline'),E=require('./engine.cjs');
const ALLOWED=new Set(['CC0-1.0','Public-Domain','CC-BY-4.0','CC-BY-SA-4.0','MIT','Apache-2.0']);
function validate(m){
 if(!m||!ALLOWED.has(m.license)||m.rightsApproved!==true||typeof m.evidence!=='string'||!m.evidence.trim()||typeof m.source!=='string'||!m.source.trim()||typeof m.revision!=='string'||!m.revision.trim()||!['text','gao-jsonl'].includes(m.format)||!(/^[a-f0-9]{64}$/.test(m.sha256||'')))throw Error('Missing approved rights, provenance, format or SHA-256');
 if(m.format==='text'&&(!m.documentId||!['train','validation','test'].includes(m.split)))throw Error('Text input requires a real document ID and explicit document split; do not assign one giant mixed archive as a document');
 return m;
}
async function sha(p){const h=crypto.createHash('sha256');for await(const b of fs.createReadStream(p))h.update(b);return h.digest('hex');}
function clean(text){
 if(typeof text!=='string'||text.length>3000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/u.test(text))return null;
 const s=text.normalize('NFC').replace(/\s+/g,' ').trim();
 if(!s||/https?:\/\/|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b(?:\+?84|0)\d{8,10}\b|\b\d{12}\b/i.test(s)||!/[\u1ea0-\u1ef9ăâđêôơưáàéèíìóòúùýỳ]/i.test(s))return null;
 return s;
}
async function run(input,manifest,out){
 const m=validate(JSON.parse(await fsp.readFile(manifest,'utf8')));if(await sha(input)!==m.sha256)throw Error('Input checksum mismatch');
 const root=path.resolve('build/imports');await fsp.mkdir(root,{recursive:true});const dir=await fsp.realpath(root),target=path.resolve(out);
 if(path.dirname(target)!==root||!target.endsWith('.jsonl')||await fsp.realpath(path.dirname(target))!==dir)throw Error('Output must be a direct JSONL file in build/imports/ (ignored by Git)');
 const temp=target+'.partial';let file,accepted=0,rejected=0,lineNo=0;const docs=new Map(),seen=new Set();
 const holdout=new Set();for(const p of ['data/03-context/ud-vtb-dev.jsonl','data/expansion/validation.jsonl'])for(const line of fs.readFileSync(p,'utf8').trim().split(/\r?\n/))holdout.add(E.bare(E.key(JSON.parse(line).text)));
 try{
 file=await fsp.open(temp,'wx');for await(const line of readline.createInterface({input:fs.createReadStream(input),crlfDelay:Infinity})){
  lineNo++;let text=line,document=m.documentId,split=m.split,locator=String(lineNo);
  if(m.format==='gao-jsonl'){
   let row;try{row=JSON.parse(line)}catch{rejected++;continue;}
   if(!row.doc_id||typeof row.text!=='string'||!row.source_locator||!row.license_evidence||!['open','permissive_attribution','permissive-attribution'].includes(row.license_class)||row.license!==m.license||!['train','validation','test'].includes(row.split)){rejected++;continue;}
   // Explicit per-document SPDX and split are required in this adapter; Gao raw exports need a reviewed mapping.
   text=row.text;document=String(row.doc_id);split=row.split;locator=String(row.source_locator);
  }
  if(docs.has(document)&&docs.get(document)!==split)throw Error('Cross-split document: '+document);docs.set(document,split);
  const s=clean(text),k=s&&E.key(s);if(!k||seen.has(k)||(split==='train'&&holdout.has(E.bare(k)))){rejected++;continue;}seen.add(k);
  await file.write(JSON.stringify({id:m.source+':'+locator,document,source:m.source,revision:m.revision,license:m.license,split,text:s})+'\n');accepted++;
 }
 await file.close();file=null;await fsp.link(temp,target);await fsp.unlink(temp);
 console.log(JSON.stringify({accepted,rejected,documents:docs.size,output:target,quality:'local candidate; manual rights and PII review required; not auto-admitted'},null,2));
 }catch(e){if(file)await file.close();await fsp.unlink(temp).catch(()=>{});throw e;}
}
if(require.main===module){if(process.argv.length!==5){console.error('Usage: node data/expansion/import-local.cjs INPUT MANIFEST build/imports/NAME.jsonl');process.exitCode=1;}else run(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});}
module.exports={validate,clean};
