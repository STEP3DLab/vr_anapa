import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const get=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const current='mobot-showcase-current-a4.pdf',compare='mobot-visual-comparison-a4.pdf',old='mobot-showcase-a4.pdf';
test('Homepage and its static fallback point to the two current handouts',()=>{
 const html=get('index.html');
 const fallback=html.match(/<section class="static-exhibit"[\s\S]*?<\/section>/)?.[0];
 assert.ok(fallback && fallback.includes(current) && fallback.includes(compare));
 assert.ok(!fallback.includes(old));
 const footer=html.slice(html.indexOf('<footer class="lab-footer"'));
 assert.ok(footer.includes(current) && footer.includes(compare));
});
test('Showcase, release, readme expose the comparison PDF; older one is explicitly archived',()=>{
 for(const f of ['showcase.html','release.html','README.md']){
  const content=get(f);
  assert.ok(content.includes(current)&&content.includes(compare),f);
  if(f.endsWith('.html')){
    for(const m of content.matchAll(/mobot-showcase-a4\.pdf"[^>]*>([^<]+)/g))assert.match(m[1],/архив/i);
  }
 }
 for(const name of [current,compare,old])assert.ok(get('offline-worker.js').includes(name));
});
