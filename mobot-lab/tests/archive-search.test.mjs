import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('archive-search.html');
test('Historical source roadmap has eight distinct leads and separates confirmed views from leads',()=>{
 assert.deepEqual([...html.matchAll(/<li class="route" id="([^"]+)"/g)].map(m=>m[1]),['archive-h05','archive-b02','archive-b03','archive-rsl','archive-b01','archive-atom','archive-tass','archive-novosibirsk']);
 for(const s of ['ОХАД 1-60933','Подпись есть; снимок не просмотрен','10 декабря 1986 года','Датированное свидетельство, не фото','01005606013','SVT Кат Ц/421','SVT Кат Ц/422','9780894486470','LCCN 2003692744','OCLC 43622199'])assert(html.includes(s),s);
 assert.match(html,/Наличие материалов по «Моботу» не установлено/);
 assert.match(html,/Книжная репродукция H06 просмотрена/);
 assert.match(html,/href=".\/variants-audit\.html#akhlamov-legasov-photo"/);
 assert.match(html,/Точная датировка и принадлежность кадра к Ч-ХВ-2 пока не подтверждены/);
 assert.match(html,/Дата публикации не равна дате съёмки/);
 assert.match(html,/не отправленный запрос/);
 assert.doesNotMatch(html,/<form|<iframe|<img|<script/i);
 assert.deepEqual([...html.matchAll(/href="(https?:\/\/[^"]+\.(?:jpg|png|webp))"/gi)].map(m=>m[1]),['https://xn----jtbfjbamd4dd.xn--p1ai/images/page/i5FRiv1y.jpg','https://xn----jtbfjbamd4dd.xn--p1ai/images/page/d8gcUAEc.jpg','https://chornobyl.in.ua/wp-content/uploads/2025/03/article-93_21.jpg','https://www.atomic-energy.ru/files/images/2015/03/robot-031.jpg','https://www.atomic-energy.ru/files/images/2015/03/robot-091.jpg','https://chnpp.gov.ua/images/phocagallery/accident/thumbs/phoca_thumb_l_robots.jpg']);
 assert.equal((html.match(/<div class="notes">/g)||[]).length,8);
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
 assert.equal((html.match(/<section class="checked"[\s\S]*?<\/section>/)?.[0].match(/<li(?: | >|>)/g)||[]).length,24);
});

test('Museum and TASS leads separate holdings, inspected media and non-Mobot results',()=>{
 const atom=html.split('id="archive-atom"')[1].split('</li>')[0];
 const tass=html.split('id="archive-tass"')[1].split('</li>')[0];
 const review=html.split('id="checked-tass2026"')[1].split('</li>')[0];
 for(const value of ['Чернобыль. Архив','Курчатовский институт','Комнаты Памяти и Славы','Центрального музея МЧС России','В. Г. Хлопина','Открытой описи кадров не найдено','право публикации не установлены'])assert(atom.includes(value),value);
 for(const value of ['source-H01','1986–1988','№ 18220076','27.05.1986','х219409_0','показывает другую машину','не означает отсутствия кадров во всём архиве','копии не заказывались']) {
  assert(tass.includes(value),value);
 }
 assert.match(tass,/2 июня 1987/);
 assert.match(review,/67 растровых файлов/);assert.match(review,/Видеоматериалы этим просмотром не охвачены/);
});

test('English archival roadmap mirrors the eight research leads and links without changing status',()=>{
 const en=read('archive-search-en.html');
 assert.match(en,/<html lang="en">/);
 const ids=x=>[...x.matchAll(/<li class="route" id="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(ids(en),ids(html));
 assert.deepEqual([...en.matchAll(/<li id="(checked-[^"]+)"/g)].map(m=>m[1]),[...html.matchAll(/<li id="(checked-[^"]+)"/g)].map(m=>m[1]));
 const external=x=>[...new Set([...x.matchAll(/href="(https?:[^"]+)"/g)].map(m=>m[1]))].sort();
 assert.deepEqual(external(en),external(html));
 for(const id of ids(html)) {
  assert(html.includes('href="./archive-search-en.html#'+id+'" hreflang="en"'));
  assert(en.includes('href="./archive-search.html#'+id+'" hreflang="ru"'));
 }
 assert.match(en,/No open image inventory was located/);
 assert.match(en,/target page not inspected/);
 assert.match(en,/18220076.*depicts a different machine/);
 assert.match(en,/67 raster files/);
 assert.match(en,/Videos were outside the scope/);
 assert.match(en,/Neither geometry nor visual score has changed/);
 assert.doesNotMatch(en,/<script|<iframe|<img|<form/);
 assert.match(en,/@page\{size:A4 portrait/);
 assert.match(read('history-en.html'),/href=".\/archive-search-en\.html">Where to find the originals/);
 assert.match(read('en.html'),/href=".\/archive-search-en\.html">Archival research roadmap/);
 assert.match(read('offline-worker.js'),/'evidence-gaps.html','archive-search.html','archive-search-en.html'/);
 assert.match(read('offline-worker.js'),/'archive-search.html','archive-search-en.html','archive-duplicates.html'/);
});

test('Ukrainian state archive review distinguishes the dated museum session from contemporary photographs',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]) {
   const c=page.split('id="checked-cdaea"')[1].split('</li>')[0];
   for(const id of ['6441','6442','33350','33351','64067','ЦФт-006440','ЦФт-006441','П-010480','П-010481','0-241892','source-M09']) assert(c.includes(id),id);
   assert.doesNotMatch(c,/<img|<iframe/);
 }
 assert.match(html,/40 карточек/);
 assert.match(en,/All 40 captions were reviewed/);
 assert.match(html,/Новых подтверждённых рабочих снимков/);
 assert.match(en,/No new confirmed working-machine images/);
});

 test('Cinema catalogue and Novosibirsk holdings are recorded without claiming photographs of either target machine',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]) {
  const route=page.split('id="archive-novosibirsk"')[1].split('</li>')[0];
  const review=page.split('id="checked-cinema"')[1].split('</li>')[0];
  for(const value of ['film-405','HTTP 503','muzveng.ru/exhibitions/','creative-nso.ru/tpost/']) assert(route.includes(value),value);
  for(const value of ['#tab-1','#tab-4','208','133','113','61','od_obl=10091','od_obl=10708','od_obl=10856','globus-nsk.ru','21042026-the-truth-of-life']) assert(review.includes(value),value);
  assert.doesNotMatch(route+review,/<img|<iframe/);
 }
 assert.match(html,/Полный фильм не просмотрен/);
 assert.match(en,/The full film has not been inspected/);
 assert.match(html,/целевые машины не опознаны/);
 assert.match(en,/neither target machine was identified/);
});

test('Novosibirsk exhibition panels, time bounds and image-use terms are bounded to actual inspected material',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]) {
  const route=page.split('id="archive-novosibirsk"')[1].split('</li>')[0];
  const panels=page.split('id="checked-nsk-panels"')[1].split('</li>')[0];
  for(const v of ['youmuseum.ru/services/museum-collections/','1vel72lfqgvfspbs20r4ak7cxfby10bk.pdf#page=3','1vel72lfqgvfspbs20r4ak7cxfby10bk.pdf#page=10','01-4-380','300–600 dpi','400/500/700','2046','libmoshkovo.ru/ch/book.html']) assert(route.includes(v),v);
  for(const v of ['18','800','i5FRiv1y.jpg','d8gcUAEc.jpg']) assert(panels.includes(v),v);
  assert.doesNotMatch(route+panels,/<img|<iframe|<form/);
 }
 assert.match(html,/28.09–01.11.1986 и 24.06–11.07.1988/);
 assert.match(html,/заявка не отправлялась/);
 assert.match(en,/no application was sent/);
 assert.match(en,/do not count the two publications as independent exposures/);
});

