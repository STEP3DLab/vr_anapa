// Position of the chassis reference point, measured from its neutral pose.
// Both marks are inside the free strip of the training yard on both machines.
export function stopDrill(){
  let phase=0,stops=[],contact=false;
  function reset(){phase=0;stops=[];contact=false}
  function start(){reset();phase=1}
  function check(x,z,heading,braked,hit=false){
    if(phase<1||phase>2)return;
    contact ||= hit;
    const goal=phase===1?.35:0;
    const error=Math.hypot(x,z-goal);
    const degrees=Math.atan2(Math.sin(heading),Math.cos(heading))*180/Math.PI;
    const aligned=Math.abs(degrees)<=5;
    if(braked&&aligned&&error<=.03+1e-8){
      stops.push(Math.round(error*1000));phase++;
    }
  }
  function message(x,z,heading,moving){
    if(!phase)return '';
    if(phase===3)return 'Финиш · промах '+stops.join(' и ')+' мм'+(contact?' · Был контакт':' · Без контактов');
    const delta=(phase===1?.35:0)-z;
    const prefix=phase===1?'1/2 · ':'2/2 · ';
    if(Math.abs(Math.atan2(Math.sin(heading),Math.cos(heading)))>Math.PI/36)return prefix+'Выровняйте курс до ±5°';
    if(Math.abs(x)>.03)return prefix+'Поперечное отклонение '+Math.round(x*100)+' см';
    if(Math.hypot(delta,x)<=.03000001)return prefix+(moving?'Остановитесь':'Отпустите ход');
    return prefix+(delta>0?'Вперёд ':'Назад ')+Math.round(Math.abs(delta)*1000)+' мм';
  }
  return {start,reset,check,message,get phase(){return phase}}
}
