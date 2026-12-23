// Shared by the selection overlay and the native delete action. The latter
// embeds this function into the pinned editor, so keep it self-contained.
export function connectorIds(e){
  if(e.isDeleted||(e.type!=='arrow'&&e.type!=='line'))return null;
  const d=e.customData;
  if(d?.neverMapPen||d?.pressurePenV1||d?.pressurePenV2||d?.nmPin)return null;
  // Excalidraw remaps native arrow IDs when copying. Plain lines use ports.
  const start=e.startBinding?.elementId||d?.nmLink?.start?.id;
  const end=e.endBinding?.elementId||d?.nmLink?.end?.id;
  return start||end?{start,end}:null;
}

// A connection is visible from either end, even for a one-way arrow.
// Resolve container captions to their box and stop after one hop.
function relationSlots(elements,selection){
  if(selection.length>2)return [];
  let source;
  for(const id of selection){
    const e=elements.find(el=>el.id===id&&!el.isDeleted);
    if(!e)continue;
    const owner=e.type==='text'&&e.containerId?e.containerId:id;
    if(source&&source!==owner)return [];
    source=owner;
  }
  if(!source)return [];
  const adjacent=new Set();
  for(const e of elements){
    const pair=connectorIds(e);
    if(!pair||!pair.start||!pair.end||pair.start===pair.end)continue;
    if(pair.start===source)adjacent.add(pair.end);
    if(pair.end===source)adjacent.add(pair.start);
  }
  if(!adjacent.size)return [];
  let picked;
  const others=[];
  for(let i=0;i<elements.length;i++){
    const e=elements[i];
    if(e.isDeleted||e.opacity===0||e.containerId||e.customData?.nmLinkLabel||e.customData?.nmPin||
       e.type==='arrow'||e.type==='line'||e.type==='freedraw')continue;
    if(e.id===source)picked={id:e.id,i};
    else if(adjacent.has(e.id))others.push({id:e.id,i});
  }
  return picked&&others.length?[picked,...others]:[];
}

const selectionIds=selected=>Object.keys(selected).filter(id=>selected[id]);

export function directRelations(elements,selected){
  return relationSlots(elements,selectionIds(selected)).map(({i})=>elements[i]);
}

// Moving an object changes its geometry and arrow points at frame rate, not
// its neighbors. Read live positions from checked slots and refresh on release.
// An idle edit (including undo or cloud replacement) invalidates the lookup.
export function createRelationLookup(){
  let revision=-1,length=-1,ids=[],slots=[];
  return (elements,selected,version,moving)=>{
    const next=selectionIds(selected);
    const changed=next.length!==ids.length||next.some((id,i)=>id!==ids[i]);
    if(changed||length!==elements.length||(!moving&&revision!==version)||
       slots.some(({id,i})=>elements[i]?.id!==id||elements[i].isDeleted)){
      slots=relationSlots(elements,next);
      ids=next;
      revision=version;
      length=elements.length;
    }
    return slots.map(({i})=>elements[i]);
  };
}