test('Bilingual quick navigation resolves every existing lead and reviewed collection with no script',()=>{
 const en=read('archive-search-en.html');
 const idsOf=(page,re)=>[...page.matchAll(re)].map(m=>m[1]);
 const all=[];
 for(const page of [html,en]){
  const nav=page.match(/<nav class="jump-nav"[\s\S]*?<\/nav>/)[0];
  const routes=idsOf(page,/<li class="route" id="([^"]+)"/g);
  const reviewed=idsOf(page,/<li id="(checked-[^"]+)"/g);
  assert.equal(routes.length,8);
  assert.equal(reviewed.length,24);
  const targets=idsOf(nav,/href="#([^"]+)"/g);
  assert.deepEqual(targets,[...routes,...reviewed]);
  assert.equal(new Set(targets).size,32);
  for(const target of targets)assert.equal(page.split('id="'+target+'"').length,2,target);
  assert.equal((page.match(/class="jump-return" href="#archive-overview"/g)||[]).length,32);
  assert.match(nav,/<details id="jump-routes" open>/);
  assert.match(nav,/<details id="jump-checked">/);
  assert.match(page,/@media print\{\.jump-nav,\.jump-return\{display:none!important/);
  assert.doesNotMatch(nav,/<script|<input|<form|onclick/i);
  all.push(targets);
 }
 assert.deepEqual(all[0],all[1]);
});

