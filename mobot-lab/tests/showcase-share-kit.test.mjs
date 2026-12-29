import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../showcase.html',import.meta.url),'utf8');
const main=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const text=html.match(/<textarea id="share-text" rows="5" readonly>([\s\S]*?)<\/textarea>/)[1];
const script=html.match(/<script id="share-kit-script">([\s\S]*?)<\/script>/)[1];
function init(clipboard) {
  let click;
  const button={hidden:true,addEventListener(name,handler){assert.equal(name,'click');click=handler}};
  const field={value:text,focus(){this.focused=true},select(){this.selected=true}};
  const status={textContent:''};
  const document={getElementById:id=>({'copy-share':button,'share-text':field,'share-status':status})[id]};
  vm.runInNewContext(script,{document,navigator:{clipboard}});
  assert.equal(button.hidden,false);
  return {click,field,status};
}
test('Exhibit share text is readable without JS, has canonical link and downloadable image',()=>{
  assert.match(text,/Ч-ХВ \(1986\).*Ч-ХВ-2 \(1987\)/);
  assert.ok(text.endsWith('https://step3dlab.github.io/vr_anapa/mobot-lab/'));
  assert.match(main,/href="\.\/showcase\.html#share-kit">Поделиться проектом<\/a>/);
  assert.match(html,/<label for="share-text">/);
  assert.match(html,/id="copy-share" hidden/);
  assert.match(html,/href="\.\/media\/share\/mobot-1986-1987-v31-v44\.jpg" download/);
  assert.match(html,/id="share-status" role="status" aria-live="polite"/);
  assert.match(html,/@media print\{\.share-kit\{display:none\}\}/);
  assert.match(html,/\.sheet:target \.share-kit\{display:none\}/);
});
test('Copy action writes only the visible message and reports success',async()=>{
  let copied;
  const {click,field,status}=init({writeText:async value=>{copied=value}});
  await click();
  assert.equal(copied,field.value);
  assert.equal(status.textContent,'Сообщение скопировано.');
  assert.equal(field.selected,undefined);
});
test('No clipboard or rejected clipboard selects the text for manual copying',async()=>{
  for(const clipboard of [undefined,{writeText:async()=>{throw new Error('denied')}}]){
    const {click,field,status}=init(clipboard);
    await click();
    assert.equal(field.focused,true);
    assert.equal(field.selected,true);
    assert.equal(status.textContent,'Текст выделен. Скопируйте его вручную.');
  }
});
