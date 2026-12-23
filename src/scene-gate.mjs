// Excalidraw mutates elements in place as well as replacing arrays. Store
// values, not element references, so navigation stays cheap without missing
// an edit, reorder, file replacement or undo. No whole-scene strings.
export function createSceneGate(){
  const records=[];
  let background,revision=0;
  function changed(elements,bg){
    let dirty=bg!==background||elements.length!==records.length;
    for(let i=0;i<elements.length;i++){
      const e=elements[i],prev=records[i];
      if(prev&&prev.id===e.id&&prev.version===e.version&&prev.nonce===e.versionNonce&&
         prev.index===e.index&&prev.deleted===e.isDeleted&&prev.file===e.fileId)continue;
      records[i]={id:e.id,version:e.version,nonce:e.versionNonce,index:e.index,deleted:e.isDeleted,file:e.fileId};
      dirty=true;
    }
    if(dirty){records.length=elements.length;background=bg;revision++;}
    return dirty;
  }
  return {changed,reset(elements,bg){records.length=0;if(!changed(elements,bg))revision++;},
    get revision(){return revision;}};
}