test('Early museum and MAMM research distinguishes publication dates, partial views and unexamined holdings',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const museum=page.split('id="checked-museum2011"')[1].split('</li>')[0];
  const mamm=page.split('id="checked-mamm"')[1].split('</li>')[0];
  for(const v of ['chornobyl.in.ua/chernobyl-robot.html','article-93_21.jpg','article-93_28','M03/J31','atomic-energy.ru/photo/55618','robot-031','robot-091','EXIF'])assert(museum.includes(v),v);
  for(const v of ['mamm.art/en/exhibitions/chernobyl-25-years-later/','fmbafmbc.ru/o-tsentre/struktura-tsentra/muzey/','fmbafmbc.ru/news/dobro-pozhalovat-v-muzey.html','16','2011','2016'])assert(mamm.includes(v),v);
  assert.doesNotMatch(museum+mamm,/<img|<iframe|<form/);
 }
 assert.match(html,/надёжно идентифицировать её как Ч-ХВ-2 нельзя/);
 assert.match(en,/cannot be confidently identified as Ch-KhV-2/);
 assert.match(html,/не полный каталог архивных кадров/);
 assert.match(en,/not a complete catalogue of archival photographs/);
 assert.match(html,/результаты не просмотрены/);
 assert.match(en,/search results were not reviewed/);
 const ruHistory=read('history.html'),enHistory=read('history-en.html');
 for(const page of [ruHistory,enHistory]){
  assert.match(page,/id="museum2011"/);
  assert(page.indexOf('id="museum2011"')<page.indexOf('id="museum2015"'));
  assert(page.includes('https://lplaces.com/en/technique/robot'));
  assert(page.includes('https://chornobyl.in.ua/chernobyl-robot.html'));
 }
 assert.match(ruHistory,/дезактивации, окраске и переносе техники/);
 assert.match(enHistory,/decontamination, painting and moving the equipment/);
});

test('Official ChNPP photo albums are one bounded review and a separate archive-collection lead',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const record=page.split('id="checked-chnpp"')[1].split('</li>')[0];
  for(const v of ['chnpp.gov.ua/ua/infotsentr/fotoalbom/category/7-avariya-1986-roku','chnpp.gov.ua/en/component/phocagallery/category/9-avariya-1986-roku-3','phoca_thumb_l_robots.jpg','1540 × 1080','category/12-budivnitstvo-ob-ektu-ukrittya-3','5758-search-of-photos-from-1986','6258-masshtabnij-zbir-fotografij','CC BY 4.0','All Rights Reserved','EXIF'])assert(record.includes(v),v);
  assert.doesNotMatch(record,/<img|<iframe|<form|<script/);
 }
 assert.match(html,/все 14 доступных фотографий/);
 assert.match(html,/те же 14 файлов, это не независимая коллекция/);
 assert.match(html,/все 16 кадров альбома/);
 assert.match(html,/Среди 30 просмотренных изображений опознаваемых Ч-ХВ или Ч-ХВ-2 нет/);
 assert.match(html,/Полная опись и наличие в фонде целевых кадров не установлены/);
 assert.match(html,/Изображения не перепубликовались, запросы не отправлялись/);
 assert.match(en,/all 14 available large photographs were inspected/);
 assert.match(en,/same 14 files, not an independent collection/);
 assert.match(en,/All 16 photographs/);
 assert.match(en,/Neither Ch-KhV nor Ch-KhV-2 is recognisable in the 30 inspected images/);
 assert.match(en,/A complete inventory and holdings of target photographs have not been established/);
 assert.match(en,/No images were republished and no requests were sent/);
});

