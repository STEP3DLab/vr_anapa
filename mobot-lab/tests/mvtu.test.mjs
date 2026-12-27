import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../engine/three.module.min.js';
import {variants} from '../editions.js';

test('МВТУ badges follow the body and the photographed configuration', () => {
  const saved=globalThis.document;
  try {
    globalThis.document={createElement:()=>({getContext:()=>null})};
    for(const year of [1986,1987]){
      const model=variants[year][0].create(T);
      const body=year===1986?model.sections['Рама и округлый кожух']:model.parts.body;
      const marks=body.children.filter(o=>o.userData.badge==='МВТУ');
      assert.equal(marks.length,year===1986?4:5);
      for(const mark of marks){
        const {position}=mark.geometry.attributes;
        assert.ok(position.count>16&&position.array.every(Number.isFinite));
      }
      if(year===1987){
        const side=marks.filter(o=>o.position.z<0);
        assert.equal(side.length,2);
        for(const view of ['hero','dispatch','snow','p14','hero']){
          model.adjust(view);
          assert.ok(side.every(o=>o.visible===(view==='snow'||view==='hero')));
        }
      }
    }
  } finally {
    if(saved===undefined)delete globalThis.document;
    else globalThis.document=saved;
  }
});
