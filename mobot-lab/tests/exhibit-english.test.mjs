import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const en=read('en.html'),ru=read('showcase.html'),home=read('index.html');
const base='https://step3dlab.github.io/vr_anapa/mobot-lab/';
test('Static English introduction is language-tagged, reciprocal and reachable',()=>{
  assert.match(en,/<html lang="en">/);
  assert.match(en,/<a href="\.\/showcase\.html" hreflang="ru" lang="ru">Русская версия<\/a>/);
  for(const page of [en,ru]){
    assert.ok(page.includes('rel="alternate" hreflang="ru" href="'+base+'showcase.html"'));
    assert.ok(page.includes('rel="alternate" hreflang="en" href="'+base+'en.html"'));
  }
  for(const page of [ru,home]) assert.match(page,/<a href="\.\/en\.html" hreflang="en" lang="en">English overview<\/a>/);
  assert.ok(en.includes('rel="canonical" href="'+base+'en.html"'));
  assert.doesNotMatch(en,/<script\b/i);
});
test('The two public current renderings are labelled and not presented as archive photos',()=>{
  assert.match(en,/src="\.\/media\/posters\/1986-v31\.webp" width="1160" height="870" alt="[^"]+"/);
  assert.match(en,/src="\.\/media\/posters\/1987-v44\.webp" width="1160" height="870" alt="[^"]+"/);
  assert.match(en,/These are digital models, not original photographs or measured engineering drawings/);
  assert.match(en,/Russian State Social University/);
  assert.match(en,/https:\/\/library\.bmstu\.ru\/News\/Details\/1819/);
  assert.match(en,/https:\/\/sktbpr\.ru\/node\/23/);
  assert.match(en,/href="\.\/downloads\/mobot-compare-offline\.html"/);
});

test('The English exhibition has the optional silent film without requiring the Russian interface',()=>{
  const video=en.match(/<video[^>]*>[\s\S]*?<\/video>/)[0];
  assert.match(video,/controls playsinline preload="none"/);
  assert.doesNotMatch(video,/autoplay/);
  assert.ok(video.includes('aria-describedby="exhibit-video-description"'));
  assert.ok(video.includes('src="./downloads/mobot-exhibit-v31-v44-en-12s.mp4" type="video/mp4"'));
  assert.ok(video.includes('href="./downloads/mobot-exhibit-v31-v44-en-12s.mp4" download'));
  assert.ok(video.includes('poster="./media/share/mobot-exhibit-v31-v44-en-poster.jpg"'));
  assert.match(en,/English title cards/);
  assert.match(ru,/downloads\/mobot-exhibit-v31-v44-12s\.mp4/);
  assert.match(en,/A 12-second silent film/);
  assert.match(en,/It is not archival footage/);
  assert.match(en,/\.masthead a,\.actions,\.skip,\.exhibit-video\{display:none\}/);
});

test('English offline comparison preserves every current image and requires no scripts or network',()=>{
  const path='downloads/mobot-compare-offline-en.html';
  const localized=read(path),original=read('downloads/mobot-compare-offline.html'),worker=read('offline-worker.js');
  assert.ok(en.includes('href="./'+path+'">Compare five views (EN)'));
  assert.ok(en.includes('href="./'+path+'" download'));
  assert.ok(worker.includes("'"+path+"'"));
  assert.match(localized,/<html lang="en">/);
  assert.match(localized,/default-src 'none'; img-src data:/);
  assert.doesNotMatch(localized,/<script\b/i);
  const images=html=>[...html.matchAll(/src="(data:image\/webp;base64,[^"]+)"/g)].map(m=>m[1]);
  assert.equal(images(localized).length,10);
  assert.deepEqual(images(localized),images(original));
  assert.equal((localized.match(/name="view"/g)||[]).length,5);
  assert.equal((localized.match(/<span>v31<\/span>/g)||[]).length,5);
  assert.equal((localized.match(/<span>v44<\/span>/g)||[]).length,5);
  assert.match(localized,/not archival photographs or measured engineering drawings/);
});

test('Printable five-view comparison is discoverable in both languages and the offline core',()=>{
  const path='downloads/mobot-five-views-a4.pdf';
  for(const page of [en,ru,home]) assert.ok(page.includes('href="./'+path+'" download'));
  assert.ok(read('offline-worker.js').includes("'"+path+"'"));
  const bytes=readFileSync(new URL('../'+path,import.meta.url));
  assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
  assert.equal((bytes.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,2);
  assert.ok(bytes.length<2_000_000);
});

test('Both offline comparisons provide five text descriptions and ten informative alternative texts',()=>{
  for (const path of ['downloads/mobot-compare-offline.html','downloads/mobot-compare-offline-en.html']) {
    const page=read(path),details=page.match(/<details class="text-compare" id="text-compare">([\s\S]+?)<\/details>/)[1];
    assert.equal((details.match(/<li>/g)||[]).length,5);
    assert.equal((details.match(/<strong>/g)||[]).length,10);
    const alts=[...page.matchAll(/<img[^>]+ alt="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(alts.length,10);
    assert.equal(new Set(alts).size,10);
    assert(alts.every(a=>a.length>65));
    assert.doesNotMatch(page,/<script\b/i);
  }
});
