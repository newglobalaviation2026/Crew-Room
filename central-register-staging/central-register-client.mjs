/** Shared authenticated module adapter. No local persistence or auto-signing. */
export function centralRegisterClient(auth, endpoint){
  const base=new URL(endpoint);
  if(base.origin!=='https://asia-southeast1-e-project-aviation.cloudfunctions.net'||base.pathname.replace(/\/$/,'')!=='/gaCentralRegister'||base.username||base.password||base.search||base.hash)throw Error('Invalid central register endpoint.');
  const root=base.href.replace(/\/$/,'');
  async function request(path,method='GET',body){
    const user=auth.currentUser;
    if(!user||user.isAnonymous)throw Error('Crew Room session required.');
    const token=await user.getIdToken();
    if(auth.currentUser!==user)throw Error('Account changed.');
    const r=await fetch(root+path,{method,headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error'});
    const data=await r.json();
    if(auth.currentUser!==user)throw Error('Account changed.');
    if(!r.ok)throw Error(data.error||'Central register unavailable.');
    return data;
  }
  return Object.freeze({
    crew:async()=> (await request('/crew')).items,
    aircraft:async()=> (await request('/aircraft')).items.filter(a=>a.active===true),
    manageAircraft:async()=> (await request('/aircraft')).items,
    setLicense:(uid,licenseNo)=>request('/crew/'+encodeURIComponent(uid),'PUT',{licenseNo}),
    setAircraft:(registration,type,active)=>request('/aircraft/'+encodeURIComponent(registration),'PUT',{type,active}),
    setSignature:(uid,signature)=>request('/signature/'+encodeURIComponent(uid),'PUT',{signature}),
    // Management preview only; API checks Superadmin or owner.
    previewSignature:uid=>request('/signature/'+encodeURIComponent(uid)),
    // Called explicitly by a module's sign action. Existing report authorization
    // remains required; never use this as a replacement for its sign validation.
    ownSignature:async assignedUid=>{
      if(auth.currentUser?.uid!==assignedUid||!assignedUid)throw Error('Only assigned crew can sign.');
      const result=await request('/signature/'+encodeURIComponent(assignedUid));
      if(auth.currentUser?.uid!==assignedUid)throw Error('Account changed.');
      return result;
    }
  });
}
