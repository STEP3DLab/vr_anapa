import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('archive-search.html');
test('Historical source roadmap has five distinct leads and separates confirmed views from leads',()=>{
 assert.deepEqual([...html.matchAll(/<li class="route" id="([^"]+)"/g)].map(m=>m[1]),['archive-h05','archive-b02','archive-b03','archive-rsl','archive-b01']);
 for(const s of ['ОХАД 1-60933','Подпись есть; снимок не просмотрен','10 декабря 1986 года','Датированное свидетельство, не фото','01005606013','SVT Кат Ц/421','SVT Кат Ц/422','9780894486470','LCCN 2003692744','OCLC 43622199'])assert(html.includes(s),s);
 assert.match(html,/Наличие материалов по «Моботу» не установлено/);
 assert.match(html,/Книжная репродукция H06 просмотрена/);
 assert.match(html,/href=".\/variants-audit\.html#akhlamov-legasov-photo"/);
 assert.match(html,/Точная датировка и принадлежность кадра к Ч-ХВ-2 пока не подтверждены/);
 assert.match(html,/Дата публикации не равна дате съёмки/);
 assert.match(html,/не отправленный запрос/);
 assert.doesNotMatch(html,/<form|<iframe|<img|<script|https?:\/\/[^"]+\.(?:jpg|png|webp)"/i);
 assert.equal((html.match(/<div class="notes">/g)||[]).length,5);
});
test('Checked collections are bounded and do not claim universal absence',()=>{
 for(const s of ['все 45 опубликованных превью','с. 153–168','с. 126–136','все 9 страниц','все 33 страницы фотоальбома','с. 748–780','с. 258–273','Отсутствие опознанных кадров относится только к указанным просмотренным материалам'])assert(html.includes(s),s);
});
test('Roadmap is linked from gap and history pages and included in offline installation',()=>{
 for(const p of ['evidence-gaps.html','history.html']) assert.match(read(p),/href=".\/archive-search.html">Где искать оригиналы/);
 assert.match(read('offline-worker.js'),/'evidence-gaps.html','archive-search.html'/);
 assert.match(html,/@page\{size:A4 portrait/);
 for(const p of ['evidence-gaps','history','variants-audit'])assert(html.includes('href="./'+p+'.html'));
});

test('Print and archive routes distinguish reviewed sources from unconfirmed holdings',()=>{
 for(const s of ['точный печатный лист H06 не установлен','RGUB%5CBIBL%5C0000891463','Наличие подшивок нужных годов','https://library.bmstu.ru/Catalog/','id="checked-1996"','id="checked-sus1997"'])assert(html.includes(s),s);
 assert.equal((html.match(/<section class="checked"[\s\S]*?<\/section>/)?.[0].match(/<li(?: | >|>)/g)||[]).length,5);
});
