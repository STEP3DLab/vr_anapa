"""Create a static photo-research checklist from the preserved archive audit.
Scores are historical and are not revised by this projection."""
from pathlib import Path
from collections import defaultdict
from urllib.parse import urlencode
from html import escape
import csv

root=Path(__file__).resolve().parents[1]
with (root/'data/archive-audit-revision.csv').open(encoding='utf-8-sig',newline='') as fp:
    rows=list(csv.DictReader(fp,delimiter=';'))
groups=defaultdict(list)
for r in rows:
    score=r['После /100']
    if not score.isdigit() or int(score)<60:
        groups[(r['Год'], r['Что остаётся допущением или какой кадр нужен'])].append(r)
assert len(rows)==127 and sum(map(len,groups.values()))==23 and len(groups)==14
names={
 ('1986','58'):'Кабельный отсек и наружное оснащение',
 ('1986','3'):'Ходовая: оба борта',
 ('1986','30'):'Стрела в профиль',
 ('1986','38'):'Открытая рамка грейфера',
 ('1986','42'):'Внутренняя сторона грейфера',
 ('1986','46'):'Ненагруженный ковш',
 ('1987','60'):'Оснащение и открытый отсек',
 ('1987','9'):'Ходовая и подвеска',
 ('1987','17'):'Задний и верхний вид корпуса',
 ('1987','8'):'Ступицы обеих сторон',
 ('1987','21'):'Поворотная опора сверху',
 ('1987','34'):'Оголовок стрелы',
 ('1987','40'):'Схват сбоку',
 ('1987','53'):'Ковш в трёх положениях',
}
e=escape
parts=[]
for year in ('1986','1987'):
    machine='Ч-ХВ' if year=='1986' else 'Ч-ХВ-2'
    subset=sorted(((gap,rs) for (y,gap),rs in groups.items() if y==year),key=lambda x:(-len(x[1]),int(x[1][0]['Строка машины'])))
    rv=[r for _,rs in subset for r in rs]
    unknown=sum(not r['После /100'].isdigit() for r in rv)
    parts.append(f'<section class="machine" id="year-{year}"><header class="machine-head"><h2>{machine} · {year}</h2><p>{len(subset)} групп · {len(rv)-unknown} ниже 60 · {unknown} без оценки</p></header>')
    for idx,(gap,rs) in enumerate(subset,1):
        key=f'{year}-{rs[0]["Строка машины"]}'
        parts.append(f'<article class="card" id="gap-{key}" data-year="{year}" data-count="{len(rs)}"><div class="card-top"><h3>{e(names[(year,rs[0]["Строка машины"])])}</h3><span class="pill">Позиций: {len(rs)}</span></div><p class="task"><strong>Нужный материал по исходному аудиту:</strong> <span class="gap-text">{e(gap)}</span></p><ul class="rows">')
        for r in rs:
            score=r['После /100']
            query=urlencode({'scoreYear':year,'scoreBand':'all','scoreQ':r['Деталь']})
            url=f'./variants-audit.html?{query}#score-explorer'
            unknown_class=' unknown' if not score.isdigit() else ''
            parts.append(f'<li data-row="{e(r["Строка машины"])}" data-score="{e(score)}"><a href="{e(url,quote=True)}">№{e(r["Строка машины"])} · {e(r["Деталь"])}</a><span class="score{unknown_class}">{e(score)}'+('/100' if score.isdigit() else '')+'</span></li>')
        parts.append('</ul><details class="evidence"><summary>Ракурсы, неопределённость и исходные замечания</summary>')
        for r in rs:
            parts.append(f'<p><strong>№{e(r["Строка машины"])}:</strong> {e(r["Кадры и ракурсы"] or "Не указаны.")}<br><span class="muted">{e(r["Погрешность и единицы"] or "Погрешность не установлена.")}</span></p>')
        parts.append('</details><div class="write"><span>□ получено · □ проверено на v31/v44</span><span>Источник / дата: __________________</span></div></article>')
    parts.append('</section>')
