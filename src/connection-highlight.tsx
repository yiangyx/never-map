import {useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import type {ExcalidrawImperativeAPI as Editor} from '@excalidraw/excalidraw/types';
import type {ExcalidrawElement} from '@excalidraw/excalidraw/element/types';
import {createRelationLookup} from './link-relations.mjs';
import './connection-highlight.css';

// Use composited, non-interactive shadows. Geometry follows the actual shape;
// the selection, history, export and cloud drawing remain untouched.
function position(node:HTMLElement,el:ExcalidrawElement,x:number,y:number,z:number){
  const w=el.width*z,h=el.height*z;
  const diamond=el.type==='diamond';
  const radius=el.type==='ellipse'?'50%':el.type==='text'?'5px':
    el.roundness?Math.min(32*z,Math.min(w,h)*.25)+'px':'2px';
  const style=node.style;
  const width=(diamond?w/Math.SQRT2:w)+'px',height=(diamond?h/Math.SQRT2:h)+'px';
  if(style.width!==width)style.width=width;
  if(style.height!==height)style.height=height;
  if(style.borderRadius!==radius)style.borderRadius=radius;
  const transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) rotate('+el.angle+'rad)'+
    (diamond?' scale('+(w/h)+',1) rotate(45deg) scale('+(h/w)+',1)':'');
  if(node.dataset.at!==transform){
    node.dataset.at=transform;
    style.transform=transform;
  }
}

export function ConnectionHighlight({api,gate}:{api:Editor;gate:{readonly revision:number}}){
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const layer=ref.current!,lookup=createRelationLookup();
    let frame=0;
    const paint=()=>{
      frame=0;
      const app=api.getAppState(),z=app.zoom.value;
      const moving=app.selectedElementsAreBeingDragged||app.resizingElement||app.isRotating;
      const members:ExcalidrawElement[]=app.activeTool.type==='selection'&&!app.editingTextElement&&
        !app.selectionElement&&!app.openDialog&&!app.viewModeEnabled&&Object.keys(app.selectedElementIds).length?
        lookup(api.getSceneElements(),app.selectedElementIds,gate.revision,!!moving):[];
      if(layer.dataset.theme!==app.theme)layer.dataset.theme=app.theme;
      const right=app.offsetLeft+app.width,bottom=app.offsetTop+app.height;
      let n=0;
      for(const el of members){
        if(el.width<=0||el.height<=0)continue;
        const x=app.offsetLeft+(el.x+el.width/2+app.scrollX)*z;
        const y=app.offsetTop+(el.y+el.height/2+app.scrollY)*z;
        const radius=Math.hypot(el.width,el.height)*z/2+28;
        if(x+radius<app.offsetLeft||x-radius>right||y+radius<app.offsetTop||y-radius>bottom)continue;
        let node=layer.children[n++] as HTMLElement;
        if(!node)node=layer.appendChild(document.createElement('div'));
        const role=el===members[0]?'selected':'related';
        if(node.dataset.role!==role)node.dataset.role=role;
        position(node,el,x,y,z);
      }
      while(layer.children.length>n)layer.lastElementChild!.remove();
    };
    const schedule=()=>{
      if(!frame&&(layer.childElementCount||Object.keys(api.getAppState().selectedElementIds).length))
        frame=requestAnimationFrame(paint);
    };
    const off=api.onChange(schedule);
    window.addEventListener('resize',schedule);
    paint();
    return ()=>{off();cancelAnimationFrame(frame);window.removeEventListener('resize',schedule);};
  },[api,gate]);
  return createPortal(<div ref={ref} className="nm-connection-highlight" aria-hidden="true"/>,document.body);
}
