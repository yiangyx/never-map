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

// A plain connector (or a double-ended arrow) can be read from either end.
// Single-headed arrows only reveal their destination. Never walk the graph
// recursively or treat intersections as connections.
export function directRelations(elements,selected){
  let source;
  for(const e of elements){
    if(e.isDeleted||!selected[e.id])continue;
    const id=e.type==='text'&&e.containerId?e.containerId:e.id;
    if(source&&source!==id)return [];
    source=id;
  }
  if(!source)return [];
  const children=new Set();
  for(const e of elements){
    const pair=connectorIds(e);
    if(!pair||!pair.start||!pair.end||pair.start===pair.end)continue;
    const a=!!e.startArrowhead,b=!!e.endArrowhead;
    if(pair.start===source&&(!a||b))children.add(pair.end);
    if(pair.end===source&&(!b||a))children.add(pair.start);
  }
  if(!children.size)return [];
  const result=[];
  let parent;
  for(const e of elements){
    if(e.isDeleted||e.opacity===0||e.containerId||e.customData?.nmLinkLabel||e.customData?.nmPin||
       e.type==='arrow'||e.type==='line'||e.type==='freedraw')continue;
    if(e.id===source)parent=e;
    else if(children.has(e.id))result.push(e);
  }
  return parent&&result.length?[parent,...result]:[];
}