body='\n'.join(parts)
html='''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Мобот — приоритеты архивного фотопоиска</title>
<style>
:root{color-scheme:light;--ink:#132b43;--sub:#415a6c;--accent:#0d507e;--line:#c8d6df;--bg:#f4f8fb}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{font:16px/1.55 system-ui,-apple-system,Arial,sans-serif;color:var(--ink);background:var(--bg);margin:0}main{max-width:1180px;margin:auto;padding:clamp(16px,4vw,40px)}a{color:var(--accent);text-underline-offset:3px;overflow-wrap:anywhere}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #3788b8;outline-offset:4px}h1,h2,h3{line-height:1.2;margin:0 0 .5em}h1{font-size:clamp(30px,4.4vw,44px);letter-spacing:-.035em}h2{font-size:24px}h3{font-size:19px}.eyebrow{letter-spacing:.1em;color:var(--accent);font-size:12px;font-weight:750;text-transform:uppercase}p{margin:.55em 0}.hero{background:white;padding:clamp(16px,3vw,28px);border:1px solid var(--line);border-radius:18px}.subhead{color:var(--sub);max-width:80ch}.metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:20px 0}.metrics div{padding:13px 10px;border:1px solid var(--line);border-radius:12px;background:#f1f7fa}.metrics strong{display:block;font-size:28px;line-height:1.15}.metrics span{font-size:12px;color:var(--sub)}.notice{border-left:4px solid #b17c29;padding:10px 12px;background:#fff7e9;border-radius:5px;margin:16px 0}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.actions a,.actions button{font:inherit;font-weight:650;display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border:1px solid #7893a5;border-radius:9px;background:white;color:var(--accent);cursor:pointer;text-decoration:none}.actions .primary{background:#0d507e;color:#fff;border-color:#0d507e}.machine{margin-top:28px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.machine-head{grid-column:1/-1;padding-top:8px;border-top:1px solid var(--line);display:flex;align-items:flex-end;justify-content:space-between;gap:8px;flex-wrap:wrap}.machine-head p{color:var(--sub);font-size:14px}.card{min-width:0;overflow-wrap:anywhere;background:white;border:1px solid var(--line);border-radius:12px;padding:16px;break-inside:avoid;scroll-margin:16px}.card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}.pill{white-space:nowrap;font-size:12px;font-weight:700;padding:3px 8px;border-radius:99px;background:#e8f2f8;color:#174c70}.task{font-size:14px}.rows{list-style:none;padding:0;margin:12px 0}.rows li{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid #e2e9ee;font-size:14px}.score{font-variant-numeric:tabular-nums;white-space:nowrap;color:#784818;font-weight:700}.score.unknown{color:#425a75;font-style:italic}.evidence{border-top:1px dashed var(--line);padding-top:8px;font-size:13px}.evidence summary{cursor:pointer;color:var(--accent);font-weight:650;min-height:32px}.muted{color:var(--sub)}.write{display:grid;gap:7px;font-size:12px;color:var(--sub);margin-top:10px}.write span:last-child{min-height:22px}.footer{color:var(--sub);font-size:13px;margin-top:24px;border-top:1px solid var(--line);padding-top:10px}
@media(max-width:680px){.machine{grid-template-columns:minmax(0,1fr)}.card{padding:12px}.metrics strong{font-size:23px}.metrics div{padding:8px 6px}.metrics span{font-size:11px}.actions a,.actions button{width:100%;justify-content:center}.card-top{flex-wrap:wrap}}
@page{size:A4 portrait;margin:10mm}@media print{html{scroll-behavior:auto}body{background:white;font-size:10pt;color:black}main{padding:0;margin:0;max-width:none}.hero{border:0;padding:0}.eyebrow{font-size:8pt}.hero h1{font-size:22pt}.metrics{margin:6px 0;gap:6px}.metrics strong{font-size:16pt}.metrics div{padding:5px 7px}.notice{background:white;padding:3px 6px;margin:6px 0}.actions,.evidence{display:none}.machine{display:block;margin-top:10px}.machine+section{break-before:page}.machine-head{display:block}.card{padding:7px 9px;border-radius:0;margin:5px 0;break-inside:avoid}.card h3{font-size:12pt}.task,.rows li{font-size:9pt;line-height:1.35}.rows{margin:4px 0}.rows li{padding:3px 0}.write{font-size:9pt;grid-template-columns:1fr 1fr;gap:2px}.score{color:black}a{color:black;text-decoration:none}.pill{background:white;font-size:9pt}.footer{font-size:8pt}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style></head><body><main>
<header class="hero"><p class="eyebrow">Лаборатория «Мобот» · Контроль источников</p><h1>Что ещё нужно найти в фотоархиве</h1><p class="subhead">Памятка для сверки с разработчиками и поиска недостающих материалов. 23 позиции из исторической таблицы сгруппированы в 14 комплектов: один удачный источник может помочь уточнить несколько строк.</p>
<div class="metrics"><div><strong>23</strong><span>приоритетные строки</span></div><div><strong>14</strong><span>групп материалов</span></div><div><strong>7</strong><span>без оценки</span></div></div>
<p class="notice"><strong>Важно:</strong> это очередь повторной проверки на основе v29a (1986) и v41 (1987), а не список дефектов актуальных v31/v44. Отобраны исходные оценки ниже 60 или «н/о». Количество строк не является весом вклада в сходство. Новых баллов не начислено; по полученным материалам нужна отдельная сверка актуальной модели.</p>
<nav class="actions" aria-label="Действия"><a class="primary" href="#year-1986">Ч-ХВ · 1986</a><a class="primary" href="#year-1987">Ч-ХВ-2 · 1987</a><button type="button" onclick="window.print()">Печать / PDF</button><a href="./variants-audit.html#score-explorer">Все 127 оценок</a><a href="./likeness.html">Актуальное сравнение</a></nav></header>
''' + body + '''
<footer class="footer">Источник: <a href="./data/archive-audit-revision.csv" download>исходная таблица архивного аудита (CSV)</a>. В группах сохранены без изменений формулировки недостающих материалов, номера строк и значения прежней шкалы. Группы отсортированы по числу охваченных строк внутри машины. Данные не подтверждают наличие перечисленных материалов. Памятка не является запросом в архив и не отправляется третьим лицам автоматически.</footer></main></body></html>
'''
(root/'evidence-gaps.html').write_text(html,encoding='utf-8')
