/** Central register only. No operational report writes and no role changes. */
export const TABLES = Object.freeze({
  profiles: 'skyopsCrewProfiles', crew: 'gaCentralV2CrewDetails',
  aircraft: 'gaCentralV2Aircraft', signatures: 'gaCentralV2Signatures'
});
export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail=(status,message)=>{throw new HttpError(status,message)};
const allowedRoles=new Set(['user','admin','superadmin']);
const active=p=>p?.active===true&&allowedRoles.has(p.role);
const clean=(v,max,min=0)=>{
  if(typeof v!=='string'||v.trim().length<min||v.trim().length>max||/[\x00-\x1f\x7f]/.test(v))fail(400,'Invalid text.');
  return v.trim();
};
const uid=v=>{if(typeof v!=='string'||!v||v.length>128||v==='.'||v==='..'||/[\/\x00-\x1f\x7f]/.test(v))fail(400,'Invalid account.');return v};
const reg=v=>{if(!/^[A-Z0-9-]{2,20}$/.test(v||''))fail(400,'Invalid aircraft registration.');return v};
function fields(body,keys){
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==keys.length||!keys.every(k=>Object.hasOwn(body,k)))fail(400,'Invalid fields.');
}
function png(v){
  if(typeof v!=='string'||v.length>280000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(v))fail(400,'Use a PNG under 210 KB.');
  const b=Buffer.from(v.slice(22),'base64');
  if(b.length<45||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||b.readUInt32BE(8)!==13||b.toString('ascii',12,16)!=='IHDR'||b.readUInt32BE(16)<1||b.readUInt32BE(16)>2048||b.readUInt32BE(20)<1||b.readUInt32BE(20)>2048||b.toString('ascii',b.length-8,b.length-4)!=='IEND')fail(400,'Invalid PNG.');
  return 'data:image/png;base64,'+b.toString('base64');
}
const text=v=>typeof v==='string'?v:'';
export async function execute({verifiedUid,method,path,body,transaction,now}){
  const actor=uid(verifiedUid);
  return transaction(async tx=>{
    const p=await tx.get(TABLES.profiles,actor);
    if(!active(p))fail(403,'Active Crew Room membership required.');
    const superadmin=p.role==='superadmin';
    const parts=path.split('/').filter(Boolean);
    const [resource,id]=parts;
    if(parts.length>2||!['crew','aircraft','signature'].includes(resource))fail(404,'Unknown register.');
    if(method==='GET'&&!id&&resource==='crew'){
      const members=await tx.list(TABLES.profiles,'active',true);
      const extras=await tx.list(TABLES.crew);
      const indexed=new Map(extras.map(x=>[x.id,x.data]));
      return {items:members.filter(x=>active(x.data)).map(({id,data})=>({uid:id,name:text(data.name),rank:text(data.rank),position:text(data.position),licenseNo:text(indexed.get(id)?.licenseNo)})).sort((a,b)=>a.name.localeCompare(b.name))};
    }
    if(method==='GET'&&!id&&resource==='aircraft'){
      const rows=await tx.list(TABLES.aircraft,...(superadmin?[]:['active',true]));
      return {items:rows.filter(x=>superadmin||x.data.active===true).map(({id,data})=>({registration:id,type:text(data.type),active:data.active===true})).sort((a,b)=>a.registration.localeCompare(b.registration))};
    }
    if(method==='GET'&&id&&resource==='signature'){
      uid(id);
      if(actor!==id&&!superadmin)fail(403,'Private signature.');
      const record=await tx.get(TABLES.signatures,id);
      return {signature:record?.signature||'',version:record?.version||0};
    }
    if(method!=='PUT'||!id)fail(405,'Method not allowed.');
    if(!superadmin)fail(403,'Superadmin required.');
    const audit={updatedAt:now(),updatedBy:actor};
    if(resource==='crew'){
      uid(id); fields(body,['licenseNo']);
      if(!active(await tx.get(TABLES.profiles,id)))fail(404,'Active crew account required.');
      tx.set(TABLES.crew,id,{licenseNo:clean(body.licenseNo,80),...audit});
    } else if(resource==='aircraft'){
      reg(id); fields(body,['type','active']);
      if(typeof body.active!=='boolean')fail(400,'Invalid aircraft status.');
      tx.set(TABLES.aircraft,id,{registration:id,type:clean(body.type,100,1),active:body.active,...audit});
    } else {
      uid(id);fields(body,['signature']);
      if(!active(await tx.get(TABLES.profiles,id)))fail(404,'Active crew account required.');
      const previous=await tx.get(TABLES.signatures,id);
      const image=body.signature===''?'':png(body.signature);
      tx.set(TABLES.signatures,id,{signature:image,version:(previous?.version||0)+1,...audit});
    }
    return {ok:true};
  });
}