test('RGAKFFD and documentary film museum searches distinguish catalogue records from inspected images and unviewed films',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const rg=page.split('id="checked-rgakfd"')[1].split('</li>')[0];
  const cs=page.split('id="checked-csdf"')[1].split('</li>')[0];
  for(const v of ['photo.rgakfd.ru/','p2.v=%D0%A7%D0%B5%D1%80%D0%BD%D0%BE%D0%B1%D1%8B%D0%BB%D1%8C','П-1264','П-1265','rgakfd.ru/catalog/films/','rgakfd.ru/catalog/video/','HTTP 503','14'])assert(rg.includes(v),v);
  for(const v of ['csdfmuseum.ru/projects/kolokol','csdfmuseum.ru/projects/vladimir-sinelnikov-1937-2018','23','SHA-256','12111.jpg / 1211.jpg','чернобыль1.jpg / img704.jpg','21','22','16'])assert(cs.includes(v),v);
  assert.doesNotMatch(rg+cs,/<img|<iframe|<form|<script/);
 }
 assert.match(html,/просмотрены аннотации всех 14 карточек/);
 assert.match(html,/их содержимое не просмотрено/);
 assert.match(html,/21 различная контрольная сумма не означает 21 независимый снимок/);
 assert.match(html,/Встроенное видео не просмотрено/);
 assert.match(en,/all 14 captions on two pages reviewed/);
 assert.match(en,/their contents were not inspected/);
 assert.match(en,/21 distinct file hashes do not mean 21 independent photographs/);
 assert.match(en,/Embedded films were not viewed/);
});
test('Every reviewed archive record has a direct same-ID language link hidden on paper',()=>{
 const en=read('archive-search-en.html');
 for(const [page,target,lang] of [[html,'archive-search-en.html','en'],[en,'archive-search.html','ru']]){
  const ids=[...page.matchAll(/<li id="(checked-[^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,24);
  for(const id of ids){
   const card=page.split('<li id="'+id+'"')[1].split('</li>')[0];
   assert(card.includes('class="review-lang" href="./'+target+'#'+id+'" hreflang="'+lang+'" lang="'+lang+'"'),id);
  }
  assert.match(page,/@media print\{\.review-actions\{display:none!important\}\}/);
 }
});

test('One-page source brief distinguishes visual score, duplicate files and unconfirmed historical evidence',()=>{
 const en=read('archive-search-en.html');
 for(const [page,other,lang,history] of [[html,'archive-search-en.html','en','history.html'],[en,'archive-search.html','ru','history-en.html']]){
  const brief=page.split('<section class="source-brief" id="source-brief"')[1].split('</section>')[0];
  assert.equal((brief.match(/class="brief-stat(?: brief-rating)?"/g)||[]).length,4);
  assert.equal((brief.match(/class="brief-kind"/g)||[]).length,4);
  for(const value of ['95/100','79','≥23','23','H05','1-60933','H06','M09','2015','2011','v31','v44','./variants-audit.html#kuzin-photo-60933','./variants-audit.html#akhlamov-legasov-photo','./variants-audit.html#source-M09','./likeness.html','./'+history,'./archive-duplicates.html','./evidence-gaps.html','#archive-overview'])assert(brief.includes(value),value);
  assert(brief.includes('href="./'+other+'#source-brief" hreflang="'+lang+'"'));
  assert.match(page,/main:has\(>#source-brief:target\)>:not\(#source-brief\)\{display:none!important\}/);
  assert.match(page,/main:has\(>#source-brief:target\)>#source-brief\{display:block!important/);
  assert.match(page,/<a href="#source-brief">/);
  assert.doesNotMatch(brief,/<img|<iframe|<script|<form/);
 }
 assert.match(html,/визуальная оценка каждой модели · не обмеры/);
 assert.match(html,/Это не метрологическая точность/);
 assert.match(html,/8 приоритетных направлений и 24 проверенных групп/);
 assert.match(en,/visual rating of each model · not measurements/);
 assert.match(en,/not metrological accuracy/);
 assert.match(en,/8 priority leads and 24 reviewed source groups/);
});


test('Portable evidence briefs are dated, one A4 page, linked from both exhibition entry points',()=>{
 const prefix='https://step3dlab.github.io/vr_anapa/mobot-lab/';
 for(const [lang,page,showcase,history,hash] of [
   ['ru','archive-search.html','showcase.html','history.html','abb935900d4f0a1033b1473d2ccf4b264e928b3bcd797c8523f157885bb2d9e9'],
   ['en','archive-search-en.html','en.html','history-en.html','b712ba2418011ee1c422a205229d2fc38696638e78b7e86cac926817fd81989b']
 ]){
   const filename='downloads/mobot-source-brief-20270102-'+lang+'.pdf';
   const bytes=readFileSync(new URL('../'+filename,import.meta.url));
   assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
   assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
   const pdf=bytes.toString('latin1');
   assert.equal((pdf.match(/\/Type\s*\/Page\b/g)||[]).length,1);
   assert.match(pdf,/\/MediaBox \[ 0 0 595\.2756 841\.8898 \]/);
   const uris=new Set([...pdf.matchAll(/\/URI \(([^)]+)\)/g)].map(m=>m[1]));
   const expected=new Set([page+'#source-brief',history,'likeness.html','variants-audit.html#kuzin-photo-60933','variants-audit.html#akhlamov-legasov-photo','variants-audit.html#source-M09'].map(p=>prefix+p));
   assert.deepEqual(uris,expected,'Only public and exact source targets');
   for(const entry of [page,showcase]){
     assert(read(entry).includes('href="./'+filename+'" download title="'));
   }
   assert(read(showcase).includes('href="./'+page+'#source-brief"'));
 }
});

test('UNIAN photo bank review separates public cards, selected previews, duplicate files and an inaccessible collection',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const unian=page.split('id="checked-unian"')[1].split('</li>')[0];
  const album=page.split('id="archive-rsl"')[1].split('</li>')[0];
  for(const v of ['photo.unian.ua/theme/689-chernobylskaya-katastrofa-arhivnye-foto.html','157','92','24','33','55','54','34877','34875','35030','34897','2006','1986','SHA-256','HTTP 403','tsdaea.archives.gov.ua/Publications/2026/chornobyl_40/'])assert(unian.includes(v),v);
  for(const v of ['search.rsl.ru/ru/record/01009453935','258','4-87198-781-7','IZO 142/4.354'])assert(album.includes(v),v);
  assert.doesNotMatch(unian,/<img|<iframe|<form|<script/);
 }
 assert.match(html,/55 просмотренных миниатюр не позволяет уверенно опознать/);
 assert.match(html,/не всего архива УНИАН и не полноразмерных оригиналов/);
 assert.match(html,/страницы альбома не просмотрены/);
 assert.match(html,/срез 02.01, 05:00 МСК/);
 assert.match(en,/Neither target machine is confidently identifiable in the 55 inspected thumbnails/);
 assert.match(en,/not of the entire UNIAN archive or full-resolution originals/);
 assert.match(en,/album pages have not been inspected/);
 assert.match(en,/2 Jan, 05:00 MSK snapshot/);
});

test('Strannik eyewitness photos distinguish original posts, later reproductions, collage and anniversary images',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const strannik=page.split('id="checked-strannik"')[1].split('</li>')[0];
  for(const v of ['av-strannik.livejournal.com/19023.html','av-strannik.livejournal.com/201984.html','ridero.ru/books/sudba_nakonchikepera/freeText/','bigpicture.ru/chernobylskaya-aes-avgust-1986/','chernobylproject.blogspot.com/2011/07/talking-to-aleksandr-v-strannik.html','chernobylproject.blogspot.com/2011/07/story-of-photographer-and-chernobyl.html','17','20','47','44','27','0–4','256','35','HTTP 403'])assert(strannik.includes(v),v);
  assert.doesNotMatch(strannik,/<img|<iframe|<form|<script/);
 }
 assert.match(html,/44 представления 17 сюжетов 1986 года, один коллаж и две поздние фотографии/);
 assert.match(html,/не точность реконструкции/);
 assert.match(html,/Опознаваемого «Мобота» на них нет/);
 assert.match(en,/44 representations of 17 scenes from 1986, one collage and two later photographs/);
 assert.match(en,/not reconstruction accuracy/);
 assert.match(en,/No Mobot is recognisable/);
});

test('Eyewitness albums and Borovoy book distinguish thumbnails, reproductions and raster objects',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const ch=page.split('id="checked-chernov"')[1].split('</li>')[0];
  const si=page.split('id="checked-simakov"')[1].split('</li>')[0];
  const bo=page.split('id="checked-borovoy"')[1].split('</li>')[0];
  for(const v of ['Archive_CHAES.html','Album_Chernov/index-frame.html','Album_Solovey/index-frame.html','42','18','120 px','14','HTTP 406'])assert(ch.includes(v),v);
  for(const v of ['chernobyl-87-photo-album-made-by-chernobyl-liquidators','1987','24','SHA-256','19','21'])assert(si.includes(v),v);
  for(const v of ['2026_Borovoy_book_web.pdf#page=3','2026_Borovoy_book_web.pdf#page=63','978-5-907375-27-7','296','297','187','144','Мобот','Батанов'])assert(bo.includes(v),v);
  assert.doesNotMatch(ch+si+bo,/<img|<iframe|<script|<form/);
 }
 assert.match(html,/соответствующие оригиналы не просмотрены/);
 assert.match(html,/не 24 независимых кадра/);
 assert.match(html,/не 187 архивных фотографий/);
 assert.match(en,/corresponding originals were not inspected/);
 assert.match(en,/not 24 independent exposures/);
 assert.match(en,/not 187 archival photographs/);
});

