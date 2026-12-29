import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const base='https://step3dlab.github.io/vr_anapa/mobot-lab/';
const asset='media/share/mobot-1986-1987-v31-v44.jpg';
const img=readFileSync(new URL('../'+asset,import.meta.url));
function jpegSize(buffer) {
  assert.equal(buffer.readUInt16BE(0),0xffd8);
  for(let pos=2;pos+9<buffer.length;){
    assert.equal(buffer[pos++],0xff);
    while(buffer[pos]===0xff)pos++;
    const marker=buffer[pos++];
    const len=buffer.readUInt16BE(pos);
    if([0xc0,0xc1,0xc2].includes(marker)){
      return {height:buffer.readUInt16BE(pos+3),width:buffer.readUInt16BE(pos+5)};
    }
    assert.ok(len>=2);
    pos+=len;
  }
  throw Error('JPEG size not found');
}
test('Share preview is a compact, full-size JPEG',()=>{
  assert.deepEqual(jpegSize(img),{width:1200,height:630});
  assert.ok(img.length<250000);
});
for(const page of ['index.html','showcase.html']){
  test(page+' has consistent share metadata and canonical URL',()=>{
    const html=readFileSync(new URL('../'+page,import.meta.url),'utf8');
    const head=html.slice(0,html.indexOf('</head>'));
    const properties=Object.fromEntries([...head.matchAll(/<meta property="([^"]+)" content="([^"]+)">/g)].map(m=>[m[1],m[2]]));
    const names=Object.fromEntries([...head.matchAll(/<meta name="([^"]+)" content="([^"]+)">/g)].map(m=>[m[1],m[2]]));
    const canonical=base+(page==='index.html'?'':page);
    assert.ok(head.includes('rel="canonical" href="'+canonical+'"'));
    assert.equal(properties['og:url'],canonical);
    assert.equal(properties['og:image'],base+asset);
    assert.equal(names['twitter:image'],base+asset);
    assert.equal(properties['og:image:type'],'image/jpeg');
    assert.equal(properties['og:image:width'],'1200');
    assert.equal(properties['og:image:height'],'630');
    assert.ok(properties['og:image:alt']);
    assert.ok(names.description);
    assert.equal(names['twitter:card'],'summary_large_image');
    assert.equal(names['twitter:title'],properties['og:title']);
    assert.equal(names['twitter:description'],properties['og:description']);
  });
}
