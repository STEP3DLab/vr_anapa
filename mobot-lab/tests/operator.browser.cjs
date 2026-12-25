// Run against a served laboratory. MOBOT_LAB_URL ends at mobot-lab/.
// IWER_PATH may point to the IWER UMD build to exercise virtual Quest controllers.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.MOBOT_LAB_URL||'http://127.0.0.1:4200/mobot-lab/';
const xrBuild=process.env.IWER_PATH;
async function observe(page){
  await page.evaluate(async()=>{
    const T=await import('./engine/three.module.min.js');
    const test=window.stationTest={T,feeds:new Map(),frames:0};
    const previous=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera,...rest){
      previous.call(this,renderer,scene,camera,...rest);
      if(this.name==='Рабочая площадка'){
        test.feeds.set(camera.name,renderer.getRenderTarget());
        test.yardLight=this.children.find(child=>child.isHemisphereLight).intensity;
        test.yardSky=this.background.getHex();
      }
      if(this.name==='Пост оператора'){test.room=this;test.camera=camera;test.renderer=renderer;test.frames++}
    };
  });
  await page.locator('[data-view=desk]').click();
  await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>window.stationTest?.feeds.size===3&&window.stationTest.room);
}
async function pixels(page){
  return page.evaluate(()=>{
    const t=window.stationTest;
    return ['Ходовая камера','Камера захвата','Камера общего вида'].map((name,i)=>{
      const target=t.feeds.get(name),screen=t.room.getObjectByName(['Ходовой телевизор','Телевизор захвата','Обзорный телевизор'][i]);
      if(screen.material.uniforms.feed.value!==target.texture)throw Error('TV is disconnected from its camera');
      const buffer=new Uint8Array(target.width*target.height*4);
      t.renderer.readRenderTargetPixels(target,0,0,target.width,target.height,buffer);
      let hash=2166136261;const values=new Set();
      for(let n=0;n<buffer.length;n+=28){values.add(buffer[n]);hash=Math.imul(hash^buffer[n],16777619)}
      if(values.size<12)throw Error('Blank or flat camera feed: '+name);
      return hash;
    });
  });
}
async function position(page,id){
  return page.evaluate(id=>{
    const t=window.stationTest;let mesh;t.room.traverse(o=>{if(o.userData.action===id)mesh=o});
    const p=mesh.localToWorld(new t.T.Vector3(0,0,.022)).project(t.camera),box=t.renderer.domElement.getBoundingClientRect();
    return {x:box.left+(p.x+1)*box.width/2,y:box.top+(1-p.y)*box.height/2};
  },id);
}
async function headset(page){
  await page.locator('#enterVR[data-supported=true]').click();
  await page.waitForFunction(()=>window.stationTest.renderer.xr.isPresenting&&window.stationTest.room.children[0].children.some(o=>o.visible&&o.position.y===1.744));
  // Allow the first headset pose to locate the actual table before pointing.
  await page.waitForFunction(()=>Math.abs(window.stationTest.room.children[0].position.z)>.25);
  async function aim(id,hand='right'){
    await page.evaluate(({id,hand})=>{
      const t=window.stationTest;let m;t.room.traverse(o=>{if(o.userData.action===id)m=o});
      const to=m.localToWorld(new t.T.Vector3(0,0,.02)),from=to.clone().add(new t.T.Vector3(.018,.14,.36));
      const q=new t.T.Quaternion().setFromRotationMatrix(new t.T.Matrix4().lookAt(from,to,new t.T.Vector3(0,1,0)));
      const ctrl=window.emulatedDevice.controllers[hand];ctrl.position.set(...from.toArray());ctrl.quaternion.set(...q.toArray());
    },{id,hand});
    await page.waitForTimeout(170);
  }
  const trigger=(value,hand='right')=>page.evaluate(({value,hand})=>window.emulatedDevice.controllers[hand].updateButtonValue('trigger',value),{value,hand});
  await aim('more');const a=await page.locator('#angle').textContent();await trigger(1);
  await page.waitForFunction(old=>document.querySelector('#angle').textContent!==old,a);await trigger(0);
  await aim('next','left');await trigger(1,'left');await page.waitForFunction(()=>document.querySelector('#joint').selectedIndex===1);await trigger(0,'left');
  await aim('screen2');await trigger(1);await page.waitForFunction(()=>document.querySelector('[data-view="2"]').getAttribute('aria-pressed')==='true');await trigger(0);
  await aim('desk','left');await trigger(1,'left');await page.waitForFunction(()=>document.querySelector('[data-view=desk]').getAttribute('aria-pressed')==='true');await trigger(0,'left');
  await aim('year');await trigger(1);await page.waitForFunction(()=>document.querySelector('#year').value==='1987');await trigger(0);
  await page.waitForTimeout(160);const before=await pixels(page);
  await page.evaluate(()=>window.emulatedDevice.controllers.left.updateAxes('thumbstick',0,-.90));
  await page.waitForFunction(()=>document.querySelector('[data-command=forward]').dataset.held==='true');
  await page.waitForTimeout(260);await page.evaluate(()=>window.emulatedDevice.controllers.left.updateAxes('thumbstick',0,0));
  const after=await pixels(page);assert.notDeepEqual(before,after);
  await aim('rate');await trigger(1);await page.waitForFunction(()=>document.querySelector('#rate').getAttribute('aria-pressed')==='true');await trigger(0);
  await aim('exit');await trigger(1);await page.waitForFunction(()=>!window.stationTest.renderer.xr.isPresenting);
  assert.equal(await page.locator('#enterVR').isEnabled(),true);
}
(async()=>{
  const args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'];
  if(process.env.PAGES_SPKI)args.push('--ignore-certificate-errors-spki-list='+process.env.PAGES_SPKI);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,channel:process.env.MOBOT_CHROME_CHANNEL||undefined,args});
  try{
    for(const width of [1280,390]){
      const mobile=width===390,ctx=await browser.newContext({viewport:{width,height:mobile?844:850},isMobile:mobile,hasTouch:mobile});
      if(xrBuild&&!mobile)await ctx.addInitScript({content:fs.readFileSync(xrBuild,'utf8')+'\nwindow.emulatedDevice=new IWER.XRDevice(IWER.metaQuest3);window.emulatedDevice.installRuntime({forceInstall:true,polyfillLayers:false});'});
      const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
      page.on('console',e=>{if(e.type()==='error'&&/shader|GL_INVALID|WebGLProgram/.test(e.text()))errors.push(e.text())});
      await page.goto(base+'operator.html?model=1986');await page.waitForSelector('#stage canvas');await observe(page);
      assert.match(await page.locator('#stationTitle').textContent(),/1986 · v30$/);
      assert.equal(await page.locator('.labLinks .back').last().getAttribute('href'),'./1987.html?model=1986');
      const initial=await pixels(page);assert.equal(new Set(initial).size,3);const [course,grip]=initial;
      await page.keyboard.down('KeyE');await page.waitForTimeout(420);await page.keyboard.up('KeyE');await page.waitForTimeout(150);
      const changed=await pixels(page);assert.equal(course,changed[0]);assert.notEqual(grip,changed[1]);
      const angle=await page.locator('#angle').textContent();await page.waitForTimeout(180);assert.equal(await page.locator('#angle').textContent(),angle);
      await page.keyboard.down('KeyW');await page.waitForTimeout(500);await page.keyboard.press('Space');await page.keyboard.up('KeyW');await page.waitForTimeout(160);
      const driven=await pixels(page);assert.notEqual(driven[0],changed[0]);assert.notEqual(driven[1],changed[1]);
      const plus=await position(page,'more');
      for(let tap=0;tap<4;tap++){
        const previous=await page.locator('#angle').textContent();
        if(mobile)await page.touchscreen.tap(plus.x,plus.y);else await page.mouse.click(plus.x,plus.y);
        await page.waitForFunction(old=>document.querySelector('#angle').textContent!==old,previous);
      }
      for(const channel of [0,1,2]){
        const tv=await position(page,'screen'+channel);
        if(mobile)await page.touchscreen.tap(tv.x,tv.y);else await page.mouse.click(tv.x,tv.y);
        assert.equal(await page.locator(`[data-view="${channel}"]`).getAttribute('aria-pressed'),'true');
        await page.locator('[data-view=desk]').click();
      }
      await page.locator('[data-view=desk]').click();await page.selectOption('#year','1987');assert.match(await page.locator('#stationTitle').textContent(),/1987 · v43$/);
      assert.equal(await page.locator('.labLinks .back').last().getAttribute('href'),'./1987.html?model=1987');
      await page.locator('#consoleClose').click();
      await page.waitForFunction(()=>new URL(location.href).searchParams.get('view')==='panel');
      const lever=await position(page,'joint/arm/more');
      if(mobile)await page.touchscreen.tap(lever.x,lever.y);else await page.mouse.click(lever.x,lever.y);
      await page.waitForFunction(()=>document.querySelector('#joint').selectedOptions[0].textContent==='Подъём стрелы');
      await page.locator('[data-view=desk]').click();
      await page.selectOption('#joint',{label:'Подъём ковша'});const at=await page.locator('#angle').textContent();
      const priorLift=await pixels(page);const button=page.locator('[data-command=more]');if(mobile)await button.tap();else await button.click();
      await page.waitForFunction(old=>document.querySelector('#angle').textContent!==old,at);
      await page.waitForTimeout(200);const raised=await pixels(page);assert.notEqual(raised[2],priorLift[2]);
      await page.locator('[data-command=reset]').click();await page.selectOption('#year','1986');
      assert.match(await page.locator('#specsBody').textContent(),/450 кг/);
      await page.locator('#rate').click();assert.equal(await page.locator('#rate').getAttribute('aria-pressed'),'true');
      await page.keyboard.down('KeyW');await page.waitForFunction(()=>document.querySelector('#stateLine').textContent.includes('камень'));
      assert.match(await page.locator('#speed').textContent(),/^0,0/);await page.keyboard.up('KeyW');
      await page.keyboard.down('KeyS');await page.waitForFunction(()=>!document.querySelector('#speed').textContent.startsWith('0,0'));
      await page.keyboard.press('Space');await page.keyboard.up('KeyS');await page.locator('#rate').click();await page.locator('[data-command=reset]').click();
      const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert(size[0]<=size[1]+1,'horizontal overflow');
      await page.locator('#offline').click();await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('сохранены'),{},{timeout:150000});
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      if(xrBuild&&!mobile){await headset(page);console.log('Quest 3 emulation: stereo session, both rays, articulated tool, left stick, machine switch, exit')}
      await ctx.setOffline(true);await page.goto(base+'operator.html?model=1987#specs');await page.waitForSelector('#stage canvas');
      await page.waitForFunction(()=>document.querySelector('#specs').open);
      await page.reload();await page.waitForSelector('#stage canvas');assert(await page.locator('#specs').evaluate(el=>el.open));assert.match(await page.locator('#specsBody').innerText(),/570 кг/);
      assert(await page.evaluate(async()=>(await (await fetch('./data/technical-specifications.csv')).text()).includes('1200 Н')));
      await observe(page);
      const dusk=page.locator('#operatorDusk');
      const ambient=()=>page.evaluate(()=>[window.stationTest.yardLight,window.stationTest.yardSky]);
      const setDusk=async active=>{
        if((await dusk.getAttribute('aria-pressed')==='true')!==active)await dusk.click();
        await page.waitForFunction(active=>active
          ? window.stationTest.yardLight<1
          : window.stationTest.yardLight>2,active);
      };
      for(const year of ['1987','1986']){
        await page.selectOption('#year',year);
        const lamp=page.locator('#operatorHeadlights');
        const toggle=async on=>{
          if(mobile)await lamp.tap();else await lamp.click();
          assert.equal(await lamp.getAttribute('aria-pressed'),String(on));
          await page.waitForTimeout(350);
        };
        for(const night of [false,true]){
          await setDusk(night);
          if(await lamp.getAttribute('aria-pressed')==='true')await toggle(false);
          const dark=await pixels(page),level=await ambient();
          assert.equal(new Set(dark).size,3);
          await toggle(true);
          assert.deepEqual(await ambient(),level,'Lamp switch must not change daylight or sky');
          assert.notDeepEqual(await pixels(page),dark,'Headlights must change the actual offline monitors: '+year);
          await toggle(false);
          assert.deepEqual(await pixels(page),dark,'Turning off headlights must restore the matching monitor images: '+year);
        }
        assert.match(page.url(),/[?&]light=dusk/);
      }
      await page.reload();await page.waitForSelector('#stage canvas');await observe(page);
      assert.equal(await dusk.getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#operatorHeadlights').getAttribute('aria-pressed'),'false');
      const direct=page.locator('#directFeed');
      if(mobile)await direct.tap();else{await direct.focus();await page.keyboard.press('Enter');}
      assert.equal(await direct.getAttribute('aria-pressed'),'true');
      assert.match(page.url(),/[?&]feed=overview/);
      const stage=page.locator('#stage canvas');
      await page.waitForTimeout(350);
      const dim=await stage.screenshot();
      await page.locator('#operatorHeadlights').click();
      await page.waitForTimeout(350);
      assert.notDeepEqual(await stage.screenshot(),dim,'Large direct-feed pixels react to the headlights');
      await page.locator('[data-view="0"]').click();
      assert.match(page.url(),/[?&]feed=drive/);
      await page.selectOption('#year','1987');
      assert.equal(await direct.getAttribute('aria-pressed'),'true');
      assert.match(await stage.getAttribute('aria-label'),/Ходовая камера/);
      await page.reload();await page.locator('#loading').waitFor({state:'hidden'});
      assert.equal(await direct.getAttribute('aria-pressed'),'true');
      await page.locator('[data-view=desk]').click();
      assert.equal(await direct.getAttribute('aria-pressed'),'false');
      assert.doesNotMatch(page.url(),/[?&]feed=/);
      await page.goto(base+'motion-study.html?model=1987&face=photo');
      const scoop=page.locator('#scoopFace');
      await page.waitForSelector('#scoopFaceControls:not([disabled])');
      assert.equal(await scoop.getAttribute('aria-pressed'),'true');
      await scoop.click();
      assert.equal(await scoop.getAttribute('aria-pressed'),'false');
      await page.goto(base+'motion-study.html?model=1986#suspension-pose');
      assert(await page.locator('#suspension-pose').isVisible());
      await page.locator('#suspensionLimit').waitFor({state:'visible'});
      assert.match(await page.locator('#fitRows').innerText(),/5,44×/);
      await page.locator('#fitWide').click();
      assert.match(await page.locator('#fitRows').innerText(),/4,97×/);
      assert.equal(await page.locator('#fitWide').getAttribute('aria-pressed'),'true');
      const audit=await page.locator('#suspension-pose a[href$=".json"]').getAttribute('href');
      assert((await page.evaluate(async href=>(await fetch(href)).ok,audit)), 'Suspension audit measurements must download offline');
      const fallback=await ctx.newPage();
      await fallback.addInitScript(()=>{
        const native=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          return type.startsWith('webgl')?null:native.call(this,type,...args);
        };
      });
      await fallback.goto(base+'operator.html?model=1987&light=dusk&feed=overview');
      await fallback.locator('#operatorFallback').waitFor();
      assert.match(await fallback.locator('#stillHeading').textContent(),/1987/);
      assert(await fallback.locator('#operatorPanel').isHidden());
      await fallback.waitForFunction(()=>[...document.querySelectorAll('#operatorFallback img')].every(i=>i.complete&&i.naturalWidth>0));
      await fallback.locator('#operatorFallback a').click();
      await fallback.waitForFunction(()=>[...document.querySelectorAll('.still-pair img')].length===4&&
        [...document.querySelectorAll('.still-pair img')].every(i=>i.complete&&i.naturalWidth>0));
      assert(await fallback.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await fallback.close();
      assert.deepEqual(errors,[]);console.log(width,'three live textures, drive and stop, independent jaw image, physical keys, camera selection, both robots, offline lighting and archive studies');
      await ctx.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
