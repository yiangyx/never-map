import test from 'node:test';
import assert from 'node:assert/strict';
import {connectorIds,directRelations} from '../src/link-relations.mjs';
import {mapDeleteIds} from '../src/map-delete.mjs';
import {linkChanges} from '../src/link-engine.mjs';

const item=(id,type='rectangle',props={})=>({id,type,x:0,y:0,width:100,height:60,...props});
const link=(id,a,b,extra={})=>({id,type:'arrow',endArrowhead:'arrow',startBinding:{elementId:a},endBinding:{elementId:b},...extra});
const line=(id,a,b)=>({id,type:'line',customData:{nmLink:{start:{id:a},end:{id:b}}}});
const scene=[
  item('A'),item('B'),item('title','text',{containerId:'A'}),item('photo','image'),
  item('words','text'),item('shape','diamond'),item('grandchild','ellipse'),
  link('a1','A','words'),link('a2','A','photo'),line('a3','A','shape'),
  link('b1','B','photo'),link('b2','B','words'),link('g','shape','grandchild'),
  item('caption','text',{containerId:'a3',customData:{nmLinkLabel:{linkId:'a3'}}}),
];
const ids=(...names)=>Object.fromEntries(names.map(k=>[k,true]));
const visible=(all,...names)=>directRelations(all,ids(...names)).map(e=>e.id);

test('selecting a parent shows only direct destinations and never selects shared parents or grandchildren',()=>{
  const before=structuredClone(scene);
  for(const sel of [['A'],['title'],['A','title']])assert.deepEqual(visible(scene,...sel),['A','photo','words','shape']);
  assert.deepEqual(visible(scene,'B'),['B','photo','words']);
  for(const sel of [[],['A','B'],['photo'],['caption'],['a3']])assert.deepEqual(visible(scene,...sel),[]);
  assert.deepEqual(before,scene);
});
test('honor reversed and two-headed arrows, and traverse unheaded lines both ways',()=>{
  const a=item('A'),b=item('B');
  const reverse=link('r','A','B',{startArrowhead:'arrow',endArrowhead:null});
  assert.deepEqual(visible([a,b,reverse],'A'),[]);
  assert.deepEqual(visible([a,b,reverse],'B'),['B','A']);
  for(const edge of [line('ab','A','B'),{...reverse,endArrowhead:'arrow'},{...reverse,startArrowhead:null}]){
    assert.deepEqual(visible([a,b,edge,edge],'A'),['A','B']);
    assert.deepEqual(visible([a,b,edge],'B'),['B','A']);
  }
});
test('delete only incident connections and their labels, no neighbors',()=>{
  assert.deepEqual(mapDeleteIds(scene,ids('A')),ids('A','a1','a2','a3','caption'));
  assert.deepEqual(mapDeleteIds(scene,ids('photo')),ids('photo','a2','b1'));
  assert.deepEqual(mapDeleteIds(scene,ids('shape')),ids('shape','a3','caption','g'));
  assert.deepEqual(mapDeleteIds(scene,ids('A','words')),ids('A','words','a1','a2','a3','caption','b2'));
  assert.deepEqual(mapDeleteIds(scene,ids('title')),ids('title'));
});
test('freehand and unbound lines, deleted elements and half-connected stubs are not child targets',()=>{
  const a=item('a'),b=item('b');
  const extras=[item('crossing','line'),{...line('gone','a','b'),isDeleted:true},link('pen','a','b',{customData:{pressurePenV2:true}})];
  const half=link('half','a',null,{endBinding:null});
  for(const e of extras)assert.equal(connectorIds(e),null);
  assert.deepEqual(visible([a,b,...extras,half],'a'),[]);
  assert.deepEqual(mapDeleteIds([a,b,...extras,half],ids('a')),ids('a','half'));
  assert.deepEqual(visible([a,{...b,isDeleted:true},link('ab','a','b')],'a'),[]);
});
test('native IDs take priority when copied or rebound, even across multiple shapes',()=>{
  const all=[item('original'),item('copy'),item('target'),{...link('edge','copy','target'),customData:line('edge','original','target').customData}];
  assert.deepEqual(visible(all,'original'),[]);
  assert.deepEqual(visible(all,'copy'),['copy','target']);
  assert.deepEqual(mapDeleteIds(all,ids('original')),ids('original'));
});
test('photos and standalone text accept ports for both line and arrow gestures',()=>{
  for(const type of ['line','arrow']){
    const es=[item('p','image'),item('t','text',{x:400}),item('edge',type,{points:[[0,0],[290,0]],endArrowhead:type==='arrow'?'arrow':null})];
    const drops=new Map([['edge',{start:{id:'p',side:'e'},end:{id:'t',side:'w'}}]]);
    const changes=linkChanges(es,{drops});
    const next=es.map(e=>({...e,...changes.get(e.id)}));
    assert.deepEqual(visible(next,'p'),['p','t']);
    assert.deepEqual(mapDeleteIds(next,ids('t')),ids('t','edge'));
  }
});
