/** Register-only adapter; preserve the existing application branding and report access checks. */
export function createCentralMaster({auth,db,onAuthStateChanged,doc,collection,query,where,onSnapshot,getDocFromServer,getDocsFromServer}){
  let account=null,epoch=0,closed=false;const listeners=new Set();
  const active=(user,e)=>!!user&&!closed&&user===account&&user===auth.currentUser&&e===epoch&&!user.isAnonymous;
  const stopAuth=onAuthStateChanged(auth,user=>{
    ++epoch;account=user||null;
    for(const stop of [...listeners])stop();
  });
  function context(){const user=account,e=epoch;if(!active(user,e))throw Error('Crew Room session required.');return {user,e};}
  const crewProject=(id,p)=>({uid:id,name:p.name,rank:p.rank,position:p.position,licenseNo:p.licenseNo});
  const aircraftProject=(id,p)=>({registration:id,type:p.type});
  function rows(snapshot,project){return snapshot.docs.filter(s=>s.data().active===true).map(s=>project(s.id,s.data()));}
  const activeQuery=path=>query(collection(db,path),where('active','==',true));
  async function fresh(path,project){
    const {user,e}=context();const snap=await getDocsFromServer(activeQuery(path));
    if(!active(user,e))throw Error('Account changed.');return rows(snap,project);
  }
  function watch(path,project,onRows,onError=()=>{}){
    const {user,e}=context();let stopSnapshot=()=>{},done=false;
    const stop=()=>{if(done)return;done=true;listeners.delete(stop);stopSnapshot();};
    listeners.add(stop);
    stopSnapshot=onSnapshot(activeQuery(path),{includeMetadataChanges:true},snap=>{
      if(!done&&active(user,e)&&!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites)onRows(rows(snap,project));
    },err=>{if(!done&&active(user,e))onError(err);stop();});
    return stop;
  }
  async function ownSignature(assignedUid){
    const {user,e}=context();
    if(user.uid!==assignedUid)throw Error('Only the assigned crew account can sign.');
    const snap=await getDocFromServer(doc(db,'skyopsCrewSignatures',user.uid));
    if(!active(user,e))throw Error('Account changed.');
    const image=snap.exists()?snap.data().signature:'';
    return typeof image==='string'&&image.length<=280000&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image)?image:'';
  }
  return Object.freeze({
    crew:()=>fresh('skyopsCrewOperational',crewProject),
    aircraft:()=>fresh('skyopsCrewAircraft',aircraftProject),
    watchCrew:(onRows,onError)=>watch('skyopsCrewOperational',crewProject,onRows,onError),
    watchAircraft:(onRows,onError)=>watch('skyopsCrewAircraft',aircraftProject,onRows,onError),
    ownSignature,
    dispose(){closed=true;++epoch;for(const stop of [...listeners])stop();stopAuth();account=null}
  });
}
