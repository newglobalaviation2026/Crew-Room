export class ApiError extends Error { constructor(status,message){super(message);this.status=status;} }
export const AIR='gaComponentAircraft', REC='gaComponentRecords', HIST='gaComponentAircraftHistory';
const fail=(status,message)=>{throw new ApiError(status,message)};
const text=(x,min,max)=>typeof x==='string'&&x.length>=min&&x.length<=max;
export const idValid=x=>text(x,1,100)&&/^[A-Za-z0-9_-]+$/.test(x);
const finite=(x,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max;
const hours=x=>finite(x,1000000), optionalHours=x=>x===null||hours(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const dateTime=x=>typeof x==='string'&&!isNaN(Date.parse(x))?Date.parse(x):NaN;
export function accessFor(profile,settings,license,now=Date.now()){
 const start=dateTime(license?.periodStart), end=dateTime(license?.expiresAt);
 const live=Number.isFinite(start)&&start<=now&&((license.plan==='lifetime'&&license.expiresAt===null)||(['12_months','24_months','trial_7','trial_14','trial_30'].includes(license.plan)&&end>now));
 const positions=settings===null?['Engineer','Chief Engineer','Maintenance Manager']:settings?.positions;
 const allowed=live&&profile?.active===true&&['admin','superadmin','user'].includes(profile.role)&&Array.isArray(positions)&&(['admin','superadmin'].includes(profile.role)||positions.includes(profile.position));
 return {read:!!allowed,write:!!allowed&&profile.position==='Engineer'};
}
export function validateFields(path,d,aircraft){
 if(path===AIR){if(!exact(d,['reg','type','hours','landings','updated'])||!text(d.reg,1,24)||!/^[A-Z0-9-]+$/.test(d.reg)||!text(d.type,1,100)||!hours(d.hours)||!Number.isInteger(d.landings)||!finite(d.landings,10000000)||!date(d.updated))fail(400,'Invalid aircraft fields');return;}
 if(path!==REC)fail(400,'Invalid collection');
 if(!exact(d,['aircraft','name','pn','sn','position','record','base','install','due','date','notes','photo'])||!idValid(d.aircraft)||!aircraft||!text(d.name,1,120)||!text(d.pn,1,100)||!text(d.sn,1,100)||!text(d.position,0,100)||!['Installed','Removed','Spare'].includes(d.record)||!optionalHours(d.base)||!optionalHours(d.install)||(d.install!==null&&d.install>aircraft.hours)||!optionalHours(d.due)||(d.date!==''&&!date(d.date))||!text(d.notes,0,500)||!text(d.photo,0,185000)||(d.photo!==''&&!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(d.photo)))fail(400,'Invalid component fields');
}
export function planMutation(input,prior,aircraft,uid,permission,timestamp){
 if(!permission.write)fail(403,'Only authorized Engineers can write');
 if(!exact(input,['path','id','fields','expectedRev','deleting'])||![AIR,REC].includes(input.path)||!idValid(input.id)||typeof input.deleting!=='boolean'||!(input.expectedRev===null||(Number.isInteger(input.expectedRev)&&input.expectedRev>0&&input.expectedRev<1000000)))fail(400,'Invalid request');
 if(prior?prior.rev!==input.expectedRev:input.expectedRev!==null)fail(409,'Record changed; reopen form');
 if(input.path===REC&&prior&&prior.createdBy!==uid)fail(403,'Only the owner may modify this component');
 if(input.deleting){if(!prior)fail(404,'Record not found');return null;}
 validateFields(input.path,input.fields,aircraft);
 if(input.path===AIR&&prior&&(input.fields.reg!==prior.reg||input.fields.hours<prior.hours||input.fields.landings<prior.landings))fail(400,'Aircraft registration and utilization constraints');
 return {...input.fields,rev:(input.expectedRev||0)+1,createdBy:prior?.createdBy??uid,createdAt:prior?.createdAt??timestamp,updatedBy:uid,updatedAt:timestamp};
}

export function assertAircraftUnreferenced(hasComponents){if(hasComponents)fail(409,'Aircraft cannot be deleted while component records reference it.');}
const snapshot=a=>a?Object.fromEntries(['reg','type','hours','landings','updated','rev'].map(k=>[k,a[k]??null])):null;
export function aircraftAudit(id,prior,next,actor,timestamp){
 return {aircraftId:id,registration:(next??prior).reg,action:!prior?'CREATE':!next?'DELETE':'UPDATE',before:snapshot(prior),after:snapshot(next),actorUid:actor.uid,actorName:actor.name,at:timestamp};
}
