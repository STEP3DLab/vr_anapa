import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('index.html');
const source=html.match(/<script id="compare-startup-detect">([\s\S]*?)<\/script>/)[1];
function hasPreview(search){
 let selected=false;
 vm.runInNewContext(source,{location:{search},URLSearchParams,document:{documentElement:{classList:{add(x){if(x==='mobot-compare-wait')selected=true;}}}}});
 return selected;
}
test('Startup preview appears only for shared current-pair comparison, not old editions or normal links',()=>{
 for(const query of ['?compare=1','?compare=1&pair=v31-v44','?compare=1&v=215'])assert(hasPreview(query),query);
 for(const query of ['', '?compare=0','?compare=1&pair=archive-audit','?compare=1&pair=v30-v43','?compare=1&pair=baseline','?compare=1&pair=','?pair=v31-v44'])assert(!hasPreview(query),query);
 assert.match(html,/\.mobot-compare-wait:not\(\.mobot-start-failed\) \.compare-bootstrap\{display:block\}/);
 assert.match(html,/\.finally\(\(\) => document\.documentElement\.classList\.remove\('mobot-compare-wait'\)\)/);
});
test('Bootstrap is a static museum display with original posters, fixed dimensions and a lightweight fallback',()=>{
 const part=html.match(/<section class="compare-bootstrap"[\s\S]*?<\/section>/)[0];
 assert.equal((part.match(/<figure>/g)||[]).length,2);
 assert.match(part,/1986-v31\.webp" loading="lazy" width="1160" height="870"/);
 assert.match(part,/1987-v44\.webp" loading="lazy" width="1160" height="870"/);
 assert.match(part,/href=".\/downloads\/mobot-compare-offline\.html"/);
 assert.match(part,/href=".\/showcase\.html"/);
 assert.match(part,/не архивные фотографии/);
 assert.match(part,/role="status"/);
 assert.doesNotMatch(part,/<canvas|<iframe|<video|<script/i);
});
