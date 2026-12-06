import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {modelDefinition,variants} from '../variants.js';
import {installExhibitHeadlights,createLightDisplay} from '../models/exhibit-headlights.js';

globalThis.document??={createElement:()=>({getContext:()=>null})};

test('every interactive edition has the photo-cohort headlights without changing its original meshes',()=>{
  for(const year of [1986,1987])for(const revision of variants[year]){
    const definition=modelDefinition(year,revision.id);
    const model=definition.create(T);
    const snapshot=[];model.root.traverse(n=>snapshot.push(n));
    const kit=installExhibitHeadlights(T,model,year,revision.id);
    assert.equal(kit.lamps.length,revision.id.includes('snow')?1:2,year+' / '+revision.id);
    assert.equal(kit,installExhibitHeadlights(T,model,year,revision.id));
    assert.ok(snapshot.every(n=>model.root.getObjectById(n.id)===n));
    assert.ok(kit.lamps.every(l=>l.lens.material.emissiveIntensity===0));
    kit.set(true);
    assert.ok(kit.lamps.every(l=>l.lens.material.emissiveIntensity>0));
    kit.set(false);
    assert.ok(kit.lamps.every(l=>l.lens.material.emissiveIntensity===0));
  }
});
test('the virtual spotlight starts at the lens and follows translation and swivel',()=>{
  const scene=new T.Scene(), lights=createLightDisplay(T,scene);
  for(const year of [1986,1987]){
    const def=modelDefinition(year,'archive-audit'),model=def.create(T);
    scene.add(model.root);
    const kit=installExhibitHeadlights(T,model,year);
    def.pose(model,def.initial);
    model.root.position.set(2,0,3);model.root.rotation.y=.8;
    lights.set(true);lights.update(kit.lamps,0);
    for(const [i,{light}] of lights.rays.entries()){
      assert.ok(light.visible);
      assert.ok(light.position.distanceTo(kit.lamps[i].front.getWorldPosition(new T.Vector3()))<1e-9);
      assert.ok(light.target.position.y<light.position.y);
    }
    assert.equal(lights.group.visible,true);
    lights.set(false);assert.equal(lights.group.visible,false);
  }
});
