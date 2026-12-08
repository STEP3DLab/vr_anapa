// Run against a served laboratory. MOBOT_LAB_URL ends at mobot-lab/.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.MOBOT_LAB_URL||'http://127.0.0.1:4200/mobot-lab/';
const options={serviceWorkers:'block',acceptDownloads:true};
(async()=>{
  const proxy=process.env.MOBOT_TEST_PROXY;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],
    ...(proxy?{proxy:{server:proxy}}:{})});
  try{
    for(const width of [390,1280]){
      const viewport={width,height:850};
      const live=await browser.newContext({...options,viewport});
      const page=await live.newPage();
      for(const model of [1986,1987]){
        await page.goto(base+'operator.html?model='+model+'&feed=overview&light=dusk&lamps=on');
        await page.locator('#operatorPanel').waitFor();
        await page.waitForFunction(()=>document.querySelector('#stage canvas')?.width>0);
        assert(await page.locator('#startupFallback').isHidden());
        assert.equal(await page.locator('#year').inputValue(),String(model));
        assert.equal(await page.locator('#operatorHeadlights').getAttribute('aria-pressed'),'true');
        await page.locator('#operatorHeadlights').click();
        assert.equal(await page.locator('#operatorHeadlights').getAttribute('aria-pressed'),'false');
      }
      await live.close();
      for(const broken of ['operator.js','operator-yard.js','no-js','no-webgl']){
        const context=await browser.newContext({...options,viewport,javaScriptEnabled:broken!=='no-js'});
        const fallback=await context.newPage();
        if(broken.endsWith('.js'))await fallback.route('**/'+broken,route=>route.abort());
        if(broken==='no-webgl')await fallback.addInitScript(()=>{
          const original=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            return type.startsWith('webgl')?null:original.call(this,type,...args);
          };
        });
        await fallback.goto(base+'operator.html?model=1987&feed=overview');
        if(broken.endsWith('.js')){
          await fallback.locator('#notice').waitFor();
          assert.match(await fallback.locator('#notice').innerText(),/Не удалось загрузить/);
        }
        else if(broken==='no-js')assert.match(await fallback.locator('#startupFallback').innerText(),/JavaScript/);
        else {
          await fallback.locator('#operatorFallback').waitFor();
          assert.match(await fallback.locator('#stillHeading').innerText(),/1987/);
        }
        assert(await fallback.locator('#operatorPanel').isHidden());
        assert(await fallback.locator('#operatorVisual').isHidden());
        if(broken!=='no-webgl'){
          const link=fallback.locator('#startupFallback a[download]');
          assert(await link.isVisible());
          const download=fallback.waitForEvent('download');await link.click();
          assert.equal((await download).suggestedFilename(),'mobot-headlights-offline.html');
        }
        const panel=broken==='no-webgl'?'#operatorFallback':'#startupFallback';
        await fallback.locator(panel+' a[href="./operator-stills.html"]').click();
        assert.match(fallback.url(),/operator-stills\.html$/);
        await fallback.locator('.still-pair img').first().waitFor();
        await context.close();
      }
      console.log(width,'both live presets, failed entry/dependency, no WebGL, no JS, stills and download');
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
