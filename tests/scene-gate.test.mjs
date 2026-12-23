import test from 'node:test';import assert from 'node:assert/strict';import {createSceneGate} from '../src/scene-gate.mjs';
test('viewport-only notifications avoid full fingerprints without losing in-place drags/deletes',()=>{const gate=createSceneGate(),elements=[{id:'a',version:1,isDeleted:false}];gate.reset(elements,'white');for(let i=0;i<1000;i++)assert.equal(gate.changed(elements,'white'),false);elements[0].version++;assert.equal(gate.changed(elements,'white'),true);assert.equal(gate.changed(elements,'black'),true);elements[0].version++;elements[0].isDeleted=true;assert.equal(gate.changed(elements,'black'),true);assert.equal(gate.changed([{id:'b',version:3,isDeleted:true}],'black'),true);});

test('revision follows scene edits and replacements, not copies of unchanged objects',()=>{
  const gate=createSceneGate();
  const scene=[{id:'a',version:1,versionNonce:0,index:'a0',isDeleted:false},{id:'b',version:1,fileId:'first'}];
  gate.reset(scene,'white');
  const start=gate.revision;
  assert.equal(gate.changed(structuredClone(scene),'white'),false);
  assert.equal(gate.revision,start);
  for(const mutate of [
    ()=>scene[0].versionNonce++,
    ()=>scene[1].fileId='second',
    ()=>scene[0].index='a1',
    ()=>scene[0].isDeleted=true,
    ()=>scene.reverse(),
    ()=>scene.pop(),
  ]){
    const prev=gate.revision;
    mutate();
    assert.equal(gate.changed(scene,'white'),true);
    assert.equal(gate.revision,prev+1);
    assert.equal(gate.changed(scene,'white'),false);
  }
  assert.equal(gate.changed(scene,'black'),true);
  const prev=gate.revision;
  gate.reset([],'black');
  gate.reset([],'black');
  assert.equal(gate.revision,prev+2);
});
