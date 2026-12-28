// Device-only ledger. An observation can never erase an independent pass.
const key=(year,task)=>'mobot.training.1.'+year+'.'+task;
export const modes={auto:'Автопоказ',mixed:'С поддержкой',manual:'Вручную'};
export function results(year,task){
  try {
    const saved=JSON.parse(localStorage.getItem(key(year,task)));
    return Object.keys(modes).flatMap(mode=>{
      const r=saved?.[mode];
      return r&&typeof r.summary==='string'&&Number.isFinite(r.when)?[{...r,mode}]:[];
    }).sort((a,b)=>b.when-a.when);
  }catch{return []}
}
export function recordPass(year,task,mode,summary){
  if(!Object.hasOwn(modes,mode))return;
  try{
    const rows=Object.fromEntries(results(year,task).map(row=>[row.mode,row]));
    rows[mode]={summary:String(summary).slice(0,320),when:Date.now()};
    localStorage.setItem(key(year,task),JSON.stringify(rows));
  }catch{/* Restricted storage does not prevent training. */}
}
export function clearPasses(year){
  for(const name of ['clear','survey','curb']){
    try{localStorage.removeItem(key(year,name))}catch{}
  }
}
