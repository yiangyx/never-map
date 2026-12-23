// Scene units, never screen pixels. Keep a small title legible while letting a
// wide paragraph breathe. Clamp tiny boxes to leave space for the first glyph.
export function textInset(size){
  return Math.min(size/4,Math.max(8,Math.min(20,size/10)));
}

// Inverse of the inset on both sides, for native growth while typing.
// Round outward so repeating the layout cannot add a pixel on every pass.
export function outerTextSize(content){
  return Math.ceil(Math.max(32,content+16,Math.min(content*1.25,content+40)));
}

// On open, leave existing box geometry, bindings and sync versions alone.
// Remeasure only labels too wide for the new inset. If wrapping would hit the
// next box, use the space already available until the next deliberate edit.
export function insetCaptions(elements,measure){
  const owners=new Map();
  for(const b of elements){
    if(b.type!=='rectangle'||b.isDeleted||b.width<=0||b.height<=0)continue;
    const labels=b.boundElements?.filter(r=>r.type==='text');
    if(labels?.length===1)owners.set(labels[0].id,b);
  }
  if(!owners.size)return elements;
  let result;
  for(let i=0;i<elements.length;i++){
    const e=elements[i],b=owners.get(e.id);
    if(!b||e.type!=='text'||e.isDeleted||e.containerId!==b.id||!e.text||
       e.customData?.nmLinkLabel||e.customData?.nmPin)continue;
    const px=textInset(b.width),py=textInset(b.height);
    const inner=b.width-2*px;
    let {width,height,text}=e;
    if(width>inner+.01){
      const next=measure(b,e);
      if(next&&next.width<=inner+.01&&next.height<=b.height-2*Math.min(5,py)){
        ({width,height,text}=next);
      }
    }
    const gapX=Math.min(px,Math.max(0,(b.width-width)/2));
    const gapY=Math.min(py,Math.max(0,(b.height-height)/2));
    const x=b.x+(e.textAlign==='center'?(b.width-width)/2:e.textAlign==='right'?b.width-width-gapX:gapX);
    const y=b.y+(e.verticalAlign==='middle'?(b.height-height)/2:e.verticalAlign==='bottom'?b.height-height-gapY:gapY);
    if(!Number.isFinite(x+y+width+height)||text===e.text&&width===e.width&&height===e.height&&
       Math.abs(x-e.x)<.01&&Math.abs(y-e.y)<.01)continue;
    result??=elements.slice();
    result[i]={...e,x,y,width,height,text,originalText:e.originalText||e.text};
  }
  return result||elements;
}
