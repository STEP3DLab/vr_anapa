const assert = require('node:assert/strict');
const {chromium} = require('playwright');

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH,
    args:['--enable-unsafe-swiftshader','--no-sandbox']
  });
  const base=process.env.MOBOT_URL || 'http://localhost:8768/mobot-lab/';
  try {
    for(const [width,height] of [[390,844],[1280,900]]) {
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<600});
      try{
        await page.addInitScript(()=>{
          window.copied='';
          Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){window.copied=text;}}});
        });
        await page.goto(base+'?compare=1&pair=archive-audit');
        const a=page.locator('#dual-1986 canvas'), b=page.locator('#dual-1987 canvas');
        await b.waitFor();
        await page.locator('[data-dual-view="top"]').click();
        await page.locator('#dualSync').uncheck();
        await a.press('+');
        await b.press('ArrowLeft');
        await page.locator('#dualShare summary').click();
        const snap=page.locator('#dualSnapshot');
        await page.waitForFunction(()=>document.querySelector('#dualQR').width>100);
        const defaultQR=await page.locator('#dualQR').evaluate(el=>el.toDataURL());
        await snap.click();
        await page.waitForFunction(prior=>document.querySelector('#dualQR').toDataURL()!==prior,defaultQR);
        const field=page.locator('#dualURL'), saved=new URL(await field.inputValue());
        assert.equal(saved.searchParams.get('pair'),'archive-audit');
        assert.equal(saved.searchParams.get('sync'),'0');
        assert(Number(saved.searchParams.get('z1986'))>1);
        assert.notEqual(saved.searchParams.get('d1986'),saved.searchParams.get('d1987'));
        assert.match(await page.locator('#dualSnapshotStatus').innerText(),/Ракурсы сохранены/);
        await page.locator('#dualCopy').click();
        assert.equal(await page.evaluate(()=>window.copied),saved.href);
        const onlyCameras=['d1986','u1986','z1986','d1987','u1987','z1987','sync'];
        const compareRestored=async()=>{
          assert(!(await page.locator('#dualSync').isChecked()));
          await page.locator('#dualShare summary').click();
          await snap.click();
          const again=new URL(await field.inputValue());
          for(const key of onlyCameras){
            if(key==='sync')assert.equal(again.searchParams.get(key),'0');
            else {
              const original=saved.searchParams.get(key).split(',').map(Number);
              const actual=again.searchParams.get(key).split(',').map(Number);
              assert.equal(actual.length,original.length);
              for(const [i,n] of actual.entries())assert(Math.abs(n-original[i])<1e-4,key);
            }
          }
        };
        await page.goto(base+saved.search);
        await b.waitFor();
        await compareRestored();
        await page.waitForURL(url=>url.searchParams.has('d1986'));
        await page.reload();await b.waitFor();
        await compareRestored();
        assert(await field.evaluate(el=>el.scrollWidth>=el.clientWidth && el.getBoundingClientRect().right<=innerWidth));
        console.log('Captured, copied, reopened and reloaded independent views at '+width+'px; QR changed');
      } finally {await page.close();}
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
