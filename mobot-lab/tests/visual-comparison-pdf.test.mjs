import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../likeness.html',import.meta.url),'utf8');
const worker=readFileSync(new URL('../offline-worker.js',import.meta.url),'utf8');
const pdf=readFileSync(new URL('../downloads/mobot-visual-comparison-a4.pdf',import.meta.url));
test('Comparison has a direct printable PDF download and caches it offline',()=>{
 assert.ok(html.includes('href="./downloads/mobot-visual-comparison-a4.pdf" download'));
 assert.ok(worker.includes("'downloads/mobot-visual-comparison-a4.pdf'"));
 assert.ok(pdf.subarray(0,5).toString()==='%PDF-');
 assert.ok(pdf.length<1000000);
 assert.equal((html.match(/<b>95 \/ 100<\/b>/g)||[]).length,2);
});

test('Printable archive photo opens a stable same-origin copy',()=>{
 const bytes=pdf.toString('latin1');
 assert.ok(bytes.includes('https://step3dlab.github.io/vr_anapa/mobot-lab/media/1987-snow-side.webp'));
 assert.ok(!bytes.includes('https://sktbpr.ru/sites/default/files/foto_album/4.jpg'));
 assert.match(worker,/const refreshed=\[[^\]]*'downloads\/mobot-visual-comparison-a4\.pdf'/);
});

// The printed QR has a matching clickable target in the same PDF.
test('Printed comparison has a stable QR landing page',()=>{
 const target='https://step3dlab.github.io/vr_anapa/mobot-lab/likeness.html';
 const bytes=pdf.toString('latin1');
 assert.ok(bytes.includes('/URI('+target+')') || bytes.includes('/URI ('+target+')'));
});
