import test from 'node:test';
import assert from 'node:assert/strict';
import {add,duplicate,edit,hit,isPhotoAsset,layer,remove,validateLayout} from '../src/model.ts';
const a={id:'test-photo',label:'Test fixture only',category:'studio',uri:'https://example.invalid/photo.png',sourceUrl:'https://example.invalid/source',kind:'photo',view:'front',rights:'cleared',widthCm:44.2,heightCm:4.655};
const empty={version:1,widthCm:550,heightCm:280,objects:[]};
test('only approved frontal photos with dimensions are placeable',()=>{
 assert.equal(isPhotoAsset(a),true);
 for(const p of [{kind:'illustration'},{view:'oblique'},{rights:'pending'},{widthCm:0},{uri:'http://example.invalid/a.png'}])assert.throws(()=>add(empty,{...a,...p},'a',20,20));
});
test('scale and rotation remain independent of centimetre coordinates',()=>{
 const l=edit(add(empty,a,'a',10,20),'a',{scale:2,rotationDeg:90});
 assert.deepEqual(l.objects[0],{id:'a',assetId:a.id,widthCm:44.2,heightCm:4.655,xCm:10,yCm:20,scale:2,rotationDeg:90,z:1});
 assert.equal(a.widthCm,44.2);assert.equal(a.heightCm,4.655);
});
test('duplicate, topmost hit, layers and removal',()=>{
 const l=duplicate(add(empty,a,'a',20,20),'a','b');
 const both=edit(l,'b',{xCm:20,yCm:20});
 const assets=new Map([[a.id,a]]);
 assert.equal(hit(both,assets,20,20)?.id,'b');
 assert.equal(hit(layer(both,'a',true),assets,20,20)?.id,'a');
 assert.equal(remove(both,'b').objects.length,1);
 assert.equal(both.objects.length,2);
});
test('rotated object hit testing and serialized layout',()=>{
 const l=edit(add(empty,a,'a',60,60),'a',{rotationDeg:90});
 const assets=new Map([[a.id,a]]);
 assert.equal(hit(l,assets,60,80)?.id,'a');
 assert.equal(hit(l,assets,80,60),undefined);
 assert.deepEqual(validateLayout(JSON.parse(JSON.stringify(l))),l);
 assert.throws(()=>edit(l,'a',{scale:0}));
 assert.throws(()=>validateLayout({...l,objects:[l.objects[0],l.objects[0]]}));
});