test('Reportage text edition is not confused with uninspected photo album editions and sample spreads',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
   const route=page.split('id="archive-rsl"')[1].split('</li>')[0];
   const book=page.split('id="checked-illesh"')[1].split('</li>')[0];
   for(const v of ['01009453935','2020-02acquisitions.pdf#page=6','E 16920','[256]','nb-akhud.ru/o-biblioteke/pravila-zapisi','BA53534743','5-85250-195-6','1989','#checked-illesh'])assert(route.includes(v),v);
   for(const v of ['illesh_reportazh-iz-chernobylya_1988/0000/02/','5-244-00351-8','177','0172','kniga-chernobylskiy-reportazh-fotoalbom-a-pokrovskiy-1988-g/','10'])assert(book.includes(v),v);
   assert.doesNotMatch(book+route,/<img|<form|<script|<iframe/);
 }
 assert.match(html,/полный фотоальбом не просмотрен/);assert.match(en,/full photo album was not inspected/);
 assert.match(html,/не Москве/);assert.match(en,/not Moscow/);
 assert.match(html,/фотоиллюстраций не обнаружено/);assert.match(en,/No photographic plates were observed/);
});


test('Museum catalogue coverage is metadata only; CCCB report is not its uninspected image catalogue',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const kyiv=page.split('id="checked-kyiv-catalog"')[1].split('</li>')[0];
  const cccb=page.split('id="checked-cccb"')[1].split('</li>')[0];
  for(const v of ['museum.mincult.gov.ua/museums/natsionalnyy-muzey-chornobyl','?page=18','139','18','800 × 594','foto-sepiya-panorama','foto-kolorove','chornobyldigital2023','15'])assert(kyiv.includes(v),v);
  for(const v of ['cccb.org/en/w/exhibitions/once-upon-a-time-chernobyl','memoria_cccb_2006_en.pdf#page=4','memoria_cccb_2006_en.pdf#page=27','memoria_cccb_2006_en.pdf#page=31','memoria_cccb_2006_en.pdf#page=44','175','200','197','84-9803-120-6','84-9803-121-4','9788498031218'])assert(cccb.includes(v),v);
  assert.doesNotMatch(kyiv+cccb,/<img|<script|<form|<iframe/);
 }
 assert.match(html,/сверка метаданных, не просмотр 139 фотографий/);
 assert.match(en,/metadata review, not inspection of 139 photographs/);
 assert.match(html,/Сам каталог и архивные кадры экспозиции не просмотрены/);
 assert.match(en,/catalogue itself and the exhibition's archive footage were not inspected/);
});

