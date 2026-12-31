import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const name='mobot-exhibition-kit-v31-v44.zip';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url));
const zip=read('downloads/'+name);
const digest=(bytes)=>createHash('sha256').update(bytes).digest('hex');

// The versioned, immutable kit uses unencrypted regular ZIP entries with
// known local-header sizes. Validate the actual bytes without extra tooling.
function members(){
  let pos=0;
  const out=new Map();
  while(zip.readUInt32LE(pos)===0x04034b50){
    const flags=zip.readUInt16LE(pos+6), compression=zip.readUInt16LE(pos+8);
    assert.equal(flags&9,0,'no encryption or trailing data descriptor');
    const size=zip.readUInt32LE(pos+18),expanded=zip.readUInt32LE(pos+22);
    const nameLength=zip.readUInt16LE(pos+26),extraLength=zip.readUInt16LE(pos+28);
    const filename=zip.subarray(pos+30,pos+30+nameLength).toString('utf8');
    assert.match(filename,/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/);
    assert(!out.has(filename),'no duplicate entry');
    const start=pos+30+nameLength+extraLength;
    const payload=zip.subarray(start,start+size);
    assert.equal(payload.length,size);
    assert.equal(compression,8);
    const raw=inflateRawSync(payload);
    assert.equal(raw.length,expanded);
    out.set(filename,raw);
    pos=start+size;
  }
  assert.equal(zip.readUInt32LE(pos),0x02014b50,'central directory');
  assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50,'end of central directory');
  assert.equal(zip.readUInt16LE(zip.length-12),out.size);
  return out;
}

test('Versioned offline exhibition ZIP contains its complete, checksummed RU/EN package',()=>{
  assert.equal(digest(zip),'640a525acc4752483b57d288a610ce8fcbf42bb01954cb9fd4fa4e9d6ccee1ea');
  const files=members();
  const manifest=files.get('SHA256SUMS.txt').toString('utf8').trim().split('\n');
  assert.equal(files.size,11);
  assert.equal(manifest.length,files.size-1);
  const filenames=new Set();
  for(const line of manifest){
    const [,sha,file]=line.match(/^([0-9a-f]{64})  (.+)$/);
    assert(!filenames.has(file));
    filenames.add(file);
    assert(files.has(file));
    assert.equal(digest(files.get(file)),sha);
  }
  assert(filenames.has('mobot-compare-offline-en.html'));
  assert(filenames.has('mobot-compare-offline.html'));
});

test('Offline start page links to every bundled file and requires no network',()=>{
  const files=members(),html=files.get('start.html').toString('utf8');
  assert.match(html,/lang="ru"/);
  assert.match(html,/lang="en"/);
  assert.match(html,/v31/);assert.match(html,/v44/);
  assert.doesNotMatch(html,/<(?:script|link|img|iframe)\b/i);
  const links=new Set([...html.matchAll(/href="([^"]+)"/g)].map(x=>x[1]).filter(h=>!h.startsWith('https://')));
  assert.equal(links.size,files.size-1);
  for(const filename of files.keys())if(filename!=='start.html')assert(links.has(filename),filename);
});

test('Main, showcase and English pages offer the kit as an explicit download',()=>{
  for(const page of ['index.html','showcase.html','en.html']){
    assert(read(page).toString('utf8').includes('href="./downloads/'+name+'" download'),page);
  }
  assert(!read('offline-worker.js').toString('utf8').includes(name),'no automatic 4.5 MB cache addition');
});
