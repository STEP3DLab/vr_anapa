const assert=require('node:assert/strict');
const {chromium}=require('playwright');

async function checkProfilePair(browser,base) {
  for(const [width,height] of [[1440,900],[390,844]]){
    const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const open=path=>page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
    const pair=async(id='contour')=>{
      const [leftCode,revision,code]={contour:['v18-lab','cheek-profile','v31-lab'],profile:['v18-lab','profile','v30-lab'],exterior:['v19-lab','exterior','v32-lab'],'plate-edges':['v20-lab','plate-edges','v33-lab'],'photo-details':['v22-lab','photo-details','v34-lab']}[id];
      await open('?compare=1&pair='+id);
      await page.locator('#dual-1987 canvas').waitFor();
      assert.equal(await page.locator('.dual-card canvas').count(),2);
      assert.deepEqual(await page.locator('.dual-card .mini').allTextContents(),['1986 · '+leftCode,'1987 · '+code]);
      const left=await page.locator('#dual-1986').boundingBox(),right=await page.locator('#dual-1987').boundingBox();
      assert(right.x>=left.x+left.width-1 && Math.abs(left.y-right.y)<25,'two adjacent live surfaces');
      await page.locator('[data-dual-view="side"]').click();
      await page.locator('#dualMotion').click();
      assert.equal(await page.locator('#dualMotion').getAttribute('aria-pressed'),'true');
      await page.locator('#dualMotion').click();
      assert(new URL(await page.locator('#dualURL').inputValue()).searchParams.get('pair')===id);
      await page.locator('[data-dual-open="1987"]').click();
      assert.equal(await page.locator('#versionSelect').inputValue(),revision);
    };
    try{
      await pair('photo-details');
      await pair('plate-edges');
      await pair('exterior');
      await pair();
      await page.locator('#offline').click();
      await page.waitForFunction(()=>document.querySelector('#offlineStatus')?.textContent.includes('сохранены'),{},{timeout:120000});
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await context.setOffline(true);
      await pair('photo-details');
      await pair('plate-edges');
      await pair('exterior');
      await pair();
      await pair('profile');
      for(const [year,code] of [[1986,'v18'],[1987,'v30'],[1987,'v31'],[1986,'v19'],[1987,'v32'],[1986,'v20'],[1987,'v33']]){
        const revision=['v20','v33'].includes(code)?'plate-edges':['v19','v32'].includes(code)?'exterior':code==='v31'?'cheek-profile':'profile';
        await open('?model='+year+'&version='+revision);
        await page.locator('#surface canvas').waitFor();
        assert.equal(await page.locator('#versionSelect').inputValue(),revision);
        if(['v31','v32','v33'].includes(code)){
          for(const tool of ['breaker-arm','breaker-loader','gripper']){
            await page.locator('#tool').selectOption(tool);
            await page.waitForURL(url=>(url.searchParams.get('tool')||'gripper')===tool);
            assert.equal(await page.locator('#versionSelect').inputValue(),revision);
          }
        }
        const loaded=await page.evaluate(async path=>{
          const response=await fetch(path);
          const b=await response.arrayBuffer(),data=new DataView(b),text=new TextDecoder();
          const json=JSON.parse(text.decode(b.slice(20,20+data.getUint32(12,true))));
          return [response.status,data.getUint32(0,true),json.scenes[0].extras.reconstruction.code];
        },'./downloads/mobot-'+year+'-'+code+'.glb');
        assert.deepEqual(loaded,[200,0x46546c67,code+'-lab']);
      }
      await open('prototypes.html?model=1987&version=cheek-profile&focus=bucket');
      await page.locator('#prototypeScene[data-variant="v31-lab"] canvas').waitFor();
      await page.locator('#profileDocking').click();
      assert.equal(await page.locator('#prototypeScene').getAttribute('data-variant'),'v30-docking-lab');
      await page.locator('#cheekVersion').click();
      assert.equal(await page.locator('#prototypeScene').getAttribute('data-variant'),'v31-lab');
      await page.locator('#exteriorVersion').click();
      assert.equal(await page.locator('#prototypeScene').getAttribute('data-variant'),'v32-lab');
      await open('prototypes.html?model=1986&version=exterior&focus=mast');
      await page.locator('#prototypeScene[data-variant="v19-lab"] canvas').waitFor();
      await page.locator('#edgesVersion').click();
      assert.equal(await page.locator('#prototypeScene').getAttribute('data-variant'),'v20-lab');
      await open('prototypes.html?model=1987&version=plate-edges&focus=jaw');
      await page.locator('#prototypeScene[data-variant="v33-lab"] canvas').waitFor();
      await open('variants-audit.html#plate-edges');
      assert.equal(await page.locator('#plate-edges img').count(),5);
      for(const img of await page.locator('#plate-edges img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());}
      await open('variants-audit.html#exterior');
      assert.equal(await page.locator('#exterior img').count(),6);
      for(const img of await page.locator('#exterior img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());}
      await open('variants-audit.html#contour');
      assert.equal(await page.locator('#contour img').count(),2);
      for(const img of await page.locator('#contour img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());}
      assert.equal(await page.locator('#profile img').count(),7);
      for(const figure of await page.locator('#profile figure').all())await figure.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>[...document.querySelectorAll('#profile img')].every(i=>i.complete&&i.naturalWidth>0));
      for(const [suffix,expected] of [['&pair=study',['1986 · v17-lab','1987 · v29-lab']],['&pair=baseline',['1986 · v7','1987 · v23']],['&pair=archive-audit',['1986 · v29a-lab','1987 · v41-lab']],['&pair=v30-v43',['1986 · v30','1987 · v43']],['',['1986 · v31','1987 · v44']]]){
        await open('?compare=1'+suffix);await page.locator('#dual-1987 canvas').waitFor();
        assert.deepEqual(await page.locator('.dual-card .mini').allTextContents(),expected);
      }
      assert.deepEqual(errors,[]);
      console.log(width+'px, online and offline: adjacent v22/v34, v20/v33, v19/v32, v18/v31 and v18/v30, camera, motion, seven GLBs, audit plates, v17/v29 and v7/v23.');
    }finally{await context.close()}
  }
}
module.exports=checkProfilePair;
if(require.main===module)(async()=>{
  const browser=await chromium.launch({channel:process.env.MOBOT_CHROME_CHANNEL||undefined,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{await checkProfilePair(browser,process.env.MOBOT_LAB_URL||'http://127.0.0.1:4200/mobot-lab/')}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
