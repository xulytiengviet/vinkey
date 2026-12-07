/* IndexedDB per-profile storage. No network, no fallback to persistent plaintext localStorage. */
(function(root){
'use strict';
const P=root.VinKeyPersonal;
function open(){return new Promise((resolve,reject)=>{const q=indexedDB.open('vinkey-personal-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('profiles');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('IndexedDB blocked'));});}
function tx(db,profile,fn){if(!P.PROFILES.includes(profile))return Promise.reject(Error('Invalid profile'));return new Promise((resolve,reject)=>{const t=db.transaction('profiles',fn?'readwrite':'readonly'),store=t.objectStore('profiles'),q=store.get(profile);let state; q.onsuccess=()=>{try{state=P.validate(q.result??P.empty());if(fn){state=P.validate(fn(state));store.put(state,profile);}}catch(e){t.abort();reject(e);}};t.oncomplete=()=>resolve(state);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Storage transaction aborted'));});}
root.VinKeyMemory={open,load:(db,id)=>tx(db,id),change:(db,id,e)=>tx(db,id,s=>P.update(s,e)),replace:(db,id,s)=>tx(db,id,()=>P.validate(s))};
})(globalThis);
