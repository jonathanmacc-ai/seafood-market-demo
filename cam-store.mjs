// One transaction per version. Draft and manual snapshots never share a key.
let db;
async function transaction(mode,request){
  if(!db)db=await new Promise((resolve,reject)=>{
    const r=indexedDB.open('fish-market-postofficecam',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('boards',{keyPath:'key'});
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('boards',mode),result=request(tx.objectStore('boards'));
    tx.oncomplete=()=>resolve(result.result);
    tx.onabort=()=>reject(tx.error);
  });
}
export const put=entry=>transaction('readwrite',store=>store.put(entry));
export const list=async()=> (await transaction('readonly',store=>store.getAll())).sort((a,b)=>b.at-a.at);
export const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
