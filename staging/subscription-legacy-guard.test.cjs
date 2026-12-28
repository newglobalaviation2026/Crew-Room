const {test}=require('node:test'), assert=require('node:assert/strict');
const {stateOf,mount}=require('../subscription-legacy-guard.js');
const active={plan:'trial_7',periodStart:1000,expiresAt:2000};
for(const [label,license,now,expect] of [
 ['active trial',active,1500,'active'],['exact expiry',active,2000,'expired'],['expired',active,2001,'expired'],
 ['future period',active,999,'unverified'],['missing license',null,1500,'unverified'],['invalid plan',{...active,plan:'other'},1500,'unverified'],
 ['invalid period',{...active,expiresAt:1000},1500,'unverified'],['lifetime',{...active,plan:'lifetime',expiresAt:null},20000,'active'],
 ['invalid lifetime',{...active,plan:'lifetime'},1500,'unverified'],['annual',{...active,plan:'12_months'},1500,'active']
])test(label,()=>assert.equal(stateOf(license,now),expect));
function harness(){let auth,listener,fail,clock=1500,seq=0;const timers=new Map();
 const g=mount({watchAuth:f=>auth=f,watchLicense:(f,e)=>{listener=f;fail=e;return ()=>{}},render:()=>{},now:()=>clock,
  setTimer:(f,ms)=>{const id=++seq;timers.set(id,{f,ms});return id},clearTimer:id=>timers.delete(id)});
 return {g,login:u=>auth(u),receive:(data,metadata={})=>listener({exists:()=>!!data,data:()=>data,metadata}),fail:()=>fail(),advance:t=>{clock=t;for(const {f} of [...timers.values()])f()},timers};
}
test('direct UI waits for verified license',async()=>{const h=harness();h.login({uid:'test'});const p=h.g.requireActive();h.receive(active,{fromCache:true});assert.equal(h.g.getState(),'checking');h.receive(active,{hasPendingWrites:true});assert.equal(h.g.getState(),'checking');h.receive(active);await p;assert.equal(h.g.getState(),'active')});
test('direct UI expires automatically',async()=>{const h=harness();h.login({uid:'test'});h.receive(active);h.advance(2000);assert.equal(h.g.getState(),'expired');await assert.rejects(h.g.requireActive())});
test('expired direct UI rejects on open',async()=>{const h=harness();h.login({uid:'test'});h.receive({...active,expiresAt:1400});assert.equal(h.g.getState(),'expired');await assert.rejects(h.g.requireActive())});
test('subscription read failure locks UI',async()=>{const h=harness();h.login({uid:'test'});h.receive(active);h.fail();assert.equal(h.g.getState(),'unverified');await assert.rejects(h.g.requireActive())});
test('sign out removes active permit',async()=>{const h=harness();h.login({uid:'test'});h.receive(active);h.login(null);assert.equal(h.g.getState(),'signed-out');await assert.rejects(h.g.requireActive())});
test('anonymous account denied',async()=>{const h=harness();h.login({isAnonymous:true});assert.equal(h.g.getState(),'unverified');await assert.rejects(h.g.requireActive())});