test('Archive review filters classify every card consistently while preserving static access and print',()=>{
 const en=read('archive-search-en.html');
 const expected={
  images:['iaea','kurchatov','spbpu','1996','sus1997','nsk-panels','museum2011','chnpp','simakov','borovoy'],
  partial:['tass2026','cdaea','cinema','mamm','csdf','unian','strannik','chernov','illesh','kyiv-catalog','cccb','ibiblio','regional'],
  metadata:['rgakfd']
 };
 for(const page of [html,en]){
  const found={images:[],partial:[],metadata:[]};
  for(const m of page.matchAll(/<li id="checked-([^"]+)" data-review="([^"]+)"><span class="review-scope">[^<]+<\/span>/g))found[m[2]].push(m[1]);
  assert.deepEqual(found,expected);
  assert.equal((page.match(/<input id="review-(?:all|images|partial|metadata)" type="radio" name="review-scope"/g)||[]).length,4);
  assert.match(page,/id="review-all" type="radio" name="review-scope" value="all" checked/);
  assert.match(page,/aria-describedby="review-filter-note review-filter-help"/);
  for(const kind of Object.keys(expected))assert(page.includes('.checked:has(#review-'+kind+':checked)>ul>li:not([data-review='+kind+']):not(:target)'));
  assert.match(page,/@media print\{\.review-filter,\.review-scope\{display:none!important\}\}/);
  assert.match(page,/href="#reviewed-collections"/);
  assert.doesNotMatch(page,/<script|<iframe|<img|<form/i);
 }
});

