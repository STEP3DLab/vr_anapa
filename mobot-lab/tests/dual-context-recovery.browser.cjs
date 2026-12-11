const assert=require('node:assert/strict');
const fs=require('node:fs/promises');

async function savedPNG(page,notes) {
  await page.locator('#dualPNG:enabled').waitFor();
  await page.evaluate(()=>{
    window.pngLabels=[];
    if(window.observePngLabels)return;
    window.observePngLabels=true;
    const native=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(value,...args){
      if(this.canvas.width===1640)window.pngLabels.push(String(value));
      return native.call(this,value,...args);
    };
  });
  const download=page.waitForEvent('download');
  await page.locator('#dualPNG').click();
  const image=await download;
  assert.equal(image.suggestedFilename(),'mobot-1986-1987.png');
  const bytes=await fs.readFile(await image.path());
  assert.equal(bytes.readUInt32BE(16),1640);
  assert(bytes.length>50000);
  const labels=await page.evaluate(()=>window.pngLabels);
  for(const n of notes)assert(labels.some(s=>s.includes(n)),'missing PNG label: '+n);
}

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
    assert(await motion.isDisabled());
    await savedPNG(page,['Стоп-кадр','Интерактивная 3D-модель','общий масштаб не применяется']);
    assert.equal(await motion.getAttribute('aria-pressed'),'false');
    assert(await page.locator('#dualScale').isChecked());
    await context(1987,'loseContext');
    await readablePoster(1987,'v41');
    await page.locator('[data-dual-view="opposite"]').click();
    assert.match(await page.locator('#dualGuide').textContent(),/Стоп-кадры не в одном масштабе/);
    assert.match(await page.locator('#dualScaleNote').textContent(),/только к 3D/);
    for(const year of [1986,1987]){
      assert.match(await poster(year).getAttribute('src'),/-opposite[.]webp$/);
      await poster(year).evaluate(img=>img.decode());
    }
    await savedPNG(page,['Стоп-кадр · Другой борт','общий масштаб не применяется']);
    assert.equal((await page.evaluate(()=>window.pngLabels)).filter(s=>s.includes('Стоп-кадр · Другой борт')).length,2);
    await context(1986,'restoreContext');
    await poster(1986).waitFor({state:'detached'});
    assert(await png.isEnabled());assert.equal(await poster(1987).count(),1);
    await context(1987,'restoreContext');
    await poster(1987).waitFor({state:'detached'});
    assert.match(await status.innerText(),/3D снова доступно/);
    assert.equal(await canvas(1986).getAttribute('tabindex'),'0');
    assert.equal(await canvas(1987).getAttribute('aria-hidden'),null);
    assert.equal(await page.locator('[data-dual-view="opposite"]').getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('#dualGuide').textContent(),/Обратный борт/);
    assert(!await motion.isDisabled());assert(!await png.isDisabled());
    await savedPNG(page,['Один масштаб цифровых моделей']);
    assert.deepEqual(errors,[]);
  }finally{await page.close();}
  console.log('Dual models remain visible with versioned posters during context loss; both recover with preset and PNG intact');
  for(const width of [390,1366]){
    const flat=await browser.newPage({viewport:{width,height:850},hasTouch:width===390,acceptDownloads:true});
    try{
      await flat.addInitScript(()=>{
        const normal=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(k,...args){
          return /^webgl/.test(k)||(k==='2d'&&this.width!==1640)?null:normal.call(this,k,...args);
        };
      });
      await flat.goto(base+'?compare=1&pair=archive-audit');
      await flat.locator('[data-dual-view="top"]').click();
      await savedPNG(flat,['Стоп-кадр · Камеры · сверху','общий масштаб не применяется']);
      assert.equal((await flat.evaluate(()=>window.pngLabels)).filter(s=>s.includes('Стоп-кадр · Камеры · сверху')).length,2);
      assert(await flat.locator('#dualMotion').isDisabled());
    }finally{await flat.close();}
  }
  for(const width of [390,1366]){
    const next=await browser.newPage({viewport:{width,height:900},hasTouch:width===390});
    try{
      await next.goto(base);
      const compare=next.locator('#compareModels');
      await compare.waitFor();await compare.focus();await next.keyboard.press('Enter');
      await next.locator('#dualPNG').waitFor();
      const result=await next.evaluate(()=>{
        const dialog=document.querySelector('#dialog'),previous=document.querySelector('#dualPNG');
        const afterClose=new Promise(resolve=>dialog.addEventListener('close',()=>requestAnimationFrame(()=>{
          resolve({released:!previous.isConnected,open:dialog.open,view:dialog.classList.contains('dual-exhibit'),
            canvases:dialog.querySelectorAll('.dual-surface canvas').length,focused:document.activeElement.id});
        }),{once:true}));
        document.querySelector('#closeDialog').click();document.querySelector('#compareModels').click();
        return afterClose;
      });
      assert.deepEqual(result,{released:true,open:true,view:true,canvases:2,focused:'closeDialog'});
      await next.locator('[data-dual-view="side"]').focus();await next.keyboard.press('Enter');
      assert.equal(await next.locator('[data-dual-view="side"]').getAttribute('aria-pressed'),'true');
      assert(await next.locator('#dualPNG').isEnabled());
      await next.keyboard.press('Escape');
      assert.equal(await next.evaluate(()=>document.activeElement.id),'compareModels');

      const card=next.locator('.photo-card[data-gallery="1986"][data-index="1"]');
      await card.waitFor();await card.focus();await next.keyboard.press('Enter');
      await next.evaluate(()=>{
        const dialog=document.querySelector('#dialog');
        const done=new Promise(resolve=>dialog.addEventListener('close',()=>resolve(true),{once:true}));
        document.querySelector('#closeDialog').click();
        document.querySelector('.photo-card[data-gallery="1986"][data-index="1"]').click();
        return done;
      });
      await next.locator('#galleryMarks').focus();await next.keyboard.press('Enter');
      await next.keyboard.press('ArrowRight');
      assert.equal(await next.evaluate(()=>document.activeElement.id),'nextPhoto');
      await next.keyboard.press('ArrowLeft');
      assert.equal(await next.evaluate(()=>document.activeElement.id),'prevPhoto');
      assert.equal(await next.locator('#galleryMarks').getAttribute('aria-pressed'),'true');
      await next.locator('#galleryCompare').focus();await next.keyboard.press('Enter');
      assert.equal(await next.evaluate(()=>document.activeElement.id),'tab-photo');
    }finally{await next.close();}
  }
  console.log('Rapidly reopened comparison and archive stay active; keyboard focus returns to the right control');
  const stillContext=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
  try{
    await stillContext.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return ['webgl2','2d'].includes(type)?null:get.call(this,type,...args);
      };
    });
    const page=await stillContext.newPage();
    const vectors='&d1986=1,0,0&u1986=0,1,0&z1986=1&d1987=-1,0,0&u1987=0,1,0&z1987=1&scale=shared';
    for(const [param,view] of [['&preset=front','front'],['','iso'],['&preset=bogus','iso']]){
      const response=await page.goto(base+'?compare=1&pair=archive-audit'+vectors+param);
      assert.equal(response.status(),200);
      const dialog=page.locator('#dialog');
      await dialog.waitFor({state:'visible'});
      for(const [year,code] of [[1986,'v29a'],[1987,'v41']]){
        const still=dialog.locator('#dual-'+year+' img');
        assert.equal(await still.getAttribute('src'),'./media/five-views/'+year+'-'+code+'-'+view+'.webp');
        await still.evaluate(el=>el.decode());
      }
      assert(await dialog.locator('#dualScale').isDisabled());
      if(view==='front'){
        assert.equal(await dialog.locator('[data-dual-view="front"]').getAttribute('aria-pressed'),'true');
        assert.doesNotMatch(await dialog.locator('#dualGuide').innerText(),/включите один масштаб/);
      }else assert.match(await dialog.locator('#dualGuide').innerText(),/Показан общий вид/);
    }
  }finally{await stillContext.close();}
  console.log('Named preset restores both stills; old and invalid presets show a labelled overview');

};
