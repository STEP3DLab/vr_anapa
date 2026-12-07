import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('The 1998 video previews are not evidence for the 1987 reconstruction',()=>{
  const item=JSON.parse(read('data/1987-passport.json')).sources['VHS-1998-LEAD'];
  assert.equal(item.framesInspected,true);
  assert.deepEqual(item.observations.map(f=>f.second),[470,475,480,485]);
  assert.equal(item.sameAs1997RepairedUnitVerified,false);
  assert.equal(item.captureDateIndependentVerified,false);
  assert.equal(item.usedFor1987Geometry,false);
  const page=read('motion-study.html');
  assert.match(page,/id="later-loader"[^>]*hidden/);
  assert.match(page,/8OE41XtMR7Q&amp;t=475s/);
  assert.match(page,/8OE41XtMR7Q&amp;t=485s/);
  assert.match(read('motion-study-ui.js'),/get\('later-loader'\).hidden=!loader/);
  assert.match(read('offline-worker.js'),/'data\/1987-passport.json'/);
});

test('The museum trail distinguishes an exhibit report, transport and present display',()=>{
  const sources=JSON.parse(read('data/1987-passport.json')).sources;
  const article=sources['MUSEUM-2015-LEAD'];
  assert.equal(article.publicationPageInspected,true);
  assert.equal(article.robotPhotographOnPage,false);
  assert.equal(article.reportDescribesUndeployedExhibit,true);
  assert.equal(article.inventoryIdentityVerified,false);
  assert.equal(article.usedFor1987Geometry,false);
  assert.equal(sources['MUSEUM-2020-LEAD'].individualObjectTransportVerified,false);
  assert.equal(sources['MUSEUM-HISTORY'].robotCurrentLocationKnown,false);
  assert.match(read('motion-study.html'),/id="museum-loader"[^>]*hidden/);
  assert.match(read('motion-study-ui.js'),/get\('museum-loader'\).hidden=!loader/);
});
