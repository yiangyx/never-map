import {useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import type {ExcalidrawImperativeAPI as Editor} from '@excalidraw/excalidraw/types';
import type {ExcalidrawElement} from '@excalidraw/excalidraw/element/types';
import {directRelations} from './link-relations.mjs';
import './connection-highlight.css';

// The overlay is screen-space only. It must never alter the live selection,
// element colors, hit testing, history, exports, or the synchronized drawing.
function outline(el:ExcalidrawElement,zoom:number){
  const w=el.width*zoom/2+4,h=el.height*zoom/2+4;
  if(el.type==='ellipse')return `M${-w} 0a${w} ${h} 0 1 0 ${2*w} 0a${w} ${h} 0 1 0 ${-2*w} 0Z`;
  if(el.type==='diamond')return `M0 ${-h}L${w} 0 0 ${h} ${-w} 0Z`;
  const r=Math.min(w,h,el.roundness?Math.min(32*zoom+4,(Math.min(w,h)-4)*.5+4):5);
  return `M${-w+r} ${-h}H${w-r}Q${w} ${-h} ${w} ${-h+r}V${h-r}Q${w} ${h} ${w-r} ${h}H${-w+r}Q${-w} ${h} ${-w} ${h-r}V${-h+r}Q${-w} ${-h} ${-w+r} ${-h}Z`;
}

export function ConnectionHighlight({api}:{api:Editor}){
  const ref=useRef<SVGSVGElement>(null);
  useLayoutEffect(()=>{
    const layer=ref.current!;
    const ns='http://www.w3.org/2000/svg';
    let frame=0;
    const paint=()=>{
      frame=0;
      const app=api.getAppState(),z=app.zoom.value;
      const members:ExcalidrawElement[]=app.activeTool.type==='selection'&&!app.editingTextElement&&
        !app.selectionElement&&!app.openDialog&&!app.viewModeEnabled&&Object.keys(app.selectedElementIds).length?
        directRelations(api.getSceneElements(),app.selectedElementIds):[];
      layer.dataset.theme=app.theme;
      let n=0;
      for(const el of members){
        const x=app.offsetLeft+(el.x+el.width/2+app.scrollX)*z;
        const y=app.offsetTop+(el.y+el.height/2+app.scrollY)*z;
        const radius=Math.hypot(el.width,el.height)*z/2+10;
        if(x+radius<0||x-radius>innerWidth||y+radius<0||y-radius>innerHeight)continue;
        let g=layer.children[n++];
        if(!g){
          g=document.createElementNS(ns,'g');
          g.appendChild(document.createElementNS(ns,'path'));
          g.appendChild(document.createElementNS(ns,'path'));
          layer.appendChild(g);
        }
        const role=el===members[0]?'parent':'child';
        if(g.getAttribute('data-role')!==role)g.setAttribute('data-role',role);
        const transform=`translate(${x} ${y}) rotate(${el.angle*180/Math.PI})`;
        if(g.getAttribute('transform')!==transform)g.setAttribute('transform',transform);
        const d=outline(el,z);
        if(g.firstElementChild!.getAttribute('d')!==d)for(const path of g.children)path.setAttribute('d',d);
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
  },[api]);
  return createPortal(<svg ref={ref} className="nm-connection-highlight" aria-hidden="true"/>,document.body);
}
