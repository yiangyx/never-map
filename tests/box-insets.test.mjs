import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {textInset,outerTextSize,insetCaptions} from '../src/box-insets.mjs';
import {patchTextInsets} from '../src/text-insets-renderer.mjs';
import {patchLinkLabels} from '../src/link-label-renderer.mjs';

test('rectangle padding scales with each axis and native automatic growth is stable',()=>{
  assert.deepEqual([20,48,100,180,240,900].map(textInset),[5,8,10,18,20,20]);
  for(let n=1;n<500;n+=.25){
    const outer=outerTextSize(n),inside=outer-2*textInset(outer);
    assert.ok(inside>=n);
    assert.equal(outerTextSize(inside),outer);
  }
});

const box={type:'rectangle',id:'b',x:40,y:80,width:520,height:140,boundElements:[{id:'t',type:'text'}]};
const text={type:'text',id:'t',containerId:'b',text:'会议安排',originalText:'会议安排',
  textAlign:'left',verticalAlign:'top',x:45,y:85,width:80,height:25,version:7,versionNonce:123};
const noMeasure=()=>assert.fail('short text must not be measured again');
test('existing bound captions preserve alignment and versions without changing the box or free text',()=>{
  for(const [textAlign,x] of [['left',60],['center',260],['right',460]]){
    for(const [verticalAlign,y] of [['top',94],['middle',137.5],['bottom',181]]){
      const label={...text,textAlign,verticalAlign};
      const input=[box,label],out=insetCaptions(input,noMeasure);
      assert.equal(out[0],box);
      assert.deepEqual(out[1],{...label,x,y});
      assert.equal(input[1].x,45);
      assert.equal(insetCaptions(out,noMeasure),out);
    }
  }
});
test('old long text gets a new soft wrap only when it fits the available space',()=>{
  const label={...text,width:510,height:50,text:'会议\n安排'};
  const original=[box,label];
  const fits=insetCaptions(original,()=>({text:'会\n议安排',width:452,height:75}));
  assert.deepEqual(fits[1],{...label,x:60,y:94,text:'会\n议安排',width:452,height:75});
  const tight=insetCaptions(original,()=>({text:'会\n议安排',width:451,height:150}));
  assert.equal(tight[0],box);
  assert.equal(tight[1].text,label.text);
  assert.equal(tight[1].x,45);
  assert.equal(tight[1].height,50);
});
test('do not move free text, deleted or ambiguous labels, non-rectangles, or connector captions',()=>{
  for(const input of [[box,{...text,containerId:null}], [box,{...text,isDeleted:true}],
    [{...box,isDeleted:true},text],[{...box,type:'ellipse'},text],[{...box,type:'arrow'},text],
    [{...box,boundElements:[...box.boundElements,{id:'t2',type:'text'}]},text],
    [box,{...text,customData:{nmLinkLabel:{}}}],[box,{...text,containerId:'other'}]]){
    assert.equal(insetCaptions(input,noMeasure),input);
  }
});
for(const mode of ['dev','prod'])test('native wrap, text input and auto size hooks match pinned '+mode+' editor',()=>{
  const dir=new URL('../node_modules/@excalidraw/excalidraw/dist/'+mode+'/',import.meta.url);
  const sources=readdirSync(dir).filter(n=>n.endsWith('.js')).map(n=>readFileSync(new URL(n,dir),'utf8'));
  const patches=sources.map(s=>patchTextInsets(patchLinkLabels(s)||s)).filter(Boolean);
  assert.equal(patches.length,2);
  assert.equal(patches.filter(s=>s.includes('__nmRect')).length,1);
});
