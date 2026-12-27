/**
 * GA central master data adapter (staging).
 * Inject the SAME Firebase modular SDK/auth/db that the module is already using.
 * Never signs out, writes reports, grants privileges, or reads other signatures.
 * Existing module rules remain authoritative for report approval.
 */
export function createCentralMaster({auth,db,onAuthStateChanged,doc,collection,query,where,onSnapshot,getDocFromServer,getDocsFromServer,onLogo=()=>{}}){
  let uid=null,epoch=0,logo='',stop=()=>{},closed=false;
  const png=v=>typeof v==='string'&&v.length<=280000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';
  const current=(u,e)=>!closed&&!!u&&u===uid&&u===auth.currentUser?.uid&&e===epoch;
  const emit=()=>{try{onLogo(logo)}catch(e){console.warn('Central logo rendering callback failed',e)}};
  const stopAuth=onAuthStateChanged(auth,user=>{
    ++epoch;stop();stop=()=>{};uid=user?.uid||null;logo='';emit();
    if(!uid||user.isAnonymous)return;
    const u=uid,e=epoch;
    stop=onSnapshot(doc(db,'skyopsCrewCentralSettings','moduleBranding'),{includeMetadataChanges:true},snap=>{
      if(!current(u,e)||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
      logo=png(snap.exists()?snap.data().logo:'');emit();
    },()=>{if(current(u,e)){logo='';emit()}});
  });
  const logoOr=(fallback='')=>current(uid,epoch)&&logo?logo:fallback;
  async function freshLogo(fallback=''){
    const u=uid,e=epoch;if(!current(u,e))return fallback;
    try{const snap=await getDocFromServer(doc(db,'skyopsCrewCentralSettings','moduleBranding'));if(!current(u,e))return fallback;logo=png(snap.exists()?snap.data().logo:'');emit();return logoOr(fallback);}
    catch{return current(u,e)?logoOr(fallback):fallback;}
  }
  async function activeList(path,project){
    const u=uid,e=epoch;if(!current(u,e))throw Error('Crew Room sign-in required.');
    const snaps=await getDocsFromServer(query(collection(db,path),where('active','==',true)));
    if(!current(u,e))throw Error('Account changed. Sign in again.');
    return snaps.docs.filter(s=>s.data().active===true).map(s=>project(s.id,s.data()));
  }
  const crew=()=>activeList('skyopsCrewOperational',(id,p)=>({uid:id,name:p.name,rank:p.rank,position:p.position,licenseNo:p.licenseNo}));
  const aircraft=()=>activeList('skyopsCrewAircraft',(id,p)=>({registration:id,type:p.type}));
  async function ownSignature(assignedUid){
    const u=uid,e=epoch;if(!current(u,e)||assignedUid!==u)throw Error('Only the assigned account can use its signature.');
    const s=await getDocFromServer(doc(db,'skyopsCrewSignatures',u));
    if(!current(u,e))throw Error('Account changed. Sign in again.');
    return png(s.exists()?s.data().signature:'');
  }
  function dispose(){closed=true;++epoch;stop();stopAuth();uid=null;logo='';}
  return Object.freeze({logoOr,freshLogo,crew,aircraft,ownSignature,dispose});
}
