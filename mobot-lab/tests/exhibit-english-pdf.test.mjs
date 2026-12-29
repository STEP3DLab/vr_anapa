import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const get=p=>readFileSync(new URL('../'+p,import.meta.url));
const name='downloads/mobot-showcase-en-a4.pdf';
test('English A4 museum card is linked from both language pages and saved for offline exhibition',()=>{
 for(const page of ['en.html','showcase.html']) assert.ok(get(page).toString().includes('./'+name+'" download'));
 assert.ok(get('offline-worker.js').toString().includes("'"+name+"'"));
 const pdf=get(name); assert.equal(pdf.subarray(0,5).toString(),'%PDF-'); assert.ok(pdf.length<1000000);
 assert.ok(pdf.toString('latin1').includes('https://step3dlab.github.io/vr_anapa/mobot-lab/en.html'));
});
