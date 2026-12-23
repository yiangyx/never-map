import {textInset,outerTextSize} from './box-insets.mjs';

// Hook the pinned editor's rectangle geometry, so editing, resizing, undo,
// font changes and export all share the same content area. The global
// BOUND_TEXT_PADDING also affects arrows and free text; leave it intact.
export function patchTextInsets(code){
  const core=code.includes('static getPointIndexUnderCursor(');
  const app=code.includes('maybeCacheVisibleGaps(')&&code.includes('.getEditorMidPoints(');
  if(!core&&!app)return null;
  const dev=code.includes('isElbowArrow(');
  const replace=(plain,minified,write)=>{
    const token=dev?plain:minified;
    if(code.split(token).length!==2)throw new Error('Unexpected Excalidraw text layout hook: '+token);
    code=code.replace(token,()=>write(token));
  };
  if(core){
    replace('let offsetX = BOUND_TEXT_PADDING;', 'Ra=e=>{let t=Se,n=Se;',s=>{
      const b=dev?'container':'e';
      const rect='if('+b+'.type==="rectangle")return {x:'+b+'.x+__nmInset('+b+'.width),y:'+b+'.y+__nmInset('+b+'.height)};';
      return dev?rect+s:s+rect;
    });
    replace('return width - BOUND_TEXT_PADDING * 2;', 'Math.round(n/2)-Se*2:n-Se*2},Ar=',
      ()=>dev?'return width-2*(container.type==="rectangle"?__nmInset(width):BOUND_TEXT_PADDING);':
        'Math.round(n/2)-Se*2:n-2*(e.type==="rectangle"?__nmInset(n):Se)},Ar=');
    replace('return height - BOUND_TEXT_PADDING * 2;', 'Math.round(n/2)-Se*2:n-Se*2},Bb=',
      ()=>dev?'return height-2*(container.type==="rectangle"?__nmInset(height):BOUND_TEXT_PADDING);':
        'Math.round(n/2)-Se*2:n-2*(e.type==="rectangle"?__nmInset(n):Se)},Bb=');
    replace('dimension = Math.ceil(dimension);','qa=(e,t)=>{e=Math.ceil(e);',
      s=>dev?'if(containerType==="rectangle")return __nmOuter(dimension);'+s:
        'qa=(e,t)=>{if(t==="rectangle")return __nmOuter(e);e=Math.ceil(e);');
  }
  if(app){
    // Wrapping a free label in a box must leave the label where it was.
    replace('x: textElement.x - BOUND_TEXT_PADDING,','x:l.x-jd,y:l.y-jd,width:ui(l.width,"rectangle")',
      ()=>dev?'x: textElement.x-(__nmOuter(textElement.width)-textElement.width)/2,':
        'x:l.x-(__nmOuter(l.width)-l.width)/2,y:l.y-(__nmOuter(l.height)-l.height)/2,width:ui(l.width,"rectangle")');
    if(dev)replace('y: textElement.y - BOUND_TEXT_PADDING,','',
      ()=>'y: textElement.y-(__nmOuter(textElement.height)-textElement.height)/2,');
    // The old textarea retained its previous x when alignment changed. Use
    // the entire inner width for the DOM editor, not the width of the last
    // measured run. Store only the actual glyph origin on the text element.
    replace('const [viewportX, viewportY] = getViewportCoords(coordX, coordY);',
      'let[pl,ul]=r(ne,ge),_T=d.selectionStart',
      ()=>dev?`const __nmRect=container?.type==="rectangle";
        if(__nmRect){
          coordX=computeBoundTextPosition(container,updatedTextElement,elementsMap).x;
          width=Math.max(1,maxWidth-.5);
        }
        const [viewportX,viewportY]=getViewportCoords(__nmRect?container.x+__nmInset(container.width):coordX,coordY);`:
        `let __nmRect=be?.type==="rectangle";if(__nmRect){ne=zs(be,O,W).x;mt=Math.max(1,Dn-.5)}
        let[pl,ul]=r(__nmRect?be.x+__nmInset(be.width):ne,ge),_T=d.selectionStart`);
  }
  return 'const __nmInset='+textInset.toString()+',__nmOuter='+outerTextSize.toString()+';\n'+code;
}

export function textInsetsRenderer(){
  let count=0;
  const patch=(code,id)=>{
    if(!id.replaceAll('\\','/').includes('@excalidraw/excalidraw/dist/')||!id.endsWith('.js'))return null;
    const patched=patchTextInsets(code);
    return patched?{code:patched,map:null}:null;
  };
  return {
    name:'never-map-text-insets',enforce:'pre',
    config(){return {optimizeDeps:{rolldownOptions:{plugins:[{name:'never-map-text-insets-dev',transform:patch}]}}};},
    buildStart(){count=0;},
    transform(code,id){const result=patch(code,id);if(result)count++;return result;},
    generateBundle(){if(count!==2)throw new Error('Check both Excalidraw text inset hooks before deploying.');}
  };
}
