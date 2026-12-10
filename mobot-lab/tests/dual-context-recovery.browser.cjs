const assert=require('node:assert/strict');
const fs=require('node:fs/promises');

module.exports=async function dualContextRecovery(browser,base) {
  const page=await browser.newPage({viewport:{width:390,height:850},hasTouch:true,acceptDownloads:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto(base+'?compare=1&pair=archive-audit');
    const pane=year=>page.locator('#dual-'+year), canvas=year=>pane(year).locator('canvas'), poster=year=>pane(year).locator('img');
    const motion=page.locator('#dualMotion'), png=page.locator('#dualPNG'), status=page.locator('#dualStatus');
    const context=async(year,method)=>canvas(year).evaluate((el,op)=>{
      el.testContextLoss ||= el.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if(!el.testContextLoss)throw new Error('This check requires a real WebGL context and WEBGL_lose_context');
      el.testContextLoss[op]();
    },method);
    const readablePoster=async(year,code)=>{
      await poster(year).waitFor();
      assert.match(await poster(year).getAttribute('alt'),new RegExp(code));
      await poster(year).evaluate(image=>image.decode());
      assert.equal(await canvas(year).getAttribute('aria-hidden'),'true');
      assert.equal(await canvas(year).getAttribute('tabindex'),'-1');
    };
    await page.locator('[data-dual-view="side"]').click();
    await page.locator('#dualScale').check();
    await motion.click();
    await canvas(1986).focus();
    await context(1986,'loseContext');
    await readablePoster(1986,'v29a');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'dualSync');
    assert.equal(await poster(1987).count(),0);
    assert(await motion.isDisabled());assert(await png.isDisabled());
    assert.equal(await motion.getAttribute('aria-pressed'),'false');
    assert(await page.locator('#dualScale').isChecked());
    await context(1987,'loseContext');
    await readablePoster(1987,'v41');
    await page.locator('[data-dual-view="opposite"]').click();
    assert.match(await page.locator('#dualGuide').textContent(),/свой ракурс и масштаб/);
    assert.match(await page.locator('#dualScaleNote').textContent(),/только к 3D/);
    await context(1986,'restoreContext');
    await poster(1986).waitFor({state:'detached'});
    assert(await png.isDisabled());assert.equal(await poster(1987).count(),1);
    await context(1987,'restoreContext');
    await poster(1987).waitFor({state:'detached'});
    assert.match(await status.innerText(),/3D снова доступно/);
    assert.equal(await canvas(1986).getAttribute('tabindex'),'0');
    assert.equal(await canvas(1987).getAttribute('aria-hidden'),null);
    assert.equal(await page.locator('[data-dual-view="opposite"]').getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('#dualGuide').textContent(),/Обратный борт/);
    assert(!await motion.isDisabled());assert(!await png.isDisabled());
    const download=page.waitForEvent('download');
    await png.click();
    const image=await download;
    assert.equal(image.suggestedFilename(),'mobot-1986-1987.png');
    const bytes=await fs.readFile(await image.path());
    assert.equal(bytes.readUInt32BE(16),1640);
    assert(bytes.length>50000);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
  console.log('Dual models remain visible with versioned posters during context loss; both recover with preset and PNG intact');
};
