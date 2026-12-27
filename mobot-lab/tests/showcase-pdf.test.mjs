import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('Current A4 exhibition card exists separately from the historical PDF and is available offline',()=>{
 const pdf=readFileSync(new URL('../downloads/mobot-showcase-current-a4.pdf',import.meta.url));
 const card=read('showcase.html'), release=read('release.html'), worker=read('offline-worker.js');
 assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
 assert.ok(pdf.length>100000);
 assert.ok(card.includes('href="./downloads/mobot-showcase-current-a4.pdf" download'));
 assert.ok(card.includes('href="./downloads/mobot-showcase-a4.pdf" download>Архивная'));
 assert.ok(release.includes('href="./downloads/mobot-showcase-current-a4.pdf" download'));
 for(const f of ['mobot-showcase-current-a4.pdf','mobot-showcase-a4.pdf']) assert.ok(worker.includes("'downloads/"+f+"'"));
 const str=pdf.toString('latin1');
 for(const route of ['?compare=1','likeness.html','downloads/mobot-compare-offline.html','showcase.html']) assert.ok(str.includes('https://step3dlab.github.io/vr_anapa/mobot-lab/'+route));
});
