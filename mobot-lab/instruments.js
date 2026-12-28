// Display time is distinct from physical model time when a demonstration is accelerated.
export function createInstruments(panel,year,w,e,read){
 const section=document.createElement('section');
 section.id='instruments';
 section.innerHTML=`<div><strong></strong><button type="button" title="Скачать показания этого заезда" disabled>Данные CSV</button></div>
 <canvas width="780" height="174" role="img"></canvas><div><span></span><output></output></div>`;
 panel.querySelector('.divider').after(section);
 const $=s=>section.querySelector(s),c=$('canvas').getContext('2d');
 let points=[],elapsed=0,modelTime=0,last=-1,peak=0,kind='';
 const dt=.2;
 function reset(){
   elapsed=0;modelTime=0;points=[];last=-1;peak=0;kind='';
   $('button').disabled=true;
 }
 function tick(driving,delta,rate){
   if(!driving)return;
   if(kind&&kind!==driving)reset();
   kind=driving;
   const clean=kind==='clear',motor=clean?w.motor:e.motor;
   const done=clean?w.done:e.done;
   if(done&&points.at(-1)?.done)return;
   elapsed+=delta;modelTime+=delta*rate;
   const value=clean?Math.round(motor.force):read();
   peak=Math.max(peak,value,clean?Math.round(w.maxForce):e.peak);
   if(last>=0&&elapsed-last<dt-1e-8&&!done)return;
   last=elapsed;
   points.push({elapsed,modelTime,value,speed:motor.speed*3.6,path:clean?w.distance:e.distance,extra:clean?w.tether.force:e.remaining,done});
   if(points.length>18000)points.shift();
   if($('button').disabled)$('button').disabled=false;
   const unit=clean?'Н':'Р/ч',title=clean?'Сопротивление, Н':'Мощность дозы, Р/ч';
   $('strong').textContent=title;
   const view=points.slice(-125).filter(p=>p.elapsed>=elapsed-24);
   const max=Math.max(clean?500:50,Math.ceil(peak/(clean?500:50))*(clean?500:50));
   const span=Math.max(6,Math.min(24,elapsed)),start=Math.max(0,elapsed-span);
   const W=c.canvas.width,H=c.canvas.height,pad=77;
   const X=t=>pad+(t-start)/span*(W-pad-15),Y=v=>H-13-v/max*(H-32);
   c.clearRect(0,0,W,H);c.font='500 27px Arial';c.textAlign='right';c.textBaseline='middle';
   for(const v of [0,max/2,max]){
     c.fillStyle='#54708a';c.fillText(String(v),pad-12,Y(v));
     c.strokeStyle='#cedeea';c.lineWidth=2;c.beginPath();c.moveTo(pad,Y(v));c.lineTo(W-6,Y(v));c.stroke();
   }
   c.beginPath();c.strokeStyle=clean?'#1163bf':'#04756c';c.lineWidth=5;c.lineJoin='round';
   for(const p of view)c.lineTo(X(p.elapsed),Y(p.value));
   c.stroke();
   c.lineTo(X(elapsed),Y(0));c.lineTo(X(view[0].elapsed),Y(0));c.closePath();
   c.fillStyle=clean?'#0068d81b':'#00826f1c';c.fill();
   c.beginPath();c.arc(X(elapsed),Y(value),8,0,Math.PI*2);c.fillStyle=c.strokeStyle;c.fill();
   const text='Пик '+peak+' '+unit;
   $('canvas').setAttribute('aria-label',title+' · '+value+' · '+text);
   $('span').textContent=Math.floor(start)+'–'+Math.ceil(elapsed)+' с';
   $('output').textContent=text;
 }
 $('button').onclick=()=>{
   const clean=kind==='clear';
   const fmt=v=>v.toFixed(3).replace('.',',');
   const labels=['Время на экране (с)','Время модели (с)','Путь (м)','Скорость (км/ч)',clean?'Сопротивление (Н)':'Учебное показание (Р/ч)',clean?'Натяжение (Н)':'До точки (м)'];
   const rows=points.map(p=>[p.elapsed,p.modelTime,p.path,p.speed,p.value,p.extra].map(fmt).join(';'));
   const url=URL.createObjectURL(new Blob(['\uFEFF'+[labels.join(';'),...rows].join('\r\n')],{type:'text/csv;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;a.download='Mobot-'+year+'-'+kind+'-data.csv';a.click();
   setTimeout(()=>URL.revokeObjectURL(url),20000)
 };
 return {reset,tick}
}
