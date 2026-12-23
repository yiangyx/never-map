import {restoreElements} from '@excalidraw/excalidraw';
import type {ExcalidrawElement,ExcalidrawTextElement} from '@excalidraw/excalidraw/element/types';
import {insetCaptions} from './box-insets.mjs';

// A detached pair uses native font metrics and wrap rules, without mutating
// the original drawing or repairing unrelated bindings in the live scene.
function measure(box:ExcalidrawElement,label:ExcalidrawTextElement){
  const text=label.originalText||label.text;
  const [,measured]=restoreElements([
    {...box,frameId:null,index:null,groupIds:[],boundElements:[{type:'text',id:label.id}]},
    {...label,frameId:null,index:null,groupIds:[],boundElements:null,autoResize:true,text,originalText:text},
  ],null,{refreshDimensions:true,repairBindings:true});
  return measured?.type==='text'?measured:null;
}

export function reflowCaptions(elements:readonly ExcalidrawElement[]){
  return insetCaptions(elements,measure);
}
