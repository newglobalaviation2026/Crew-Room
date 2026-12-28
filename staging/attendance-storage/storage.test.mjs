import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, deleteDoc, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const projectId='demo-global-aviation-subscription';
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:18480,rules:readFileSync('firestore.rules','utf8')},storage:{host:'127.0.0.1',port:18499,rules:readFileSync('storage.rules','utf8')}});
let n=0;
const tenant='global-aviation-attendance';
const user=(id,role)=>env.authenticatedContext('auth-'+id,{attendanceTenant:tenant,attendanceRole:role,attendanceId:id}).storage();
const admin=user('admin','admin'),employee=user('e1','user'),other=user('e2','user'),news=user('news','news_admin'),anon=env.unauthenticatedContext().storage();
const png=new Uint8Array([137,80,78,71,13,10,26,10]);
const path='attendance-media/logs/e1/test.png';
const t=Date.now(),active={plan:'trial_7',periodStart:Timestamp.fromMillis(t-60000),expiresAt:Timestamp.fromMillis(t+3600000)};
async function license(data){await env.withSecurityRulesDisabled(async ctx=>{const d=doc(ctx.firestore(),'skyopsSubscription/license');if(data)await setDoc(d,data);else await deleteDoc(d)})}
async function run(label,fn){await fn();n++;console.log('PASS',label)}
try{
 await license(active);
 await run('active admin directory create',()=>assertSucceeds(uploadBytes(ref(admin,'attendance-media/directory/profile.png'),png,{contentType:'image/png'})));
 await run('active employee own photo create',()=>assertSucceeds(uploadBytes(ref(employee,path),png,{contentType:'image/png'})));
 await run('active employee own photo read',()=>assertSucceeds(getBytes(ref(employee,path))));
 await run('active unrelated employee read denied',()=>assertFails(getBytes(ref(other,path))));
 await run('active administrator read',()=>assertSucceeds(getBytes(ref(admin,path))));
 await run('active employee admin directory write denied',()=>assertFails(uploadBytes(ref(employee,'attendance-media/directory/e.png'),png,{contentType:'image/png'})));
 await run('active wrong MIME denied',()=>assertFails(uploadBytes(ref(employee,'attendance-media/logs/e1/a.txt'),png,{contentType:'text/plain'})));
 await run('active zero length denied',()=>assertFails(uploadBytes(ref(employee,'attendance-media/logs/e1/empty.png'),new Uint8Array(),{contentType:'image/png'})));
 await run('active oversized payload denied',()=>assertFails(uploadBytes(ref(employee,'attendance-media/logs/e1/large.png'),new Uint8Array(5*1024*1024+1),{contentType:'image/png'})));
 await run('active overwrite denied',()=>assertFails(uploadBytes(ref(employee,path),png,{contentType:'image/png'})));
 await run('active delete denied',()=>assertFails(deleteObject(ref(admin,path))));
 await run('active news administrator create',()=>assertSucceeds(uploadBytes(ref(news,'attendance-media/news/item.png'),png,{contentType:'image/png'})));
 await run('active employee read news',()=>assertSucceeds(getBytes(ref(employee,'attendance-media/news/item.png'))));
 await run('active employee write news denied',()=>assertFails(uploadBytes(ref(employee,'attendance-media/news/no.png'),png,{contentType:'image/png'})));
 await run('anonymous read denied',()=>assertFails(getBytes(ref(anon,path))));
 for(const [name,l] of [['expired',{...active,expiresAt:Timestamp.fromMillis(t-1000)}],['future start',{...active,periodStart:Timestamp.fromMillis(t+60000)}],['unknown plan',{...active,plan:'unknown'}],['malformed expiry',{...active,expiresAt:'tomorrow'}],['missing',null]]){
   await license(l);
   await run(name+' direct admin read denied',()=>assertFails(getBytes(ref(admin,path))));
   await run(name+' direct employee create denied',()=>assertFails(uploadBytes(ref(employee,'attendance-media/logs/e1/denied-'+name+'.png'),png,{contentType:'image/png'})));
 }
 await license({...active,plan:'lifetime',expiresAt:null});
 await run('lifetime active read',()=>assertSucceeds(getBytes(ref(employee,path))));
 await license({...active,plan:'12_months'});
 await run('renewed annual active read',()=>assertSucceeds(getBytes(ref(employee,path))));
 assert.equal(n,27);
 console.log('PASS all '+n+' scenarios (demo project only)');
}finally{await env.cleanup()}
