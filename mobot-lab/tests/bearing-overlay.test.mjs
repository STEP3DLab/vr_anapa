import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renderBearingCheck,projectRings} from './bearing-overlay.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Four archival overlays reproduce the original fixed camera fits without using a photo landmark on the ring',()=>{
 const html=read('geometry-audit.html'), actual=html.split('<!-- bearing-overlay:start -->\n')[1]?.split('\n<!-- bearing-overlay:end -->')[0];
 assert.equal(actual,renderBearingCheck());
 assert.equal((actual.match(/<figure/g)||[]).length,4);
 const {views}=JSON.parse(read('data/chassis-camera-check.json'));
 assert.deepEqual(views.SKTB2.fits.map(fit=>Math.round(Math.max(...projectRings(views.SKTB2,fit)[1].map(p=>p[1])))),[629,620]);
 assert.match(html,/Какой именно ступени модели соответствует полоса, не установлено/);
});
