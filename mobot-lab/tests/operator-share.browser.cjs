// Checks share links at desktop and touch widths; requires a served Mobot Lab.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.MOBOT_LAB_URL||'http://127.0.0.1:4219/mobot-lab/';
(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
      ...(process.env.WEB_PROXY?['--proxy-server='+process.env.WEB_PROXY]:[])],
  });
  try{
    for(const width of [390,1280]){
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:width===390,ignoreHTTPSErrors:!!process.env.WEB_PROXY});
      await context.addInitScript(({width})=>{
        Object.defineProperty(navigator,'clipboard',{value:{async writeText(value){
          if(width===390)throw new DOMException('clipboard permission','NotAllowedError');
          window.testClipboardText=value;
        }}});
      },{width});
      const page=await context.newPage();
      const ready=async()=>{
        await page.locator('#stage canvas').waitFor();
        await page.locator('#loading').waitFor({state:'hidden'});
        assert(!(await page.locator('#operatorFallback').isVisible()));
      };
      await page.goto(base+'operator.html?model=1987&light=dusk&feed=overview');
      await ready();
      const pressed=async id=>await page.locator(id).getAttribute('aria-pressed')==='true';
      assert(!await pressed('#operatorHeadlights'), 'Old links do not silently switch headlights on');
      assert(await pressed('#operatorDusk'));
      await page.locator('#operatorHeadlights').click();
      await page.locator('#shareOperator').click();
      const field=page.locator('#operatorShareUrl');
      const link=await field.inputValue();
      assert.deepEqual(Object.fromEntries(new URL(link).searchParams),{model:'1987',feed:'overview',light:'dusk',lamps:'on'});
      const status=page.locator('#operatorShareStatus');
      await status.getByText(width===390?'Не удалось скопировать автоматически.':'Ссылка скопирована.',{exact:width!==390}).waitFor();
      if(width===390)assert(await field.evaluate(input=>input.selectionStart===0&&input.selectionEnd===input.value.length));
      else assert.equal(await page.evaluate(()=>window.testClipboardText),link);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const restored=await context.newPage();
      await restored.goto(link);
      await restored.locator('#loading').waitFor({state:'hidden'});
      for(const id of ['#operatorDusk','#operatorHeadlights','#directFeed','[data-view="2"]']){
        assert.equal(await restored.locator(id).getAttribute('aria-pressed'),'true');
      }
      await page.locator('#directFeed').click();
      await page.locator('[data-view="1"]').click();
      await page.locator('#shareOperator').click();
      const framed=await field.inputValue();
      assert.equal(new URL(framed).searchParams.get('view'),'tool');
      assert.equal(new URL(framed).searchParams.get('feed'),null);
      await restored.goto(framed);
      await restored.locator('#loading').waitFor({state:'hidden'});
      assert.equal(await restored.locator('[data-view="1"]').getAttribute('aria-pressed'),'true');
      assert.equal(await restored.locator('#directFeed').getAttribute('aria-pressed'),'false');
      await page.locator('#year').selectOption('1986');
      assert.equal(new URL(await field.inputValue()).searchParams.get('model'),'1986');
      assert.equal(new URL(await field.inputValue()).searchParams.get('lamps'),null);
      console.log(width+'px: copy or manual selection, new-tab replay, legacy and state changes passed');
      await context.close();
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
