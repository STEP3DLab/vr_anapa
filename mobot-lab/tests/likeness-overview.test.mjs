import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page=readFileSync(new URL('../likeness.html',import.meta.url),'utf8');
test('Both existing visual ratings are visible before the module loads',()=>{
 const summary=page.match(/<section id="overview"[\s\S]*?<\/section>/)?.[0];
 assert.ok(summary);
 for(const year of [1986,1987]){
  assert.ok(summary.includes('href="#robot-'+year+'"'));
  assert.ok(summary.includes('href="./?model='+year+'"'));
  assert.ok(summary.includes(year+'-next200.webp'));
 }
 assert.equal((summary.match(/95 \/ 100/g)||[]).length,2);
 assert.ok(summary.includes('инструментальных обмеров нет'));
 assert.ok(summary.includes('использованных при подгонке'));
 assert.ok(page.includes('href="#overview"'));
 assert.ok(page.includes('window.print()'));
 assert.ok(page.includes('@page{size:A4 portrait'));
 assert.ok(page.includes('section.id=\'robot-\'+year'));
});
