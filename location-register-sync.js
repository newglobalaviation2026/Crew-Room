// One authenticated, read-only listener per app window. Legacy registers are only read.
import {initializeApp,getApps} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {getFirestore,collection,doc,onSnapshot} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import {firebaseConfig} from './config.js';
export const locationCollection='skyopsCrewAirportLocationsV1';
const app=getApps().find(a=>a.name==='skyops-crew-sso')||initializeApp(firebaseConfig,'skyops-crew-sso');
const auth=getAuth(app),db=getFirestore(app);
let rows=[],legacy=[[],[]],ready=false,error='',gen=0,role='',subs=[],profileStop=()=>{};
const publish=()=>{globalThis.GaLocationRegister={rows:rows.slice(),legacy:legacy.flat(),ready,role,error};globalThis.GaAirport?.setDirectory(rows,legacy.flat());};
function clear(){subs.forEach(f=>f());subs=[];rows=[];legacy=[[],[]];ready=false;error='';role='';publish()}
onAuthStateChanged(auth,user=>{const g=++gen;profileStop();clear();if(!user)return;
 profileStop=onSnapshot(doc(db,'skyopsCrewProfiles',user.uid),{includeMetadataChanges:true},snap=>{
 if(g!==gen||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;const p=snap.data();if(!p?.active||!['admin','superadmin','user'].includes(p.role)){clear();return}
 role=p.role;if(subs.length){publish();return}
 subs.push(onSnapshot(collection(db,locationCollection),{includeMetadataChanges:true},s=>{if(g!==gen||s.metadata.fromCache||s.metadata.hasPendingWrites)return;rows=s.docs.map(d=>({id:d.id,...d.data()}));ready=true;error='';publish()},e=>{if(g!==gen)return;rows=[];ready=false;error=e.code||'connection-error';publish()}));
 ['pm_location_register'].forEach((name,i)=>subs.push(onSnapshot(collection(db,name),{includeMetadataChanges:true},s=>{if(g!==gen||s.metadata.fromCache||s.metadata.hasPendingWrites)return;legacy[i]=s.docs.map(d=>d.data().name).filter(v=>typeof v==='string');publish()},()=>{})));
 },()=>{if(g===gen)clear()})
});