test('Ibiblio and regional exhibition reviews preserve access boundaries and distinguish photographed displays from original collections',()=>{
 const en=read('archive-search-en.html');
 for(const page of [html,en]){
  const ib=page.split('id="checked-ibiblio"')[1].split('</li>')[0],region=page.split('id="checked-regional"')[1].split('</li>')[0];
  for(const v of ['ibiblio.org/chernobyl/photos.shtml','ibiblio.org/chernobyl/gallery/gallery.shtml','223','28','100','193','HTTP 503','SHA-256'])assert(ib.includes(v),v);
  for(const v of ['kharkivoda.gov.ua/news/54958','kharkivoda.gov.ua/news/73814','kharkivoda.gov.ua/news/75932','infocity.kharkiv.ua','museum.vinnytsia.ua/exhibitions/2021/chornobyl-tragedy','26','19','30','50','2011','2015','2026','SHA-256'])assert(region.includes(v),v);
  assert.doesNotMatch(ib+region,/<img|<form|<script|<iframe/);
 }
 assert.match(html,/193 миниатюры не запрашивались/);
 assert.match(en,/193 other thumbnails were not requested/);
 assert.match(html,/фактическое поступление и инвентарные номера не установлены/);
 assert.match(en,/actual accession and inventory numbers are unverified/);
});
