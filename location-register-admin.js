import {getApps} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {getFirestore,doc,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {locationCollection} from './location-register-sync.js';
const $=id=>document.getElementById(id),A=globalThis.GaAirport;
const db=getFirestore(getApps().find(a=>a.name==='skyops-crew-sso'));
const dialog=$('airport-master-dialog'),form=$('airport-master-form'),status=$('airport-status'),state=()=>globalThis.GaLocationRegister||{},admin=()=>['admin','superadmin'].includes(state().role);
let edit=null,busy=false;
const norm=A.normal;
function textNode(tag,value,cls=''){const el=document.createElement(tag);el.textContent=value;el.className=cls;return el}
function button(title,fn){const el=textNode('button',title,'border border-slate-600 rounded-lg px-3 py-2 text-xs shrink-0');el.type='button';el.onclick=fn;return el}
function clear(){edit=null;form.reset();$('airport-kind').disabled=false;$('airport-code').disabled=false;$('airport-iata').disabled=false;kind();status.textContent=''}
function kind(){const isAirport=$('airport-kind').value==='airport';$('airport-iata-row').hidden=!isAirport;$('airport-noiata-row').hidden=!isAirport;$('airport-code').placeholder=isAirport?'ICAO e.g. WIHH':'e.g. CISARUA';$('airport-code').maxLength=isAirport?4:24;}
function fill(r){edit=r.id?r:null;$('airport-kind').value=r.kind||'airport';kind();$('airport-code').value=r.code||r.icao||'';$('airport-name').value=r.name||'';$('airport-iata').value=r.iata||'';$('airport-noiata').checked=!r.iata&&$('airport-kind').value==='airport';$('airport-source').value=r.source||'Published airport reference';$('airport-kind').disabled=!!edit;$('airport-code').disabled=!!edit;status.textContent=edit?'Editing existing register entry.':'Review the imported details, then Save.'}
function draft(){const k=$('airport-kind').value,code=norm($('airport-code').value),name=$('airport-name').value.trim(),iata=k==='airport'?norm($('airport-iata').value):'',source=$('airport-source').value.trim();if(!name||name.length>120||!source||source.length>120)throw Error('Enter name and verification source (max 120 characters).');
 if(k==='airport'){if(!/^[A-Z]{4}$/.test(code)||! /^(?:[A-Z]{3})?$/.test(iata))throw Error('Enter ICAO (4 letters) and IATA (3 letters).');if(!iata&&!$('airport-noiata').checked)throw Error('Confirm that the airport has no IATA code.');const base=A.baseAirport(code);if(base&&(base[1]==='-'?'':base[1])!==iata)throw Error('Code conflicts with the published airport reference. Verify the official source before changing the reference.');const match=iata&&A.find(iata);if(match&&match[0]!==code)throw Error('IATA code belongs to a different airport.');}
 else{if(!/^[A-Z0-9][A-Z0-9 ._-]{0,23}$/.test(code)||A.find(code)||!A.check(code).ok)throw Error('Enter a distinct landing site name/code, not an airport identifier.');}
 return {id:(k==='airport'?'A-':'L-')+code,kind:k,code,name,icao:k==='airport'?code:'',iata,source};
}
async function saveEntry(d,prior=null){const {id,...data}=d,ref=doc(db,locationCollection,id);await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(prior){if(!snap.exists()||snap.data().revision!==prior.revision)throw Error('Register changed. Reopen the latest entry.');tx.set(ref,{...data,revision:prior.revision+1,updatedAt:serverTimestamp()})}else{if(snap.exists())throw Error('This location already exists. Use Edit.');tx.set(ref,{...data,revision:1,updatedAt:serverTimestamp()})}})}
async function perform(fn){if(busy||!admin()||!state().ready)return;busy=true;$('airport-save').disabled=true;$('airport-import-indonesia').disabled=true;$('airport-import-matches').disabled=true;try{await fn()}catch(e){status.textContent=e.message||'Operation failed.'}finally{busy=false;$('airport-save').disabled=!state().ready;$('airport-import-indonesia').disabled=!state().ready;$('airport-import-matches').disabled=!state().ready;render();}}
function render(){if(!dialog.open)return;if(!admin()){dialog.close();return}const current=state(),q=norm($('airport-search').value),list=$('airport-list');$('airport-save').disabled=busy||!current.ready;$('airport-sync').textContent=current.ready?'Live · '+current.rows.length+' registered locations':(current.error==='permission-denied'?'Central register permissions not yet active. Reference catalogue is available; saving and bulk import are disabled.':current.error?'Central register connection unavailable. Try reopening.':'Waiting for central register access…');const indonesia=A.countryCatalog('ID'),existing=new Set((current.rows||[]).filter(r=>r.kind==='airport').map(r=>r.code));$('airport-indonesia-count').textContent=indonesia.filter(a=>existing.has(a.icao)).length+' / '+indonesia.length+' registered';$('airport-import-indonesia').disabled=busy||!current.ready;$('airport-import-matches').disabled=busy||!current.ready;list.replaceChildren();for(const r of (current.rows||[]).filter(r=>!q||norm(r.name+' '+r.code+' '+r.iata).includes(q)).sort((a,b)=>a.code.localeCompare(b.code))){const row=textNode('div','','flex flex-wrap items-center gap-2 border border-slate-700 rounded-xl p-3');const info=textNode('div','','flex-1 min-w-[140px]');info.append(textNode('strong',r.code+(r.iata?'/'+r.iata:'')),textNode('p',r.name,'text-sm text-slate-300'),textNode('p',r.source,'text-xs text-slate-400'));row.append(info,button('Edit',()=>fill(r)));if(current.role==='superadmin')row.append(button('Delete',()=>perform(async()=>{if(!confirm('Remove '+r.code+' from the company register? Existing reports and the reference catalogue will remain unchanged.'))return;await runTransaction(db,async tx=>{const ref=doc(db,locationCollection,r.id),s=await tx.get(ref);if(!s.exists()||s.data().revision!==r.revision)throw Error('Register has changed.');tx.delete(ref)});status.textContent='Removed from company register.'})));list.append(row)}if(!list.childElementCount)list.append(textNode('p','No matching company locations. Add manually or import from reference.','text-sm text-slate-400'));
 const legacy=$('airport-legacy');legacy.replaceChildren();for(const v of A.registered(q).filter(v=>!(current.rows||[]).some(r=>r.code+(r.iata?'/'+r.iata:'')===v)).slice(0,100)){const row=textNode('div','','flex items-center gap-2');row.append(textNode('span',v,'flex-1'),button('Import',()=>{const a=A.find(v);fill(a?{kind:'airport',code:a[0],iata:a[1]==='-'?'':a[1],name:a[2],source:'Published airport reference'}:{kind:'site',code:v,name:v,source:'Existing application Location Register'}); }));legacy.append(row)}
 renderCatalog();
}
function renderCatalog(){const list=$('airport-catalog');list.replaceChildren();const q=$('airport-catalog-search').value;for(const a of A.catalog(q)){const row=textNode('div','','flex items-center gap-2 border-b border-slate-700 py-1');row.append(textNode('span',a.icao+(a.iata?'/'+a.iata:'')+' · '+a.name,'flex-1 text-sm'),button('Import',()=>fill({kind:'airport',code:a.icao,iata:a.iata,name:a.name,source:'Published airport reference'})));list.append(row)}}
export async function openAirportRegister(stillAllowed=()=>false){
 if(!stillAllowed())return;
 if(!admin())await new Promise((resolve,reject)=>{
  const finish=()=>{clearTimeout(timer);document.removeEventListener('ga-airport-register',check);};
  const check=()=>{if(!stillAllowed()||admin()){finish();resolve();}};
  const timer=setTimeout(()=>{finish();reject(Error('Airport Register access could not be verified. Please try again.'));},12000);
  document.addEventListener('ga-airport-register',check);check();
 });
 if(!stillAllowed()||!admin())return;clear();dialog.showModal();render();
}
$('airport-close').onclick=()=>dialog.close();$('airport-reset').onclick=clear;$('airport-kind').onchange=kind;$('airport-search').oninput=render;$('airport-catalog-search').oninput=renderCatalog;
// Read all target keys before writing in small transactions; create-only, restartable, no overwrites.
async function importRows(rows,source='Published airport reference'){
 let added=0,skipped=0;const total=rows.length;
 for(let i=0;i<total;i+=10){
  if(!admin()||!state().ready)throw Error('Access changed. '+added+' added; rerun import to continue.');
  const batch=rows.slice(i,i+10);
  const created=await runTransaction(db,async tx=>{
   const refs=batch.map(a=>doc(db,locationCollection,'A-'+a.icao));
   const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
   let count=0;for(let j=0;j<batch.length;j++){if(snapshots[j].exists())continue;const a=batch[j];tx.set(refs[j],{kind:'airport',code:a.icao,icao:a.icao,iata:a.iata,name:a.name,source,revision:1,updatedAt:serverTimestamp()});count++}return count;
  });
  added+=created;skipped+=batch.length-created;status.textContent='Importing '+(added+skipped)+' / '+total+' · '+added+' added · '+skipped+' already registered';
 }
 status.textContent='Import complete: '+added+' added · '+skipped+' already registered. All connected applications synchronize automatically.';
 return {added,skipped};
}
$('airport-import-matches').onclick=()=>perform(async()=>{const rows=A.catalog($('airport-catalog-search').value);if(!rows.length)return;if(!confirm('Import '+rows.length+' displayed reference airports to the company register? Existing entries will never be overwritten.'))return;await importRows(rows)});
$('airport-import-indonesia').onclick=()=>perform(async()=>{const rows=A.countryCatalog('ID');if(!confirm('Import all '+rows.length+' available Indonesian airport records? Existing locations will not be changed, and airports without IATA will retain ICAO only.'))return;await importRows(rows,'Ditjen Hubud / OurAirports published reference (verify current AIP)')});

form.onsubmit=e=>{e.preventDefault();perform(async()=>{const d=draft();await saveEntry(d,edit);clear();status.textContent='Saved. All connected applications will update automatically.'})};
document.addEventListener('ga-airport-register',render);
dialog.addEventListener('close',()=>{clear()});
