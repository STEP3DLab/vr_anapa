import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('the standalone headlight switch ships all four public stills without external dependencies',()=>{
  const name='downloads/mobot-headlights-offline.html';
  const page=read(name);
  assert.match(page,/default-src 'none'; img-src data:/);
  assert.doesNotMatch(page,/<script|\bhref=|\baction=|\burl\(/i);
  const images=[...page.matchAll(/src="data:image\/webp;base64,([^"]+)"/g)];
  assert.equal(images.length,4);
  assert.equal([...page.matchAll(/\bsrc=/g)].length,4);
  const sources=['1986-dusk-off','1986-dusk-on','1987-dusk-off','1987-dusk-on'];
  images.forEach((match,i)=>assert.deepEqual(
    Buffer.from(match[1],'base64'),
    readFileSync(new URL('../media/modes/'+sources[i]+'.webp',import.meta.url))
  ));
  for(const entry of ['showcase.html','operator-stills.html']){
    const html=read(entry);
    assert.ok(html.includes('href="./'+name+'" download'));
    assert.ok(html.includes('mobot-headlights-a4.pdf'));
  }
  assert.ok(read('offline-worker.js').includes("'"+name+"'"));
});
