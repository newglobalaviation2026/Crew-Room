// Global Aviation subscription plan model (calendar months; business dates use Asia/Jakarta).
export const PLANS=Object.freeze({'12_months':{label:'12 Months',months:12},'24_months':{label:'24 Months',months:24},lifetime:{label:'Lifetime',months:null},trial_7:{label:'Trial · 7 Days',days:7},trial_14:{label:'Trial · 14 Days',days:14},trial_30:{label:'Trial · 30 Days',days:30}});
const JAKARTA_OFFSET=7*60*60*1000;
const DAY=86400000;
// WIB has a fixed UTC+07:00 offset; use calendar dates, not elapsed 24-hour intervals.
export function jakartaDayIndex(ms){return Math.floor((ms+JAKARTA_OFFSET)/DAY);}
export function nextJakartaMidnight(ms){return (jakartaDayIndex(ms)+1)*DAY-JAKARTA_OFFSET;}
export function toMillis(value){
 if(value===null||value===undefined)return null;
 const n=typeof value.toMillis==='function'?value.toMillis():value instanceof Date?value.getTime():typeof value==='number'?value:NaN;
 return Number.isFinite(n)?n:null;
}
export function addCalendarMonths(start,months){
 if(!Number.isSafeInteger(start)||![12,24].includes(months))throw new Error('Invalid period');
 const local=new Date(start+JAKARTA_OFFSET);
 const day=local.getUTCDate();
 local.setUTCDate(1);local.setUTCMonth(local.getUTCMonth()+months);
 const last=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+1,0)).getUTCDate();
 local.setUTCDate(Math.min(day,last));
 return local.getTime()-JAKARTA_OFFSET;
}
export function statusOf(license,now){
 if(!Number.isFinite(now)||!license||!Object.hasOwn(PLANS,license.plan))return {state:'unconfigured',active:false,daysRemaining:null};
 const start=toMillis(license.periodStart),end=toMillis(license.expiresAt);
 if(start===null||!Number.isFinite(start)||now<start)return {state:'unconfigured',active:false,daysRemaining:null};
 if(license.plan==='lifetime')return license.expiresAt===null?{state:'lifetime',active:true,daysRemaining:null}:{state:'invalid',active:false,daysRemaining:null};
 if(end===null||end<=start)return {state:'invalid',active:false,daysRemaining:null};
 const daysRemaining=Math.max(0,jakartaDayIndex(end)-jakartaDayIndex(now));
 if(now>=end)return {state:'expired',active:false,daysRemaining:0};
 const warningDays=PLANS[license.plan].days?3:30;
 return {state:daysRemaining<=warningDays?'expiring':'active',active:true,daysRemaining};
}
export function previewPlan(license,plan,now){
 if(!Object.hasOwn(PLANS,plan)||!Number.isSafeInteger(now))throw new Error('Invalid subscription selection');
 const status=statusOf(license,now);
 if(status.state==='lifetime'&&plan==='lifetime')throw new Error('Lifetime plan is already active');
 const trial=PLANS[plan].days;
 if(trial)return {plan,periodStart:now,expiresAt:now+trial*DAY,extendsFrom:now};
 const existingExpiry=toMillis(license?.expiresAt);
 const periodStart=status.active&&existingExpiry!==null?Math.max(now,existingExpiry):now;
 // Upgrade to lifetime is effective immediately; annual renewals retain remaining time.
 return {plan,periodStart:now,expiresAt:plan==='lifetime'?null:addCalendarMonths(periodStart,PLANS[plan].months),extendsFrom:periodStart};
}
export function replacementWarning(license,plan){
 if(!license)return '';
 if(PLANS[plan]?.days)return 'This replaces the current plan. Remaining subscription time will not be carried over.';
 if(license.plan==='lifetime'&&plan!=='lifetime')return 'This replaces Lifetime with a time-limited plan.';
 return '';
}
export function formatDate(ms){
 if(ms===null)return 'No expiry';
 return new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}).format(ms);
}


// Header formatting for verified licensing, including time-limited demo plans.
export function subscriptionHeaderStatus(license,now,verified=true){
 if(!verified)return {label:'CHECKING',tone:'neutral',plan:'Subscription',remaining:'Verifying status'};
 const result=statusOf(license,now);
 const plan=PLANS[license?.plan]?.label||'Subscription';
 const labels={active:'VALID',expiring:'WARNING',expired:'EXPIRED',lifetime:'VALID',unconfigured:'NOT CONFIGURED',invalid:'WARNING'};
 const tones={active:'valid',expiring:'warning',expired:'expired',lifetime:'valid',unconfigured:'neutral',invalid:'warning'};
 const remaining=result.state==='lifetime'?'No expiry':result.daysRemaining!==null?result.daysRemaining+' '+(result.daysRemaining===1?'day':'days')+' remaining':result.state==='invalid'?'Invalid license':'No active plan';
 return {label:labels[result.state]||'WARNING',tone:tones[result.state]||'warning',plan,remaining};
}
