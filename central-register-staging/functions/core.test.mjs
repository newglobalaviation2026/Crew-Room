import test from 'node:test';
import assert from 'node:assert/strict';
import {execute,TABLES} from './core.mjs';
function fixture(){
  const data={
    [TABLES.profiles]:{
      pilot:{active:true,role:'user',name:'Test Pilot',rank:'Captain',position:'PIC',email:'not-returned@example.invalid'},
      other:{active:true,role:'user',name:'Other Pilot'}, admin:{active:true,role:'admin',name:'Admin'},
      super:{active:true,role:'superadmin',name:'Super'}, pending:{active:false,role:'user',name:'Pending'}
    },
    [TABLES.crew]:{pilot:{licenseNo:'DEMO'}},
    [TABLES.aircraft]:{'PK-TEST':{type:'Test',active:true},'PK-OLD':{type:'Old',active:false}},
    [TABLES.signatures]:{pilot:{signature:'test-only',version:1}}
  };
  const writes=[];
  const tx={get:async(t,k)=>data[t]?.[k],list:async(t,f,v)=>Object.entries(data[t]||{}).filter(([k,d])=>!f||d[f]===v).map(([id,data])=>({id,data})),set:(t,k,d)=>{writes.push([t,k]);data[t][k]=d}};
  return {writes,data,run:(verifiedUid,method,path,body)=>execute({verifiedUid,method,path,body,transaction:fn=>fn(tx),now:()=>1})};
}
const rejects=(f,status)=>assert.rejects(f,{status});
test('only active users can access registers',async()=>{const x=fixture();await rejects(x.run('pending','GET','/crew'),403);await rejects(x.run('unknown','GET','/aircraft'),403)});
test('directory is projected, active only; no email or role leakage',async()=>{const x=fixture();const result=await x.run('pilot','GET','/crew');assert.equal(result.items.length,4);const p=result.items.find(p=>p.uid==='pilot'); assert.deepEqual(p,{uid:'pilot',name:'Test Pilot',rank:'Captain',position:'PIC',licenseNo:'DEMO'})});
test('signature isolated from ordinary admin and other pilots',async()=>{const x=fixture();assert.equal((await x.run('pilot','GET','/signature/pilot')).signature,'test-only');assert.equal((await x.run('super','GET','/signature/pilot')).signature,'test-only');await rejects(x.run('other','GET','/signature/pilot'),403);await rejects(x.run('admin','GET','/signature/pilot'),403);await rejects(x.run('super','GET','/signature'),405)});
test('aircraft active-only for operational users',async()=>{const x=fixture();assert.equal((await x.run('pilot','GET','/aircraft')).items.length,1);assert.equal((await x.run('super','GET','/aircraft')).items.length,2)});
test('only superadmin edits central; no operational writes',async()=>{const x=fixture();for(const role of ['pilot','admin','pending']) await rejects(x.run(role,'PUT','/crew/pilot',{licenseNo:'A'}),403);await x.run('super','PUT','/crew/pilot',{licenseNo:'A'});await x.run('super','PUT','/aircraft/PK-TEST',{type:'Demo',active:true});await x.run('super','PUT','/signature/pilot',{signature:''});assert.equal(x.data[TABLES.signatures].pilot.version,2);assert.deepEqual(x.writes.map(w=>w[0]),[TABLES.crew,TABLES.aircraft,TABLES.signatures]);});
test('no pending targets, unexpected fields, invalid registrations or images',async()=>{const x=fixture();await rejects(x.run('super','PUT','/crew/pending',{licenseNo:'A'}),404);await rejects(x.run('super','PUT','/crew/pilot',{licenseNo:'A',role:'admin'}),400);await rejects(x.run('super','PUT','/aircraft/xx',{type:'Demo',active:true}),400);await rejects(x.run('super','PUT','/signature/pilot',{signature:'bad'}),400);assert.equal(x.writes.length,0)});
test('cannot delete or access old report collections',async()=>{const x=fixture();await rejects(x.run('super','DELETE','/crew/pilot'),405);await rejects(x.run('super','PUT','/flightRelease/a',{}),404);assert.equal(x.writes.length,0)});
