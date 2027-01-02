// The same static entry point is used on Pages and by the test server.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const base = process.env.MOBOT_LAB_URL || 'http://127.0.0.1:4200/mobot-lab/';

async function rgsuFontFaces(page) {
  const fonts=await page.evaluate(async()=>{
    await document.fonts.ready;
    const sample='Лаборатория «Мобот» · РГСУ · Ёж';
    return {
      faces:[...document.fonts].map(face=>({family:face.family.replace(/["']/g,''),weight:face.weight,status:face.status})),
      cyrillic:['400 16px "Evolventa"','700 16px "Evolventa"','700 16px "Bebas Neue"'].map(font=>document.fonts.check(font,sample)),
      resources:performance.getEntriesByType('resource').map(entry=>new URL(entry.name)).filter(url=>url.origin===location.origin&&url.pathname.includes('/media/brand-fonts/')).map(url=>url.pathname)
    };
  });
  for(const [family,weight,file] of [['Evolventa','400','Evolventa-Regular.woff'],['Evolventa','700','Evolventa-Bold.woff'],['Bebas Neue','700','BebasNeue-Bold.woff']]) {
    assert(fonts.faces.some(face=>face.family===family&&face.weight===weight&&face.status==='loaded'),family+' '+weight+' must be an actually loaded FontFace');
    assert(fonts.resources.some(path=>path.endsWith('/'+file)),file+' must load from the local exhibition');
  }
  assert(fonts.cyrillic.every(Boolean),'All three local brand faces must be available for Cyrillic text');
  return fonts;
}

// Keep review images even when another case fails, so all seven page layouts
// can be inspected before publishing. No pixel baseline or CSS-value snapshot.
async function rgsuBrandPresentation(browser) {
  const fs=require('node:fs/promises'),directory='test-results/mobot-brand',reports=[],failures=[];
  const pages=[['index','', '#surface canvas'],['operations','operations.html','#opsSurface canvas'],
    ['photo-observations','photo-observations.html','#observationsContent:not([hidden])'],
    ['parameter-study','parameter-study.html','#metrics tr'],['prototypes','prototypes.html','#prototypeScene[data-variant] canvas'],
    ['geometry-audit','geometry-audit.html','main h1'],['downloads','downloads/index.html','#choices:not([hidden])']];
  await fs.mkdir(directory,{recursive:true});
  for(const width of [320,1440])for(const [name,path,ready] of pages) {
    const page=await browser.newPage({viewport:{width,height:960},reducedMotion:'reduce'}),errors=[];
    const report={name,width,url:new URL(path,base).href};
    page.on('pageerror',error=>errors.push(error.message));
    try {
      const response=await page.goto(report.url);assert(response.ok(),name+' must load successfully');
      await page.locator(ready).first().waitFor({state:'visible',timeout:15000});
      if(name==='photo-observations')for(const selector of ['#observationPhoto','#observationCrop']) {
        const image=page.locator(selector);await image.evaluate(img=>img.decode());
        assert(await image.evaluate(img=>img.naturalWidth>0),selector+' must decode before review screenshots');
      }
      report.fonts=await rgsuFontFaces(page);
      await page.locator('.rgsu-header img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      report.layout=await page.evaluate(()=>{
        const bounds=element=>{const r=element.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
        const image=selector=>{const img=document.querySelector(selector);return {src:img.currentSrc,natural:[img.naturalWidth,img.naturalHeight],box:bounds(img),parent:bounds(img.parentElement)}};
        return {
          viewport:[innerWidth,innerHeight],documentWidth:document.documentElement.scrollWidth,
          university:image('.rgsu-university img'),robot:image('.rgsu-project img'),
          links:[...document.querySelectorAll('.rgsu-navigation nav a')].map(link=>{
            const range=document.createRange();range.selectNodeContents(link);
            const r=range.getBoundingClientRect(),style=getComputedStyle(link);
            return {text:link.innerText,box:bounds(link),textBox:{x:r.x,y:r.y,width:r.width,height:r.height},visible:style.visibility==='visible'&&style.display!=='none'};
          })
        };
      });
      const {layout}=report;
      const fits=(box,outer={x:0,y:0,width,height:960})=>box.width>0&&box.height>0&&box.x>=outer.x-1&&box.y>=outer.y-1&&box.x+box.width<=outer.x+outer.width+1&&box.y+box.height<=outer.y+outer.height+1;
      assert(new URL(layout.university.src).pathname.endsWith('/media/rgsu.png'),'Use the original university logo');
      for(const [label,item] of [['University logo',layout.university],['Robot mark',layout.robot]]) {
        assert(item.natural.every(value=>value>0),label+' must decode');
        assert(fits(item.box)&&fits(item.box,item.parent),label+' must fit its link and the viewport');
        assert(Math.abs(item.box.width/item.box.height-item.natural[0]/item.natural[1])<.02,label+' must retain its intrinsic aspect ratio');
      }
      assert.equal(layout.links.length,5,'All five laboratory navigation links must remain available');
      for(const link of layout.links)assert(link.visible&&link.text.trim()&&fits(link.box)&&fits(link.textBox),'Navigation must remain readable inside the viewport: '+JSON.stringify(link));
      assert(layout.documentWidth<=layout.viewport[0]+1,name+' must not overflow horizontally');
      assert.deepEqual(errors,[]);
    } catch(error) {
      report.error=String(error);failures.push(name+' '+width+'px: '+error.message);
    } finally {
      report.errors=errors;
      try {
        await page.screenshot({path:directory+'/'+name+'-'+width+'-viewport.png',animations:'disabled'});
        const documentHeight=await page.evaluate(()=>document.documentElement.scrollHeight);
        if(documentHeight>7000) {
          report.fullPageOmitted='height '+documentHeight+'px exceeds 7000px; saved viewport tiles';
          report.tileScrolls=[];
          let top=0;
          for(let tile=0;;tile++) {
            const position=await page.evaluate(async top=>{
              scrollTo({top,left:0,behavior:'instant'});
              await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
              return {requested:top,actual:scrollY,viewportHeight:innerHeight,documentHeight:document.documentElement.scrollHeight};
            },top);
            const file=name+'-'+width+'-tile'+String(tile).padStart(2,'0')+'.png';
            await page.screenshot({path:directory+'/'+file,animations:'disabled'});
            report.tileScrolls.push({...position,file});
            if(position.actual+position.viewportHeight>=position.documentHeight-1)break;
            top=Math.min(position.actual+position.viewportHeight-80,position.documentHeight-position.viewportHeight);
            assert(top>position.actual,'Review tiles must advance toward the document bottom');
          }
        } else {
          // Visit lazy archive thumbnails as a reader would before capturing
          // the entire document; fullPage alone does not trigger their load.
          // Hidden fallback thumbnails are covered by the separate startup tests.
          for(const image of await page.locator('img[loading="lazy"]:visible').all()) {
            await image.scrollIntoViewIfNeeded();
            await image.evaluate(async img=>{
              // data-thumb is assigned asynchronously by the archive's IntersectionObserver.
              // A lazy image without src reports complete=true, but decode() rejects.
              if (!img.getAttribute('src') && img.hasAttribute('data-thumb')) {
                await new Promise((resolve,reject)=>{
                  const check=()=>{if(img.getAttribute('src')){observer.disconnect();clearTimeout(timer);resolve()}};
                  const observer=new MutationObserver(check);
                  const timer=setTimeout(()=>{observer.disconnect();reject(new Error('Archive thumbnail did not start loading: '+img.getAttribute('data-thumb')))},5000);
                  observer.observe(img,{attributes:true,attributeFilter:['src']});
                  check();
                });
              }
              try { await img.decode(); }
              catch(error) { throw new Error('Could not decode '+(img.currentSrc||img.getAttribute('src')||img.getAttribute('data-thumb')||'(no image source)')+': '+error.message); }
              if(!img.naturalWidth)throw new Error('Decoded image has no width: '+img.currentSrc);
            });
          }
          await page.evaluate(async()=>{scrollTo({top:0,left:0,behavior:'instant'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))});
          await page.screenshot({path:directory+'/'+name+'-'+width+'-full.png',fullPage:true,animations:'disabled'});
        }
      } catch(error) {report.screenshotError=String(error);failures.push(name+' '+width+'px screenshot: '+error.message)}
      reports.push(report);
      await fs.writeFile(directory+'/measurements.json',JSON.stringify(reports,null,2));
      await page.close();
    }
  }
  assert.deepEqual(failures,[],'RGSU presentation failures; see mobot-brand screenshots and measurements');
  console.log('RGSU presentation: seven pages at 320/1440px, intrinsic logos, five readable navigation links, loaded local Cyrillic fonts and review screenshots');
}

// Verify navigation through its visible result and the scene visitors can share.
// A preserved query string alone would not catch an accidental camera reset.
async function labNavigation(browser) {
  const fs=require('node:fs/promises'),directory='test-results/mobot-brand',reports=[],failures=[];
  await fs.mkdir(directory,{recursive:true});
  const cases=[{width:320,height:740,mode:'parts'},{width:390,height:844,mode:'photo'},
    {width:1440,height:960},{width:320,height:600}];
  for(const {width,height,mode} of cases) {
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<760,reducedMotion:'reduce'}),errors=[];
    const report={width,height,steps:[],loads:[]},prefix=directory+'/navigation-'+width+'x'+height;
    page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(error.message));
    page.on('domcontentloaded',()=>report.loads.push({event:'domcontentloaded',url:page.url()}));
    await page.addInitScript(()=>{
      const trace=[];window.__labNavigationTrace=trace;
      const describe=node=>node?{tag:node.tagName||null,id:node.id||null,href:node.closest?.('a')?.getAttribute('href')||null}:null;
      const bounds=selector=>{
        const element=document.querySelector(selector);if(!element)return null;
        const r=element.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};
      };
      for(const type of ['pointerdown','pointerup','click','focusin','popstate','hashchange']) {
        window.addEventListener(type,event=>{
          const target=describe(event.target);
          const record=phase=>{
            trace.push({type,phase,time:performance.now(),target,button:event.button,
              focused:describe(document.activeElement),hash:location.hash,query:location.search,scrollY,
              controlsLink:bounds('.viewer-navigation a[href="#labControls"]'),viewer:bounds('.viewblock')});
            if(trace.length>40)trace.shift();
          };
          record('event');
          if(type==='pointerdown'||type==='popstate'||type==='hashchange')requestAnimationFrame(()=>record('next-frame'));
        },true);
      }
    });
    const canvas=page.locator('#surface canvas');
    const settle=()=>page.evaluate(async()=>{
      await document.fonts.ready;
      let previous,stable=0;
      for(let frame=0;frame<90;frame++) {
        await new Promise(requestAnimationFrame);
        const r=document.querySelector('#labControls').getBoundingClientRect();
        const current=[scrollX,scrollY,r.x,r.y,r.width,r.height];
        stable=previous&&current.every((n,i)=>Math.abs(n-previous[i])<.1)?stable+1:0;
        if(stable>=3)return;
        previous=current;
      }
      throw Error('Laboratory navigation did not settle');
    });
    const readScene=async()=>{
      await page.locator('#share').click();
      const scene=new URL(await page.locator('#shareURL').inputValue()).search;
      await page.locator('#dialog').press('Escape');
      return {scene,controls:await page.evaluate(()=>({
        version:document.querySelector('#versionSelect').value,
        mode:document.querySelector('#workbench').dataset.mode,
        pose:[...document.querySelectorAll('#joints input,#moreJoints input')].map(input=>[input.id,input.value])
      }))};
    };
    const inspectTarget=async(kind,label)=>{
      await page.waitForFunction(kind=>document.activeElement===document.querySelector(kind==='model'?'#surface canvas':'.mode-tabs [aria-selected="true"]'),kind);
      await settle();
      const target=kind==='model'?canvas:page.locator('.mode-tabs [aria-selected="true"]');
      const result=await target.evaluate(el=>{
        const box=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom}};
        const rect=box(el),hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
        // A part pin is an intentional interactive layer on the model, not an
        // obstruction by the sticky viewer or another page section.
        const partPin=el.tagName==='CANVAS'&&document.querySelector('#workbench').dataset.mode==='parts'&&hit?.matches('#markers .pin');
        return {rect,viewer:box(document.querySelector('.viewblock')),viewport:[innerWidth,innerHeight],
          focused:document.activeElement===el,hit:hit===el||el.contains(hit)||!!partPin,
          hitElement:hit?{tag:hit.tagName,id:hit.id,className:hit.getAttribute('class')}:null,
          documentWidth:document.documentElement.scrollWidth,hash:location.hash,scroll:scrollY};
      });
      report.steps.push({label,kind,...result});
      assert(result.focused&&result.hit,label+' must focus a target reachable at its visible centre: '+JSON.stringify(result));
      assert(result.rect.x>=-1&&result.rect.x+result.rect.width<=width+1&&result.rect.y>=-1&&result.rect.bottom<=height+1,
        label+' must show the whole target inside the viewport: '+JSON.stringify(result));
      assert(result.documentWidth<=width+1,'Navigation must not create horizontal overflow');
      return result;
    };
    const enterModel=async()=>{
      const entry=page.getByRole('link',{name:'К 3D-модели',exact:true});
      await entry.focus();await entry.press('Enter');
      await page.waitForURL(url=>url.hash==='#modelView');
      await inspectTarget('model','Keyboard entry');
    };
    try {
      await page.goto(base+'?model=1987&version=bucket&pose=180,-1,4,90,3.75,22.25,0&view=side&center=0,0.8,0&span=3.5');
      await page.locator('#poster').waitFor({state:'hidden'});
      await page.locator('.model-entry').waitFor({state:'visible'});
      const before=await readScene(),query=new URL(page.url()).search;
      report.before=before;
      assert.equal(before.controls.version,'bucket');
      assert.equal(before.controls.mode,'drive');
      assert.equal(await page.locator('#j-bucket').inputValue(),'3.75');
      assert.equal(await page.locator('#j-tip').inputValue(),'22.25');
      await enterModel();
      assert.equal(new URL(page.url()).search,query,'The entry link must preserve every scene parameter');
      await page.screenshot({path:prefix+'-model.png',animations:'disabled'});

      if(width<760) {
        const toControls=page.locator('.viewer-navigation a[href="#labControls"]');
        const toModel=page.locator('.viewer-navigation a[href="#modelView"]');
        await toControls.click();await page.waitForURL(url=>url.hash==='#labControls');
        await inspectTarget('controls','Controls jump');
        assert.equal(new URL(page.url()).search,query);
        await page.screenshot({path:prefix+'-controls.png',animations:'disabled'});
        await toModel.click();await page.waitForURL(url=>url.hash==='#modelView');
        await inspectTarget('model','Return from controls');
        await page.goBack();await page.waitForURL(url=>url.hash==='#labControls');
        await inspectTarget('controls','Browser Back');
        await page.reload();await page.locator('#poster').waitFor({state:'hidden'});
        await inspectTarget('controls','Reloaded controls fragment');
        assert.equal(new URL(page.url()).search,query,'Reload must keep the original v26 scene parameters');
      } else {
        assert(!(await page.locator('.viewer-navigation').isVisible()),'Desktop already displays model and controls together');
        await page.locator('.skip').focus();await page.locator('.skip').press('Enter');
        await inspectTarget('model','Keyboard skip link');
        await page.reload();await page.locator('#poster').waitFor({state:'hidden'});
        await inspectTarget('model','Reloaded model fragment');
      }
      report.after=await readScene();
      assert.deepEqual(report.after,before,'Navigation, history and reload must preserve the actual shared camera, exact pose, version and mode');

      if(width===320&&height===600) {
        // A fragment entry records the old query. Editing the scene afterwards
        // must not let Back/Forward restore that stale query over the live pose.
        await enterModel();
        await page.locator('.viewer-navigation a[href="#labControls"]').click();
        await page.waitForURL(url=>url.hash==='#labControls');
        if(!(await page.locator('#extra').evaluate(el=>el.open)))await page.locator('#extra summary').click();
        await page.locator('#j-bucket').press('ArrowRight');
        await page.waitForFunction(()=>new URL(location.href).searchParams.get('pose')==='180,-1,4,90,4,22.25,0');
        const editedQuery=new URL(page.url()).search,edited=await readScene();
        assert.equal(await page.locator('#j-bucket').inputValue(),'4');
        assert.notEqual(edited.scene,before.scene,'The history case must actually change the shared scene');
        report.sceneEdit={query:editedQuery,edited};
        await page.goBack();await page.waitForURL(url=>url.hash==='#modelView');
        await inspectTarget('model','Back after changing the pose');
        assert.equal(new URL(page.url()).search,editedQuery,'Back must retain the edited scene query instead of the older fragment entry');
        report.sceneEdit.back=await readScene();
        assert.deepEqual(report.sceneEdit.back,edited,'Back must keep the edited pose and actual camera');
        await page.goForward();await page.waitForURL(url=>url.hash==='#labControls');
        await inspectTarget('controls','Forward after changing the pose');
        assert.equal(new URL(page.url()).search,editedQuery,'Forward must agree with the current scene');
        report.sceneEdit.forward=await readScene();
        assert.deepEqual(report.sceneEdit.forward,edited);
        await page.reload();await page.locator('#poster').waitFor({state:'hidden'});
        await inspectTarget('controls','Reload after navigating the edited pose');
        assert.equal(new URL(page.url()).search,editedQuery);
        report.sceneEdit.reloaded=await readScene();
        assert.deepEqual(report.sceneEdit.reloaded,edited,'Reload after history navigation must restore the edited scene rather than an older pose');
      }

      if(mode) {
        await page.locator('#tab-'+mode).click();
        await page.waitForFunction(mode=>new URL(location.href).searchParams.get('mode')===mode,mode);
        const selected=await readScene(),selectedQuery=new URL(page.url()).search;
        assert.equal(selected.controls.mode,mode);
        assert.equal(selected.controls.version,mode==='photo'?'baseline':'bucket');
        await enterModel();
        await page.locator('.viewer-navigation a[href="#labControls"]').click();
        await page.waitForURL(url=>url.hash==='#labControls');
        await inspectTarget('controls','Selected '+mode+' tab');
        assert.equal(new URL(page.url()).search,selectedQuery);
        await page.screenshot({path:prefix+'-'+mode+'.png',animations:'disabled'});
        report.selected={before:selected,after:await readScene()};
        assert.deepEqual(report.selected.after,selected,'Returning to the model must retain '+mode+' and its camera rather than activate the drive tab');
      }
      assert.deepEqual(errors,[]);
    } catch(error) {
      report.error=String(error);failures.push(width+'x'+height+': '+error.message);
      await page.screenshot({path:prefix+'-failure.png',animations:'disabled'}).catch(()=>{});
    } finally {
      report.url=page.url();report.errors=errors;reports.push(report);
      if(report.error)report.eventTrace=await page.evaluate(()=>window.__labNavigationTrace||[]).catch(()=>[]);
      await fs.writeFile(directory+'/navigation-measurements.json',JSON.stringify(reports,null,2));
      await page.close();
    }
  }
  assert.deepEqual(failures,[],'Laboratory navigation failures; see mobot-brand navigation images and measurements');
  console.log('Laboratory navigation: keyboard model entry, visible mobile controls, history and fragment reload at 320/390/1440px, short screen, exact v26 pose/camera and parts/photo mode preservation');
}

// Compare decoded image pixels rather than the PNG encoding. Detached canvases
// keep this measurement out of the page layout and the viewer's resize events.
async function screenshotDifference(page, before, after) {
  return page.evaluate(async urls => {
    const images = await Promise.all(urls.map(async src => {
      const image = new Image();image.src = src;await image.decode();return image;
    }));
    const sizes = images.map(image => ({width:image.naturalWidth,height:image.naturalHeight}));
    const sameSize = sizes[0].width === sizes[1].width && sizes[0].height === sizes[1].height;
    if (!sameSize) return {sizes,sameSize,rms:null,changedPixelFraction:null};
    const data = images.map(image => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');context.drawImage(image,0,0);
      return context.getImageData(0,0,canvas.width,canvas.height).data;
    });
    let squared = 0, changed = 0, significant = 0, maximum = 0;
    for (let i = 0; i < data[0].length; i += 4) {
      let pixelChanged = false, pixelSignificant = false;
      for (let channel = 0; channel < 3; channel++) {
        const difference = data[0][i+channel] - data[1][i+channel];
        squared += difference*difference;
        pixelChanged ||= difference !== 0;
        pixelSignificant ||= Math.abs(difference) > 2;
        maximum = Math.max(maximum,Math.abs(difference));
      }
      if (pixelChanged) changed++;
      if (pixelSignificant) significant++;
    }
    const pixels = sizes[0].width*sizes[0].height;
    return {sizes,sameSize,rms:Math.sqrt(squared/(pixels*3)),changedPixelFraction:changed/pixels,significantPixelFraction:significant/pixels,maximum};
  }, [before,after].map(buffer => 'data:image/png;base64,'+buffer.toString('base64')));
}

// Exercise the exact batched exhibit with a real WebGL2 renderer. The camera
// and input here are simulated; physical stereo and tracking require a headset.
async function renderXRExhibits(page) {
  const rows=await page.evaluate(async()=>{
    const T=await import('./engine/three.module.min.js');
    const {machines}=await import('./catalog.js');
    const {createXR}=await import('./xr.js');
    const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    gl.setSize(256,192,false);
    const camera=new T.PerspectiveCamera(57,256/192,.02,60);
    camera.position.set(.1,1.55,0);camera.lookAt(.18,1.12,-1.9);
    const controllers=[new T.Group(),new T.Group()];
    let frame,year=1986,model=machines[year].create(T);
    const adapter={
      xr:{getController:i=>controllers[i],setReferenceSpaceType(){},async setSession(){},getReferenceSpace:()=>({})},
      setAnimationLoop:cb=>{frame=cb},render:scene=>gl.render(scene,camera)
    };
    const xr=createXR(adapter,{
      get:()=>({year,name:machines[year].title,root:model.root,ground:model.groundY??machines[year].ground,jointName:'Стрела',value:'0°',toolName:'Схват'}),
      switchModel(){},nextJoint(){},change(){},nextTool(){},reset(){},ended(){}
    });
    const session=new EventTarget();session.requestReferenceSpace=async()=>({});
    const results=[];
    try {
      await xr.start(session);
      for(const next of [1986,1987]){
        year=next;model=machines[year].create(T);machines[year].pose(model,machines[year].initial);xr.modelChanged();
        const tools=year===1987?['gripper','breaker-arm','breaker-loader']:['gripper'];
        for(const tool of tools){
          if(year===1987)model.mechanisms.setWorkTool(tool);
          xr.poseChanged();frame(0);
          results.push({year,tool,calls:gl.info.render.calls,triangles:gl.info.render.triangles,glError:gl.getContext().getError()});
        }
      }
    } finally {session.dispatchEvent(new Event('end'));gl.dispose()}
    return results;
  });
  for(const frame of rows){
    assert(frame.triangles>1000 && frame.calls>0);
    assert.equal(frame.glError,0,JSON.stringify(frame));
  }
  console.log('Four XR exhibit configurations rendered through WebGL2:',JSON.stringify(rows));
}

async function vrAvailability(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  try {
    await page.addInitScript(()=>{
      const xr=new EventTarget(),checks=[];
      window.vrRequests=0;window.vrChecks=checks;
      xr.isSessionSupported=()=>new Promise(resolve=>checks.push(resolve));
      xr.requestSession=()=>{window.vrRequests++;return Promise.reject(new DOMException('Denied','NotAllowedError'))};
      Object.defineProperty(navigator,'xr',{value:xr,configurable:true});
    });
    await page.goto(base);await page.locator('#poster').waitFor({state:'hidden'});
    await page.waitForFunction(()=>window.vrChecks.length===1);
    const vr=page.locator('#vr'),dialog=page.locator('#dialog');
    assert.equal(await vr.innerText(),'Как открыть в VR');
    await vr.click();
    assert((await dialog.innerText()).includes('можно изучать на этой странице без шлема'));
    const link=new URL(await page.locator('#shareURL').inputValue());
    assert.equal(link.pathname,'/vr_anapa/mobot-lab/');
    await dialog.press('Escape');assert(await vr.evaluate(el=>el===document.activeElement));
    assert.equal(await page.evaluate(()=>window.vrRequests),0);
    await page.evaluate(()=>navigator.xr.dispatchEvent(new Event('devicechange')));
    await page.waitForFunction(()=>window.vrChecks.length===2);
    await page.evaluate(()=>window.vrChecks[1](true));
    await page.waitForFunction(()=>document.querySelector('#vrLabel').textContent==='Войти в VR');
    await page.evaluate(async()=>{window.vrChecks[0](false);await Promise.resolve()});
    assert.equal(await vr.innerText(),'Войти в VR');
    await vr.click();
    assert((await dialog.innerText()).includes('разрешите сеанс VR'));
    assert.equal(await page.evaluate(()=>window.vrRequests),1);
    await dialog.press('Escape');
    await page.evaluate(()=>navigator.xr.dispatchEvent(new Event('devicechange')));
    await page.waitForFunction(()=>window.vrChecks.length===3);
    await page.evaluate(()=>window.vrChecks[2](false));
    await page.waitForFunction(()=>document.querySelector('#vrLabel').textContent==='Как открыть в VR');
    console.log('VR setup without a headset, device changes, stale result, permission denial and focus return passed');
  } finally {await page.close()}
}

async function sharingClipboard(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.addInitScript(()=>{
      window.writes=[];
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:value=>
        new Promise((resolve,reject)=>window.writes.push({value,resolve,reject}))}});
    });
    await page.goto(base);await page.locator('#poster').waitFor({state:'hidden'});
    const share=page.locator('#share'),dialog=page.locator('#dialog'),copy=page.locator('#copyLink');
    await share.click();
    await copy.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>window.writes.length===1);
    await page.evaluate(()=>window.writes[0].reject(new DOMException('Denied','NotAllowedError')));
    await page.waitForFunction(()=>document.querySelector('#copyStatus').textContent.includes('вручную'));
    assert(await page.locator('#shareURL').evaluate(el=>document.activeElement===el&&el.selectionStart===0&&el.selectionEnd===el.value.length));
    await dialog.press('Escape');

    await share.click();await copy.click();
    await page.waitForFunction(()=>window.writes.length===2);
    await dialog.press('Escape');
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    await share.click();
    await page.evaluate(async()=>{window.writes[1].reject(new DOMException('Denied','NotAllowedError'));await Promise.resolve()});
    assert.equal(await page.locator('#copyStatus').innerText(),'');
    assert(await page.locator('#closeDialog').evaluate(el=>document.activeElement===el));
    await copy.click();
    await page.waitForFunction(()=>window.writes.length===3);
    assert.equal(await page.evaluate(()=>new URL(window.writes[2].value).searchParams.get('model')),'1987');
    await page.evaluate(()=>window.writes[2].resolve());
    await page.waitForFunction(()=>document.querySelector('#copyStatus').textContent==='Ссылка скопирована.');
    assert.deepEqual(errors,[]);
    console.log('Share dialog handles clipboard success, manual copy and stale results without losing focus');
  } finally {await page.close()}
}

async function consolidatedSceneTransitions(browser) {
  const page=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  try {
    await page.addInitScript(()=>{
      window.copiedLinks=[];
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.copiedLinks.push(value)}}});
      const xr=new EventTarget();xr.isSessionSupported=async()=>false;
      Object.defineProperty(navigator,'xr',{configurable:true,value:xr});
    });
    await page.goto(base);await page.locator('#poster').waitFor({state:'hidden'});
    const dialog=page.locator('#dialog');
    const sceneKeys=['model','mode','pose','tool','part','isolate','view','z','detail'];
    const sceneFields=url=>Object.fromEntries(sceneKeys.map(key=>[key,url.searchParams.get(key)]));
    const shareURL=async()=>{
      await page.locator('#share').click();
      const url=new URL(await page.locator('#shareURL').inputValue());
      assert(!url.searchParams.has('compare')&&!url.searchParams.has('dual'),'Ordinary sharing must not request the comparison');
      await dialog.press('Escape');return url;
    };
    const cameraFields=url=>['view','z'].map(key=>url.searchParams.get(key));
    const poseFields=()=>page.locator('#joints input,#moreJoints input').evaluateAll(inputs=>
      Object.fromEntries(inputs.map(input=>[input.id,input.value])));

    // Give the machines deliberately different cameras through their controls.
    await page.locator('[data-view="side"]').click();
    await page.locator('#in').click();await page.locator('#in').click();
    const firstCamera=cameraFields(await shareURL());
    assert.equal(firstCamera[0],'side');assert(Number(firstCamera[1])>1);
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    await page.locator('#tool').selectOption('breaker-arm');
    await page.locator('#j-yaw').press('ArrowRight');await page.locator('#j-arm').press('ArrowRight');
    await page.locator('[data-view="front"]').click();await page.locator('#in').click();
    const secondCamera=cameraFields(await shareURL());
    assert.equal(secondCamera[0],'front');assert(Number(secondCamera[1])>1);
    assert.notEqual(firstCamera[1],secondCamera[1]);
    for(const mode of ['drive','parts']) {
      await page.locator('#tab-'+mode).click();
      for(const [year,camera] of [[1986,firstCamera],[1987,secondCamera]]) {
        await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="'+year+'"]').click();
        assert.equal(await page.locator('#workbench').getAttribute('data-mode'),mode);
        assert.deepEqual(cameraFields(await shareURL()),camera,'Each robot retains its view and zoom in '+mode);
      }
    }

    // Keep the full scene in the page URL; the inline sharing link is intentionally clean.
    await page.locator('#partChoices [data-part="tool"]').click();
    await page.locator('#isolatePart').click();
    const mainScene=await shareURL(), expectedPose=await poseFields();
    assert.equal(mainScene.searchParams.get('mode'),'parts');
    assert.equal(mainScene.searchParams.get('tool'),'breaker-arm');
    assert.equal(mainScene.searchParams.get('part'),'tool');
    assert.equal(mainScene.searchParams.get('isolate'),'1');
    await page.locator('#compareModels').click();
    await page.waitForURL(url=>url.searchParams.get('compare')==='1');
    const fullComparisonURL=new URL(page.url());
    assert.equal(fullComparisonURL.searchParams.has('dual'),false,'Comparison state uses the canonical flag');
    assert.deepEqual(sceneFields(fullComparisonURL),sceneFields(mainScene));
    await page.locator('#dualShare > summary').click();
    await page.waitForFunction(()=>document.querySelector('#dualURL')?.value);
    const dualURL=new URL(await page.locator('#dualURL').inputValue());
    assert.equal(dualURL.search,'?compare=1&pair=v31-v44','Inline sharing must preserve the current pair without unrelated scene state');
    assert.equal(dualURL.hash,'');
    await page.waitForFunction(()=>document.querySelector('#dualQR')?.width>100 && document.querySelector('#dualQR').height===document.querySelector('#dualQR').width);
    await page.locator('#dualCopy').click();
    await page.waitForFunction(url=>window.copiedLinks.at(-1)===url,dualURL.href);
    assert.equal(await page.locator('#dualCopyStatus').innerText(),'Ссылка скопирована.');

    // Reload the full page address, not the clean public comparison link.
    const reloadURL=new URL(base);reloadURL.search=fullComparisonURL.search;
    await page.goto(reloadURL.href);await page.locator('#dialog.dual-dialog').waitFor();
    await page.reload();await page.locator('#dialog.dual-dialog').waitFor();
    await page.locator('#poster').waitFor({state:'hidden'});
    assert.equal(await dialog.locator('.dual-surface canvas').count(),2);
    await dialog.press('Escape');
    await page.waitForURL(url=>!url.searchParams.has('compare')&&!url.searchParams.has('dual'));
    await page.locator('.dual-surface canvas').first().waitFor({state:'detached'});
    assert.equal(await page.locator('#workbench').getAttribute('data-mode'),'parts');
    assert.equal(await page.locator('#tool').inputValue(),'breaker-arm');
    assert.equal(await page.locator('#partChoices [aria-pressed="true"]').getAttribute('data-part'),'tool');
    assert.equal(await page.locator('#isolatePart').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await poseFields(),expectedPose);
    assert.deepEqual(sceneFields(await shareURL()),sceneFields(mainScene));
    await page.locator('#vr').click();
    const vrURL=new URL(await page.locator('#shareURL').inputValue());
    assert(!vrURL.searchParams.has('compare')&&!vrURL.searchParams.has('dual'),'VR handoff must share the single-model scene');
    await dialog.press('Escape');

    await page.locator('#compareModels').click();
    await page.locator('[data-dual-open="1986"]').click();
    await dialog.waitFor({state:'hidden'});
    await page.locator('.dual-surface canvas').first().waitFor({state:'detached'});
    assert.equal(await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1986"]').getAttribute('aria-pressed'),'true');
    assert(await page.locator('#tab-drive').evaluate(el=>el===document.activeElement),'Selecting a comparison model must focus its control tab');
    for(const year of [1987,1986]) {
      await page.locator('[data-research-model="'+year+'"]').click();
      assert.equal(await page.locator('#tab-drive').getAttribute('aria-selected'),'true');
      assert(await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="'+year+'"]').evaluate(el=>el===document.activeElement),'Materials must focus the selected model button');
      const passport=page.locator('[data-research-passport="'+year+'"]');
      await passport.click();
      const downloads=dialog.locator('a[download]');
      assert.deepEqual((await downloads.evaluateAll(links=>links.map(a=>a.getAttribute('href')))).sort(),
        ['./data/'+year+'-passport.json','./data/technical-specifications.csv']);
      assert((await dialog.locator('.technical-specs').innerText()).includes(year===1986?'450 кг':'570 кг'));
      await dialog.press('Escape');assert(await passport.evaluate(el=>el===document.activeElement));
    }
    const archives=page.locator('#researchContent .download-grid a.download-card');
    assert.equal(await archives.count(),2);
    for(const archive of await archives.all()) {
      assert.equal(await archive.getAttribute('target'),'_blank');
      assert((await archive.getAttribute('rel')).split(/\s+/).includes('noopener'));
      assert(new URL(await archive.getAttribute('href'),page.url()).searchParams.get('file').endsWith('.zip'));
    }
    // Start without saved per-model state: the first photo transition must
    // preserve A's free camera before the registered photo replaces it.
    await page.goto(base);await page.locator('#poster').waitFor({state:'hidden'});
    await page.locator('[data-view="side"]').click();
    await page.locator('#in').click();await page.locator('#in').click();
    const beforeFirstPhoto=cameraFields(await shareURL());
    await page.locator('#tab-photo').click();
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    await page.locator('#tab-drive').click();
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1986"]').click();
    assert.equal(await page.locator('#workbench').getAttribute('data-mode'),'drive');
    assert.deepEqual(cameraFields(await shareURL()),beforeFirstPhoto,
      'A drive → first photo → B → drive → A must restore A\'s free camera');
    assert.deepEqual(errors,[]);
    console.log('Shared dual view survives reload and restores its scene; per-model cameras, selection focus and material download attributes pass');
  } finally {await page.close()}
}

async function compactControls(browser) {
  const page=await browser.newPage({viewport:{width:320,height:680},hasTouch:true,reducedMotion:'reduce'});
  try {
    await page.goto(base);await page.locator('#poster').waitFor({state:'hidden'});
    await page.evaluate(()=>document.fonts.ready);
    const area=await page.locator('#stage').boundingBox();
    const canvas=await page.locator('#surface canvas').boundingBox();
    const views=await page.locator('.view-controls').boundingBox();
    const zoom=await page.locator('.zoom').boundingBox();
    assert(views.x>=area.x && views.x+views.width<=area.x+area.width,'Views must not be clipped at 320px');
    assert(zoom.x>=area.x && zoom.x+zoom.width<=area.x+area.width,'Zoom must not be clipped at 320px');
    assert(views.y+views.height<=zoom.y,'Zoom and views must never overlap');
    assert(canvas.y+canvas.height<=views.y,'Controls must not cover the model');
    await page.locator('[data-view="top"]').click();
    assert.equal(await page.locator('[data-view="top"]').getAttribute('aria-pressed'),'true');
    await page.locator('#in').click();
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    await page.locator('#tab-photo').click();
    await page.locator('[data-filter="1987"]').click();
    assert.equal(await page.locator('[data-filter="1987"]').getAttribute('aria-pressed'),'true');
    assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'No page overflow at 320px');
    console.log('320px touch: views and zoom fully reachable without overlap; model, comparison and archive work');
  } finally {await page.close()}
}

async function fullscreenFallback(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  try {
    await page.addInitScript(()=>{
      HTMLElement.prototype.requestFullscreen=()=>Promise.reject(new Error('Native fullscreen unavailable'));
    });
    await page.goto(base);await page.locator('#poster').waitFor({state:'hidden'});
    const bench=page.locator('#workbench'),button=page.locator('#fullscreen'),archive=page.locator('.navarch');
    await button.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#fullscreen').getAttribute('aria-pressed')==='true');
    assert(await bench.evaluate(el=>el.classList.contains('full-window')));
    assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).overflowY),'hidden');
    assert(await page.locator('#archive').evaluate(el=>el.inert),'Archive must not be reachable behind the full-window viewer');
    assert(await archive.evaluate(el=>{el.focus();return document.activeElement!==el}),'Keyboard focus escaped behind the viewer');
    assert(await page.locator('#dialog').evaluate(el=>!el.inert),'Dialog must not be isolated with the background');
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    assert.equal(await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Escape');
    assert.equal(await button.getAttribute('aria-pressed'),'false');
    assert(await button.evaluate(el=>document.activeElement===el),'Escape must return focus to the full-screen button');
    assert(!await page.locator('#archive').evaluate(el=>el.inert));
    await archive.focus();assert(await archive.evaluate(el=>document.activeElement===el));
    await button.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#fullscreen').getAttribute('aria-pressed')==='true');
    await button.click();assert.equal(await button.getAttribute('aria-pressed'),'false');
  } finally {await page.close()}
  console.log('Full-window fallback blocks the background, preserves model controls, and restores focus on exit');
}

async function comparisonStartupPreview(browser) {
  const page=await browser.newPage({viewport:{width:320,height:800},hasTouch:true});
  let release,seen;
  const gate=new Promise(resolve=>{release=resolve;});
  const requested=new Promise(resolve=>{seen=resolve;});
  await page.route(url=>url.pathname.endsWith('/mobot-lab/app.js'),async route=>{seen();await gate;await route.continue();});
  try {
    await page.goto(base+'?compare=1',{waitUntil:'commit',timeout:20000});
    let timeout;
    try{await Promise.race([requested,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Comparison module gate did not receive app.js')),15000)})]);}
    finally{clearTimeout(timeout);}
    const preview=page.locator('#compareBootstrap');
    await preview.waitFor({state:'visible',timeout:15000});
    await page.waitForFunction(()=>[...document.querySelectorAll('#compareBootstrap img')].every(i=>i.complete&&i.naturalWidth===1160),undefined,{timeout:15000});
    assert.equal(await preview.locator('figure:visible').count(),2);
    assert.match(await preview.innerText(),/v31/);assert.match(await preview.innerText(),/v44/);
    assert(await preview.locator('a[href="./downloads/mobot-compare-offline.html"]').isVisible());
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Lightweight comparison fits 320px before application code');
    assert(!(await page.locator('#dialog').isVisible()));
    await page.screenshot({path:'test-results/mobot-brand/compare-startup-320.png'});
    release();
    await page.locator('#dialog').waitFor({state:'visible',timeout:40000});
    await preview.waitFor({state:'hidden',timeout:20000});
    assert.match(await page.locator('#dialog').innerText(),/v31/);
    assert.match(await page.locator('#dialog').innerText(),/v44/);
    console.log('Comparison startup: two static current posters at 320px while app.js is held, offline link, live dialog replaces preview');
  } finally {release();await page.close();}
}

async function offlineStartup(browser) {
  const page=await browser.newPage({viewport:{width:320,height:800},hasTouch:true});
  let release, seen;
  const gate=new Promise(resolve=>{release=resolve;});
  const requested=new Promise(resolve=>{seen=resolve;});
  // The live module is versioned (app.js?v=...). Match its pathname rather
  // than the whole URL, so the startup gate tests the actual requested module.
  await page.route(url=>url.pathname.endsWith('/mobot-lab/app.js'),async route=>{seen();await gate;await route.continue();});
  try {
    await page.goto(base,{waitUntil:'commit',timeout:20000});
    let timeout;
    try{
      await Promise.race([requested,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Offline startup: versioned app.js request did not reach test gate')),15000)})]);
    }finally{clearTimeout(timeout)}
    console.log('Offline startup: versioned module request reached the gate');
    const button=page.locator('#offline');
    await button.waitFor({timeout:15000});
    assert(await button.isDisabled(),'Do not offer offline saving until the action is ready');
    assert.match(await button.textContent(),/Подготовка офлайн-режима/);
    release();
    const check=page.locator('#offlineCheck');
    await check.waitFor({state:'visible',timeout:15000});
    assert((await check.boundingBox()).height>=44,'Readiness action must be touch-friendly');
    await check.focus();await check.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('Активная копия не найдена'));
    assert.equal(await page.evaluate(()=>document.activeElement.id),'offlineCheck');
    assert.equal(await page.evaluate(async()=>(await caches.keys()).filter(n=>n.startsWith('mobot-lab:')).length),0,'Check must not create a cache');
    await button.click();
    await page.waitForFunction(()=>/сохранены|Сохранение не завершено|Обновление не завершено/.test(document.querySelector('#offlineStatus').textContent),undefined,{timeout:90000});
    assert.match(await page.locator('#offlineStatus').innerText(),/Обе модели.*сохранены/,'Core must save successfully');
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:15000});
    const savedURLs=async()=>page.evaluate(async()=>{
      const names=(await caches.keys()).filter(n=>n.startsWith('mobot-lab:'));
      return (await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(r=>r.url)))).flat();
    });
    const lite=await savedURLs();
    assert(lite.some(url=>url.endsWith('/offline-revision.js')));
    const releaseNumber=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const channel=new MessageChannel(),timer=setTimeout(()=>reject(Error('Release handshake timeout')),3000);
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data.release)};
      navigator.serviceWorker.controller.postMessage('exhibition-release',[channel.port2]);
    }));
    assert.equal(releaseNumber,Number(await page.locator('meta[name="mobot-release"]').getAttribute('content')));
    assert(lite.some(url=>url.endsWith('/first31.js')));
    assert(lite.some(url=>url.endsWith('/second44.js')));
    assert(!lite.some(url=>url.endsWith('.glb')),'Default exhibition should not preload archival GLB files');
    console.log('Offline startup: core is complete without optional GLBs');
    // Seed a stale historical HTML page in the CI-only cache to exercise the
    // real service worker, then confirm online refresh and offline fallback.
    const historicalPages=['archive-search.html','archive-search-en.html','history.html','history-en.html'];
    await page.evaluate(async paths=>{
      const name=(await caches.keys()).find(n=>n.startsWith('mobot-lab:'));
      const cache=await caches.open(name);
      for(const path of paths){
        const url=new URL(path,location.href).href;
        if(!await cache.match(url))throw Error('Missing cached research page: '+path);
        await cache.put(url,new Response('<!doctype html><html><body id="ci-stale-archive">Stale test copy</body></html>',{headers:{'content-type':'text/html; charset=utf-8'}}));
      }
    },historicalPages);
    for(const path of historicalPages){
      const refreshed=await page.goto(base+path+'?v=ci-freshness');
      assert(refreshed.fromServiceWorker(),'Research navigation must use the current worker: '+path);
      assert.equal(await page.locator('#ci-stale-archive').count(),0,'Stale copy must be replaced online: '+path);
      assert.equal(await page.locator('h1').count(),1);
      assert(await page.evaluate(async path=>{
        const name=(await caches.keys()).find(n=>n.startsWith('mobot-lab:'));
        const saved=await (await caches.open(name)).match(new URL(path,location.href).href);
        return saved?.ok&&!(await saved.text()).includes('ci-stale-archive');
      },path),'Newest valid page must be stored: '+path);
    }
    // These optional dated handouts are separate downloads, not a promise
    // that the new PDFs are included in an already stored exhibition cache.
    for(const [file,language,size] of [['archive-search.html','ru',64648],['archive-search-en.html','en',57212]]){
      await page.goto(base+file+'#source-brief');
      const link=page.locator('#source-brief .brief-actions a[href="./downloads/mobot-source-brief-20270102-'+language+'.pdf"][download]');
      assert(await link.isVisible(),'PDF download is visible at 320px: '+language);
      const result=await link.evaluate(async a=>{
        const res=await fetch(a.href);
        const data=new Uint8Array(await res.arrayBuffer());
        return {status:res.status,header:String.fromCharCode(...data.slice(0,5)),size:data.length};
      });
      assert.deepEqual(result,{status:200,header:'%PDF-',size});
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1));
    }
    console.log('Dated evidence handouts: two online PDF downloads, 320px layout, matching bytes');
    await page.context().setOffline(true);
    for(const path of historicalPages){
      const saved=await page.goto(base+path+'?v=ci-offline');
      assert(saved.fromServiceWorker());
      assert.equal(await page.locator('#ci-stale-archive').count(),0,'Refreshed research page must be available offline: '+path);
      assert.equal(await page.locator('h1').count(),1);
    }
    await page.context().setOffline(false);
    await page.goto(base);
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:15000});
    await check.waitFor({state:'visible',timeout:15000});
    console.log('Research freshness: four bilingual pages replace deliberately stale cached copies online and remain readable offline at 320px');

    // The new educational route must open on both 3D scenes from the lightweight copy,
    // before saving a single optional archived GLB.
    await page.context().setOffline(true);
    // Readiness inventory also works with no network and detects actual eviction.
    await check.click();
    await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('Все файлы основного показа на месте.'));
    assert.match(await page.locator('#offlineStatus').innerText(),/Архив GLB: 0 из 27/);
    assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth));
    const evictionTarget=lite.find(url=>url.endsWith('/media/posters/1986-v31.webp'));
    assert(evictionTarget);
    await page.evaluate(async url=>{
      const name=(await caches.keys()).find(n=>n.startsWith('mobot-lab:'));
      const cache=await caches.open(name);window.evictedForTest=await cache.match(url);
      if(!window.evictedForTest||!await cache.delete(url))throw Error('Unable to simulate eviction');
    },evictionTarget);
    await check.click();
    await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('Основная копия неполная.'));
    assert(!await check.getAttribute('aria-disabled'),'Focus and readiness action must recover after check');
    await page.evaluate(async url=>{
      const name=(await caches.keys()).find(n=>n.startsWith('mobot-lab:'));
      await (await caches.open(name)).put(url,window.evictedForTest);delete window.evictedForTest;
    },evictionTarget);
    await check.focus();await check.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('Все файлы основного показа на месте.'));
    assert.equal(await page.evaluate(()=>document.activeElement.id),'offlineCheck');
    console.log('Offline readiness: fresh cache, complete core, simulated missing member and recovery at 320px, without network');
    // The static bilingual exhibit and its optional silent clip must actually
    // work when the browser has network disabled, not just exist in the manifest.
    const english=await page.goto(base+'en.html');
    assert(english.fromServiceWorker(),'English overview must open offline');
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await page.locator('.grid img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth),'English overview fits 320px');
    const printable=page.locator('a[href="./downloads/mobot-five-views-a4.pdf"][download]');
    assert(await printable.isVisible(),'Printable five-view PDF must be reachable at 320px');
    const pdf=await printable.evaluate(async link=>{
      const response=await fetch(link.href);
      const bytes=new Uint8Array(await response.arrayBuffer());
      return {status:response.status,header:String.fromCharCode(...bytes.slice(0,5)),size:bytes.length};
    });
    assert.deepEqual(pdf,{status:200,header:'%PDF-',size:1579220});
    console.log('Printable five-view PDF is available offline and fits mobile entry');
    const englishFilm=page.locator('#exhibit-video video');
    await englishFilm.waitFor({state:'visible'});
    assert.equal(await englishFilm.getAttribute('preload'),'none');
    assert.equal(await englishFilm.getAttribute('autoplay'),null);
    assert.equal(await englishFilm.getAttribute('aria-describedby'),'exhibit-video-description');
    assert(await page.locator('#exhibit-video .actions a[download]').isVisible());
    const englishMedia=await englishFilm.evaluate(v=>{
      const box=v.getBoundingClientRect();
      return {width:box.width,height:box.height,canPlay:!!v.canPlayType('video/mp4; codecs="avc1.640028"')};
    });
    assert(englishMedia.width>0&&Math.abs(englishMedia.width/englishMedia.height-16/9)<.03);
    const englishRange=await englishFilm.evaluate(async v=>{
      const source=v.querySelector('source').src;
      const part=await fetch(source,{headers:{Range:'bytes=0-11'}});
      const bytes=new Uint8Array(await part.arrayBuffer());
      const poster=new Image();poster.src=v.poster;await poster.decode();
      return {source,poster:poster.src,posterWidth:poster.naturalWidth,status:part.status,range:part.headers.get('Content-Range'),bytes:bytes.length,header:String.fromCharCode(...bytes.slice(4,8))};
    });
    assert(englishRange.source.endsWith('/downloads/mobot-exhibit-v31-v44-en-12s.mp4'));
    assert(englishRange.poster.endsWith('/media/share/mobot-exhibit-v31-v44-en-poster.jpg'));
    assert.equal(englishRange.posterWidth,1280);
    assert.equal(englishRange.status,206);
    assert.equal(englishRange.range,'bytes 0-11/861145');
    assert.equal(englishRange.bytes,12);
    assert.equal(englishRange.header,'ftyp');
    if(englishMedia.canPlay){
      await englishFilm.evaluate(v=>{v.muted=true;v.preload='auto';v.load();});
      await page.waitForFunction(()=>document.querySelector('#exhibit-video video').readyState>=1,undefined,{timeout:12000});
      assert.equal(await englishFilm.evaluate(v=>v.duration),12);
      await englishFilm.evaluate(v=>{v.currentTime=8;});
      await page.waitForFunction(()=>{const v=document.querySelector('#exhibit-video video');return !v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-8)<.25;},undefined,{timeout:12000});
      assert.equal(await englishFilm.evaluate(v=>v.videoWidth),1920);
      assert.equal(await englishFilm.evaluate(v=>v.videoHeight),1080);
      console.log('English overview: localized silent film decoded and sought to 8s offline');
    }
    const englishCompare=await page.goto(base+'downloads/mobot-compare-offline-en.html');
    assert(englishCompare.fromServiceWorker(),'English self-contained comparison must open offline');
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    for(const view of ['iso','side','opposite','front','top']){
      await page.locator('label[for="'+view+'"]').click();
      assert(await page.locator('input#'+view).isChecked());
      assert.equal(await page.locator('.view:visible').count(),1);
      const pair=page.locator('.view.'+view+' img');
      assert.equal(await pair.count(),2);
      await pair.evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
      assert(await pair.evaluateAll(images=>images.every(img=>img.naturalWidth===1160&&img.naturalHeight===870)));
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth),'English comparison fits 320px');
    }
    console.log('English static comparison: all five views and ten embedded images work offline at 320px');
    for(const suffix of ['mobot-compare-offline-en.html','mobot-compare-offline.html']){
      const response=await page.goto(base+'downloads/'+suffix);
      assert(response.fromServiceWorker(),'Text alternative must work offline');
      const text=page.locator('#text-compare');
      const summary=text.locator('summary');
      await summary.focus();
      await summary.press('Enter');
      assert(await text.evaluate(d=>d.open),'Text alternative opens from keyboard');
      assert.equal(await text.locator('li:visible').count(),5);
      assert.equal(await text.locator('li strong:visible').count(),10);
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth),'Text alternative fits 320px');
      await summary.press('Enter');
      assert(!(await text.evaluate(d=>d.open)));
    }
    console.log('RU and EN five-view text alternatives: keyboard, offline, 320px');
    const residual=await page.goto(base+'likeness.html#point-residuals');
    assert(residual.fromServiceWorker(),'Ranked visual observations must load offline');
    await page.locator('#point-residuals').waitFor({state:'visible'});
    await page.locator('#robot-1986 .switch').waitFor({state:'visible'});
    assert.equal(await page.locator('.rating-fallback').count(),0,'Interactive comparison must replace static fallback');
    for(const id of ['robot-1986','robot-1987','cameras'])assert.equal(await page.locator('#'+id).count(),1);
    assert(await page.locator('#point-metrics').evaluate(d=>d.open));
    assert.equal(await page.locator('[data-residual-group]').count(),4);
    assert.equal(await page.locator('[data-observation]:visible').count(),18);
    assert.match(await page.locator('[data-observation="profile-1986-07"]').innerText(),/25,96.*25,96/s);
    assert.match(await page.locator('[data-observation="front-centres-1987-02"]').innerText(),/6,32.*6,32/s);
    assert(await page.locator('.residual-card').evaluateAll(cards=>cards.every(c=>c.getBoundingClientRect().left>=0&&c.getBoundingClientRect().right<=innerWidth+1)),'Residual cards fit 320px without clipping');
    assert(await page.locator('.residual-values .numbers').evaluateAll(labels=>labels.every(l=>l.getBoundingClientRect().right<=innerWidth+1)),'Exact values fit the mobile viewport');
    const observationCSV=await page.locator('a[href="./data/visual-points-199-200.csv"]').first().evaluate(async a=>{
      const r=await fetch(a.href);return {status:r.status,size:(await r.arrayBuffer()).byteLength};
    });
    assert.deepEqual(observationCSV,{status:200,size:8654});
    await page.locator('[data-residual-group="front-heights-1987"] a').click();
    await page.waitForFunction(()=>location.hash==='#cameras'&&document.getElementById('cameras').open);
    console.log('Ranked observation chart opens by direct link and navigates to source, all 18 labels and CSV fit 320px offline');

    const scoresResponse=await page.goto(base+'variants-audit.html#score-explorer');
    assert(scoresResponse.fromServiceWorker(),'The score explorer opens offline');
    const scoreExplorer=page.locator('#score-explorer');
    await page.waitForFunction(()=>document.getElementById('score-explorer').open);
    assert.equal(await scoreExplorer.locator('.se-row:visible').count(),23);
    assert(await scoreExplorer.locator('.se-row:visible').evaluateAll(cards=>cards.every(c=>c.getBoundingClientRect().left>=0&&c.getBoundingClientRect().right<=innerWidth+1)),'Score rows fit 320px');
    await scoreExplorer.locator('#se-year').selectOption('1986');
    assert.equal(await scoreExplorer.locator('.se-row:visible').count(),11);
    await scoreExplorer.locator('#se-band').selectOption('unknown');
    assert.equal(await scoreExplorer.locator('.se-row:visible').count(),4);
    await scoreExplorer.locator('#se-query').fill('освещения');
    assert.equal(await scoreExplorer.locator('.se-row:visible').count(),1);
    const selectedPath=await scoreExplorer.locator('#se-link-field').inputValue();
    const selectedURL=new URL(selectedPath);
    assert.equal(selectedURL.searchParams.get('scoreYear'),'1986');
    assert.equal(selectedURL.searchParams.get('scoreBand'),'unknown');
    assert.equal(selectedURL.searchParams.get('scoreQ'),'освещения');
    const downloadedCSV=page.waitForEvent('download');
    await scoreExplorer.locator('#se-export').click();
    const exportFile=await downloadedCSV;
    assert.equal(exportFile.suggestedFilename(),'mobot-historical-audit-selection-1.csv');
    const csvBytes=await require('node:fs/promises').readFile(await exportFile.path());
    assert.deepEqual([...csvBytes.subarray(0,3)],[239,187,191]);
    const csvRows=csvBytes.toString('utf8').trim().split(/\r?\n/);
    assert.equal(csvRows.length,2);
    assert.match(csvRows[1],/^1986;v29a;61;.*;н\/о;н\/о;н\/о;н\/о$/);
    const sheetDownload=page.waitForEvent('download');
    await scoreExplorer.locator('#se-sheet').click();
    const sheetFile=await sheetDownload;
    assert.equal(sheetFile.suggestedFilename(),'mobot-expert-review-1.html');
    const sheetText=await require('node:fs/promises').readFile(await sheetFile.path(),'utf8');
    const sheetCheck=await page.evaluate(text=>{
      const doc=new DOMParser().parseFromString(text,'text/html');
      const tr=doc.querySelector('tbody tr');
      return {rows:doc.querySelectorAll('tbody tr').length,year:tr.dataset.year,row:tr.dataset.row,scores:[...tr.querySelectorAll('.num')].map(td=>td.textContent),notes:!!tr.querySelector('.notes'),remoteResources:doc.querySelectorAll('script,img,iframe,link').length};
    },sheetText);
    assert.deepEqual(sheetCheck,{rows:1,year:'1986',row:'61',scores:['н/о','н/о','н/о','н/о'],notes:true,remoteResources:0});
    assert(sheetText.includes('@page{size:A4 landscape'));
    // Print the same downloaded artifact in an offline browser, not a separate layout.
    // browser.newPage owns a single-page context. Use an independent
    // offline context so the downloaded HTML is tested without the site's cache.
    const reviewContext=await browser.newContext({offline:true,viewport:{width:1122,height:794}});
    try{
      const review=await reviewContext.newPage();
      await review.setContent(sheetText);
      await review.emulateMedia({media:'print'});
      const reviewLayout=await review.locator('table').evaluate(el=>({width:el.getBoundingClientRect().width,scrollWidth:el.scrollWidth,bodyWidth:document.body.clientWidth,cols:[...el.querySelectorAll('thead th')].map(t=>t.getBoundingClientRect().width)}));
      assert(reviewLayout.width<=reviewLayout.bodyWidth+1&&reviewLayout.scrollWidth<=reviewLayout.width+1&&reviewLayout.cols.every(w=>w>30));
      await require('node:fs/promises').mkdir('test-results/mobot-brand',{recursive:true});
      const paper=await review.pdf({path:'test-results/mobot-brand/expert-review-one-row.pdf',preferCSSPageSize:true,printBackground:true});
      assert(paper.length>1000&&paper.subarray(0,4).toString()==='%PDF');
      await review.screenshot({path:'test-results/mobot-brand/expert-review-one-row.png',fullPage:true});
    }finally{await reviewContext.close();}
    console.log('Expert review sheet: downloadable, printable A4 offline, exact filtered row and blank notes');
    const filteredResponse=await page.goto(selectedPath);
    assert(filteredResponse?.fromServiceWorker(),'A shared selection opens without network');
    await page.waitForFunction(()=>document.getElementById('score-explorer').open);
    assert.equal(await scoreExplorer.locator('.se-row:visible').count(),1);
    assert.equal(await scoreExplorer.locator('#se-query').inputValue(),'освещения');
    assert(await scoreExplorer.locator('.se-actions button').evaluateAll(buttons=>buttons.every(b=>b.getBoundingClientRect().right<=innerWidth+1)),'Share and export controls fit 320px');
    console.log('Archive scores: filtered CSV download and shared URL restore the one exact record offline');
    await scoreExplorer.locator('#se-reset').click();
    assert.equal(await scoreExplorer.locator('.se-row:visible').count(),127);
    assert.equal(await scoreExplorer.locator('#se-query').evaluate(e=>e===document.activeElement),true);
    console.log('Archive scores: 127 baseline records, 23 priority rows, model filter, text search and clear at 320px offline');

    // Both destinations are fragments in the same archive document. Playwright
    // returns null for a same-document navigation, not a network response.
    await page.goto(base+'variants-audit.html#source-provenance-register');
    const provenance=page.locator('#source-provenance-register');
    await page.waitForFunction(()=>location.hash==='#source-provenance-register'&&document.getElementById('source-provenance-register').open);
    // Reload the deep link to prove the actual document is served offline.
    const registerResponse=await page.reload();
    assert(registerResponse?.fromServiceWorker(),'The provenance register deep link must reload offline');
    await page.waitForFunction(()=>location.hash==='#source-provenance-register'&&document.getElementById('source-provenance-register').open);
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),24);
    assert(await provenance.locator('[data-source-group]').evaluateAll(cards=>cards.every(c=>c.getBoundingClientRect().left>=0&&c.getBoundingClientRect().right<=innerWidth+1)),'Provenance cards fit 320px without clipping');
    const provenanceCSV=await provenance.locator('a.sp-csv').evaluate(async a=>{
      const r=await fetch(a.href);
      const table=await r.text();
      return {status:r.status,lines:table.trim().split(/\r?\n/).length,header:table.startsWith('Код записи;'),historic:table.includes('H01;'),animation:table.includes('A01;'),excluded:table.includes('X01;')&&table.includes('X02;')&&table.includes('X03;')&&table.includes('06:10 и 06:19'),bibliography:table.includes('B01;')&&table.includes('2003692744')&&table.includes('43622199'),lead:table.includes('B02;')&&table.includes('Ахламов')&&table.includes('сам снимок не просмотрен'),kuzin:table.includes('H05;')&&table.includes('ОХАД 1-60933')&&table.includes('79 изображений')};
    });
    assert.deepEqual(provenanceCSV,{status:200,lines:25,header:true,historic:true,animation:true,excluded:true,bibliography:true,lead:true,kuzin:true});
    assert.match(await provenance.locator('#source-H01').innerText(),/02\.06\.1987.*19\.06\.1987/s);
    assert.match(await provenance.locator('#source-H01').innerText(),/не к двум независимым свидетельствам/);
    assert.match(await provenance.locator('#source-H01').innerText(),/скан требует входа/);
    assert.equal(await provenance.locator('#source-H01 img').count(),0);
    await provenance.locator('#sp-query').fill('Вечерняя Москва 02.06.1987');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),1);
    assert.equal(await provenance.locator('#source-H01:visible').count(),1);
    await provenance.locator('#sp-clear').click();
    const revisedCSV=await provenance.locator('a.sp-csv').evaluate(async a=>({name:new URL(a.href).pathname.split('/').pop(),text:await (await fetch(a.href)).text()}));
    assert.equal(revisedCSV.name,'source-provenance-20270101-r10.csv');
    assert.match(revisedCSV.text,/^H01;.*02\.06\.1987.*19\.06\.1987.*одна корреспонденция/m);
    console.log('TASS report: earlier Moscow date, single evidence family, limitations and revised CSV at 320px offline');
    // All categories and exact search terms are evaluated against the original evidence cards.
    await provenance.locator('#sp-family').selectOption('M');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),9);
    await provenance.locator('#sp-query').fill('2021');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),3);
    await provenance.locator('#sp-query').fill('ЦФт-006441 28.11.2015');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),1);
    assert.equal(await provenance.locator('#source-M09:visible').count(),1);
    assert.match(await provenance.locator('#source-M09').innerText(),/Новых баллов не начислено/);
    assert.match(revisedCSV.text,/^M09;.*ЦФт-006441.*28.11.2015/m);
    await provenance.locator('#sp-clear').click();
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),24);
    await provenance.locator('#sp-family').selectOption('B');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),3);
    await provenance.locator('#sp-query').fill('БАБАНИН 10.12.1986');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),1);
    assert.equal(await provenance.locator('#babanin-1986-visit:visible').count(),1);
    await provenance.locator('#babanin-1986-visit a[href="./history.html#dec1986"]').click();
    await page.waitForURL('**/history.html#dec1986');
    assert.match(await page.locator('#dec1986').innerText(),/10 декабря 1986/);
    assert.match(await page.locator('#dec1986').innerText(),/нет снимка машины/);
    assert.match(await page.locator('#tass1987').innerText(),/2 и 19 июня 1987/);
    assert.match(await page.locator('#tass1987').innerText(),/Полные сканы не просмотрены/);
    assert.equal(await page.locator('.timeline li:visible').count(),8);
    assert.match(await page.locator('#museum2011').innerText(),/Весна 2011.*не акт реставрации отдельной машины/s);
    assert.match(await page.locator('#museum2011').innerText(),/его заводской цвет не установлены/);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Timeline fits 320px offline');
    await page.locator('nav a[hreflang="en"]').click();
    await page.waitForURL('**/history-en.html');
    assert.match(await page.locator('#dec1986').innerText(),/10 December 1986/);
    assert.match(await page.locator('#tass1987').innerText(),/2 and 19 June 1987/);
    assert.match(await page.locator('#tass1987').innerText(),/not independent witnesses/);
    assert.equal(await page.locator('.timeline li:visible').count(),8);
    assert.match(await page.locator('#museum2011').innerText(),/Spring 2011.*not an individual restoration log/s);
    assert.match(await page.locator('#museum2011').innerText(),/its factory colour remain unverified/);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'English timeline fits 320px offline');
    await page.locator('nav a[href="./archive-search-en.html"]').click();
    await page.waitForURL('**/archive-search-en.html');
    assert.equal(await page.locator('.routes .route:visible').count(),8);
    assert.equal(await page.locator('a[href="./en.html"]').count(),1);

    await page.goto(base+'variants-audit.html#babanin-1986-visit');
    await page.waitForFunction(()=>document.querySelector('#source-provenance-register').open&&!document.querySelector('#babanin-1986-visit').hidden);
    console.log('Historical timeline: B03 date and source, RU and EN 8 events, 320px offline, direct return');
    await provenance.locator('#sp-family').selectOption('H');
    await provenance.locator('#sp-query').fill('КУЗИН 60933');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),1);
    assert.equal(await provenance.locator('#kuzin-photo-60933:visible').count(),1);
    const provenanceSelection=await provenance.locator('#sp-share').evaluate(a=>a.href);
    const selectionResponse=await page.goto(provenanceSelection);
    assert(selectionResponse?.fromServiceWorker(),'Filtered source links restore offline');
    await page.waitForFunction(()=>document.querySelector('#source-provenance-register').open&&document.querySelector('#sp-count').textContent.includes('Показано 1 из 24'));
    assert.equal(await provenance.locator('#sp-family').inputValue(),'H');
    assert.equal(await provenance.locator('#sp-query').inputValue(),'КУЗИН 60933');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),1);
    await provenance.locator('#sp-query').fill('нет-совпадений-xyz');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),0);
    assert.match(await provenance.locator('#sp-count').innerText(),/Нет совпадений/);
    await page.goto(base+'variants-audit.html?sourceFamily=B#kuzin-photo-60933');
    await page.waitForFunction(()=>document.querySelector('#source-provenance-register').open&&!document.querySelector('#kuzin-photo-60933').hidden);
    assert.equal(await provenance.locator('#sp-family').inputValue(),'all');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),24);
    assert(await provenance.locator('#sp-filters :is(input,select,button,a)').evaluateAll(items=>items.every(e=>e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth+1)),'Source filter controls fit 320px'); 
    await provenance.locator('#sp-query').fill('Кузин');
    await provenance.locator('#sp-clear').click();
    assert.equal(await provenance.locator('#sp-query').evaluate(e=>e===document.activeElement),true);
    console.log('Source provenance filters: six evidence families, search, reset, shared offline URL and existing card anchors at 320px');
    await provenance.locator('summary').focus();
    await provenance.locator('summary').press('Enter');
    assert(!(await provenance.evaluate(d=>d.open)));
    await provenance.locator('summary').press('Enter');
    assert(await provenance.evaluate(d=>d.open));
    await page.goto(base+'variants-audit.html#batanov-1999-proceedings');
    await page.waitForFunction(()=>location.hash==='#batanov-1999-proceedings'&&document.querySelector('#source-provenance-register').open);
    assert.match(await page.locator('#batanov-1999-proceedings').innerText(),/9780894486470/);
    await page.goto(base+'variants-audit.html#excluded-kaibysheva');
    await page.waitForFunction(()=>location.hash==='#excluded-kaibysheva'&&document.querySelector('#source-provenance-register').open);
    assert.match(await page.locator('#excluded-kaibysheva').innerText(),/31 изображение/);
    await page.goto(base+'variants-audit.html#akhlamov-1986-photo');
    await page.waitForFunction(()=>location.hash==='#akhlamov-1986-photo'&&document.querySelector('#source-provenance-register').open);
    assert.match(await page.locator('#akhlamov-1986-photo').innerText(),/Сам снимок не просмотрен/);
    await page.goto(base+'variants-audit.html#excluded-bell-film');
    await page.waitForFunction(()=>location.hash==='#excluded-bell-film'&&document.querySelector('#source-provenance-register').open);
    assert.match(await page.locator('#excluded-bell-film').innerText(),/06:10 и 06:19/);
    assert.match(await page.locator('#excluded-bell-film').innerText(),/СТР-1/);
    await page.goto(base+'variants-audit.html#kuzin-photo-60933');
    await page.waitForFunction(()=>location.hash==='#kuzin-photo-60933'&&document.querySelector('#source-provenance-register').open);
    assert.match(await page.locator('#kuzin-photo-60933').innerText(),/ОХАД 1-60933/);
    assert.match(await page.locator('#kuzin-photo-60933').innerText(),/Пока не включён в расчёт баллов/);
    assert.equal(await page.locator('#kuzin-photo-60933 img').count(),0);
    console.log('Provenance register: 24 records, archival Kuzin photo with original link and limitations, CSV and keyboard, 320px offline');
    await page.goto(base+'variants-audit.html#akhlamov-legasov-photo');
    await page.waitForFunction(()=>document.querySelector('#source-provenance-register').open&&!document.querySelector('#akhlamov-legasov-photo').hidden);
    const h06=page.locator('#akhlamov-legasov-photo');
    assert.match(await h06.innerText(),/790 × 667/);
    assert.match(await h06.innerText(),/вероятен Ч-ХВ-2/);
    assert.match(await h06.innerText(),/не означает независимый сеанс/);
    assert.equal(await h06.locator('img,video,iframe').count(),0);
    await provenance.locator('#sp-family').selectOption('H');
    await provenance.locator('#sp-query').fill('Ахламов i_014');
    assert.equal(await provenance.locator('[data-source-group]:visible').count(),1);
    assert(await h06.isVisible());
    await page.goto(base+'variants-audit.html#kuzin-photo-60933');
    await page.waitForFunction(()=>!document.querySelector('#kuzin-photo-60933').hidden);
    console.log('H06 book photo provenance: distinct view, source limitations, search and direct link offline; no copied image');
    await page.locator('#kuzin-photo-60933 a[href="./kuzin-review.html"]').click();
    await page.waitForURL('**/kuzin-review.html');
    assert.equal(await page.locator('[data-observation]:visible').count(),6);
    assert.equal(await page.locator('img').count(),1);
    await page.waitForFunction(()=>document.querySelector('img').complete&&document.querySelector('img').naturalWidth===866);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'H05 review fits 320px');
    assert.match(await page.locator('.notice').innerText(),/сохранить v44 без изменений/);
    await page.locator('a.back').click();
    await page.waitForFunction(()=>location.hash==='#kuzin-photo-60933'&&document.querySelector('#source-provenance-register').open);
    console.log('H05 review: six observations, model-only render, scope limitations, re-entry and 320px offline');
    // The research queue is a static projection of the old assessment, not
    // a new evaluation. Reach it from the archive while completely offline.
    await page.goto(base+'variants-audit.html#score-explorer');
    await page.waitForFunction(()=>document.querySelector('#score-explorer').open);
    await page.locator('#score-explorer a[href="./evidence-gaps.html"]').click();
    await page.waitForURL('**/evidence-gaps.html');
    assert.equal(await page.locator('article.card:visible').count(),14);
    assert.equal(await page.locator('article.card li[data-row]:visible').count(),23);
    assert.equal(await page.locator('article.card li[data-score="н/о"]:visible').count(),7);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Research queue fits 320px');
    assert(await page.locator('article.card').evaluateAll(cards=>cards.every(c=>c.getBoundingClientRect().right<=innerWidth+1)),'All research cards fit');
    const evidence=page.locator('article.card .evidence').first();
    await evidence.locator('summary').press('Enter');
    assert(await evidence.evaluate(d=>d.open),'Keyboard evidence disclosure');
    await evidence.locator('summary').press('Enter');
    assert(!(await evidence.evaluate(d=>d.open)));
    const paper=await page.pdf({path:'test-results/mobot-brand/evidence-gaps-print.pdf',preferCSSPageSize:true,printBackground:true});
    assert(paper.length>1000&&paper.subarray(0,4).toString()==='%PDF');
    await page.locator('nav a[href="./archive-search.html"]').click();
    await page.waitForURL('**/archive-search.html');
    assert.equal(await page.locator('.routes .route:visible').count(),8);
    assert.match(await page.locator('#archive-h05').innerText(),/ОХАД 1-60933/);
    assert.match(await page.locator('#archive-rsl').innerText(),/Ц\/421/);
    assert.match(await page.locator('#archive-b02').innerText(),/Книжная репродукция H06 просмотрена/);
    assert.equal(await page.locator('#archive-b02 a[href="./variants-audit.html#akhlamov-legasov-photo"]').count(),1);
    assert.equal(await page.locator('.checked li:visible').count(),24);
    assert.match(await page.locator('#checked-1996').innerText(),/все 33 страницы/);
    assert.match(await page.locator('#checked-sus1997').innerText(),/с. 258–273/);
    assert.match(await page.locator('#archive-b03').innerText(),/Наличие подшивок нужных годов/);
    assert.match(await page.locator('#archive-b02').innerText(),/точный печатный лист H06 не установлен/);
    assert.match(await page.locator('#archive-atom').innerText(),/Чернобыль\. Архив/);
    assert.match(await page.locator('#archive-atom').innerText(),/Открытой описи кадров не найдено/);
    assert.match(await page.locator('#archive-tass').innerText(),/18220076.*показывает другую машину/s);
    assert.match(await page.locator('#checked-tass2026').innerText(),/67 растровых файлов/);
    assert.match(await page.locator('#checked-cdaea').innerText(),/ЦФт-006441.*28.11.2015/s);
    assert.match(await page.locator('#checked-cinema').innerText(),/113 и 61.*сами фильмы не просмотрены/s);
    assert.match(await page.locator('#archive-novosibirsk').innerText(),/№ 405.*Полный фильм не просмотрен/s);
    assert.match(await page.locator('#archive-novosibirsk').innerText(),/300–600 dpi.*400\/500\/700.*заявка не отправлялась/s);
    assert.match(await page.locator('#checked-nsk-panels').innerText(),/все 18 доступных планшетов.*не считать два размещения независимыми/s);
    assert.equal(await page.locator('.route img,.checked img').count(),0);
    assert(await page.locator('.route').evaluateAll(cards=>cards.every(c=>c.getBoundingClientRect().right<=innerWidth+1)),'All archive route cards fit 320px');

    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Archive search fits 320px offline');

    // Native offline archive review filters. Keep all anchor targets and print content accessible.
    for(const width of [320,1280]){
      await page.setViewportSize({width,height:900});
      for(const file of ['archive-search.html','archive-search-en.html']){
        await page.goto(base+file+'#reviewed-collections');
        const visible=page.locator('.checked>ul>li:visible');
        await page.locator('#review-all').check();
        assert.equal(await visible.count(),24);
        for(const [kind,count] of [['images',10],['partial',13],['metadata',1],['all',24]]){
          await page.locator('#review-'+kind).check();
          assert.equal(await visible.count(),count,file+' '+kind);
          if(kind!=='all')assert.equal(await page.locator('.checked>ul>li[data-review="'+kind+'"]:visible').count(),count);
          assert.equal(await page.locator('.routes .route:visible').count(),8);
          assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Archive filter fits '+width+' '+file);
          assert(await page.locator('.review-option').evaluateAll(labels=>labels.every(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+1;})),'Accessible radio targets fit '+width);
        }
        await page.locator('#review-metadata').check();
        if(!(await page.locator('#jump-checked').evaluate(d=>d.open)))await page.locator('#jump-checked summary').click();
        await page.locator('#jump-checked a[href="#checked-iaea"]').click();
        await page.waitForFunction(()=>location.hash==='#checked-iaea');
        assert(await page.locator('#checked-iaea').isVisible(),'Direct links override a different filter');
        assert.equal(await visible.count(),2,'Selected category plus linked card');
        await page.emulateMedia({media:'print'});
        assert.equal(await visible.count(),24,'Print includes all archive records');
        assert(!(await page.locator('.review-filter').isVisible()));
        assert(!(await page.locator('.review-scope').first().isVisible()));
        await page.emulateMedia({media:'screen'});
        await page.locator('#review-all').check();
      }
    }
    await page.setViewportSize({width:320,height:800});
    await page.goto(base+'archive-search.html');
    await page.locator('#review-all').check();
    if(await page.locator('#jump-checked').evaluate(d=>d.open))await page.locator('#jump-checked summary').click();
    console.log('Archive review filters: 24 total, 10 images/pages, 13 partial, 1 metadata; RU/EN 320/1280px offline, target override, all records printed');

    // The short evidence brief is a shareable hash view, not another model release.
    await page.locator('.hero .actions a[href="#source-brief"]').click();
    await page.waitForFunction(()=>location.hash==='#source-brief');
    for(const [language,warning,other] of [['ru',/Это не метрологическая точность/,'archive-search-en.html'],['en',/not metrological accuracy/,'archive-search.html']]){
      assert.equal(await page.locator('html').getAttribute('lang'),language);
      assert.equal(await page.locator('#source-brief:target').count(),1);
      assert.equal(await page.locator('#source-brief .brief-stat:visible').count(),4);
      assert.equal(await page.locator('#source-brief .brief-evidence li:visible').count(),4);
      assert.match(await page.locator('#source-brief').innerText(),warning);
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Source brief fits mobile '+language);
      assert(await page.locator('.brief-actions > *').evaluateAll(a=>a.every(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+1;})),'Source brief action targets fit mobile '+language);
      await page.emulateMedia({media:'print'});
      assert(await page.locator('#source-brief').isVisible(),'Selected brief is visible in print');
      assert(!(await page.locator('.hero').isVisible()),'Full roadmap header hidden in brief print');
      assert.equal(await page.locator('.routes .route:visible').count(),0);
      assert.equal(await page.locator('.checked li:visible').count(),0);
      assert(!(await page.locator('.brief-actions').isVisible()),'Brief buttons hidden on A4');
      assert(await page.locator('.brief-print-url').isVisible(),'Printed brief retains its source URL');
      const paper=await page.pdf({path:'test-results/mobot-brand/source-brief-'+language+'.pdf',preferCSSPageSize:true,printBackground:true});
      assert(paper.length>1000&&paper.subarray(0,4).toString()==='%PDF');
      assert.equal((paper.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'Exactly one A4 page for '+language);
      await page.emulateMedia({media:'screen'});
      await page.locator('#source-brief .brief-actions a[href="./'+other+'#source-brief"]').click();
      await page.waitForURL('**/'+other+'#source-brief');
    }
    assert.equal(await page.locator('html').getAttribute('lang'),'ru');
    await page.locator('#source-brief .brief-actions a[href="#archive-overview"]').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    console.log('Evidence brief: RU and EN one-page A4 PDFs, four source cards and metrics, exact bilingual anchors, offline 320px');
    // The compact index must navigate to an exact research record even without network.
    assert.equal(await page.locator('#jump-routes a:visible').count(),8);
    assert.equal(await page.locator('#jump-checked a:visible').count(),0);
    await page.locator('#jump-routes a[href="#archive-novosibirsk"]').click();
    await page.waitForFunction(()=>location.hash==='#archive-novosibirsk');
    assert.equal(await page.locator('#archive-novosibirsk:target').count(),1);
    await page.locator('#archive-novosibirsk .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    await page.locator('#jump-checked summary').click();
    assert.equal(await page.locator('#jump-checked a:visible').count(),24);
    await page.locator('#jump-checked a[href="#checked-nsk-panels"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-nsk-panels');
    assert.equal(await page.locator('#checked-nsk-panels:target').count(),1);
    await page.locator('#checked-nsk-panels .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    await page.locator('#jump-checked a[href="#checked-museum2011"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-museum2011');
    assert.match(await page.locator('#checked-museum2011').innerText(),/article-93_21.*надёжно идентифицировать.*нельзя/s);
    await page.locator('#checked-museum2011 .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    await page.locator('#jump-checked a[href="#checked-mamm"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-mamm');
    assert.match(await page.locator('#checked-mamm').innerText(),/8 превью.*16 фото.*не полный каталог/s);
    await page.locator('#checked-mamm .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    await page.locator('#jump-checked a[href="#checked-chnpp"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-chnpp');
    assert.equal(await page.locator('#checked-chnpp:target').count(),1);
    assert.match(await page.locator('#checked-chnpp').innerText(),/те же 14 файлов.*не независимая коллекция/s);
    assert.match(await page.locator('#checked-chnpp').innerText(),/30 просмотренных изображений.*опознаваемых Ч-ХВ или Ч-ХВ-2 нет/s);
    await page.locator('#checked-chnpp .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    await page.locator('#jump-checked a[href="#checked-rgakfd"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-rgakfd');
    assert.match(await page.locator('#checked-rgakfd').innerText(),/14 фотодокументов.*аннотации всех 14 карточек/s);
    await page.locator('#checked-rgakfd .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    await page.locator('#jump-checked a[href="#checked-csdf"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-csdf');
    assert.match(await page.locator('#checked-csdf').innerText(),/23 файлов.*2 пары идентичных по SHA-256/s);
    await page.locator('#checked-csdf .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    assert.equal(await page.locator('.review-lang:visible').count(),24);
    assert(await page.locator('.review-lang').evaluateAll(a=>a.every(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+1;})),'Review language links fit 320px');
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Expanded bilingual research index fits 320px');
    await page.locator('#jump-checked summary').click();
    assert.equal(await page.locator('#jump-checked a:visible').count(),0);
    await page.emulateMedia({media:'print'});
    assert(!(await page.locator('.jump-nav').isVisible()),'Skip screen-only index in printed evidence');
    assert(!(await page.locator('#source-brief').isVisible()),'Full archive print excludes the separate brief');
    assert.equal(await page.locator('.review-lang:visible').count(),0);
    assert.equal(await page.locator('.route:visible').count(),8);
    assert.equal(await page.locator('.checked li:visible').count(),24);
    await page.emulateMedia({media:'screen'});
    const sourcePaper=await page.pdf({path:'test-results/mobot-brand/archive-search-print.pdf',preferCSSPageSize:true,printBackground:true});
    assert(sourcePaper.length>1000&&sourcePaper.subarray(0,4).toString()==='%PDF');
    await page.locator('#archive-novosibirsk .route-lang').click();
    await page.waitForURL('**/archive-search-en.html#archive-novosibirsk');
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    assert.equal(await page.locator('.routes .route:visible').count(),8);
    assert.equal(await page.locator('.checked li:visible').count(),24);
    assert.match(await page.locator('#archive-atom').innerText(),/No open image inventory was located/);
    assert.match(await page.locator('#archive-tass').innerText(),/18220076.*depicts a different machine/s);
    assert.match(await page.locator('#checked-cdaea').innerText(),/All 40 captions were reviewed.*28 November 2015/s);
    assert.match(await page.locator('#checked-cinema').innerText(),/113 and 61.*films themselves were not viewed/s);
    assert.match(await page.locator('#archive-novosibirsk').innerText(),/no. 405.*The full film has not been inspected/s);
    assert.match(await page.locator('#archive-novosibirsk').innerText(),/300–600 dpi.*400\/500\/700.*no application was sent/s);
    assert.match(await page.locator('#checked-nsk-panels').innerText(),/all 18 accessible exhibition panels.*not count the two publications as independent exposures/s);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'English archival roadmap fits 320px offline');
    assert(await page.locator('.route').evaluateAll(cards=>cards.every(c=>c.getBoundingClientRect().right<=innerWidth+1)),'English route cards fit');
    await page.locator('#archive-novosibirsk .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    assert.equal(await page.locator('#jump-routes a:visible').count(),8);
    await page.locator('#jump-checked summary').click();
    assert.equal(await page.locator('#jump-checked a:visible').count(),24);
    await page.locator('#jump-checked a[href="#checked-iaea"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-iaea');
    await page.locator('#checked-iaea .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    await page.locator('#jump-checked a[href="#checked-chnpp"]').click();
    await page.waitForFunction(()=>location.hash==='#checked-chnpp');
    assert.match(await page.locator('#checked-chnpp').innerText(),/same 14 files, not an independent collection/);
    assert.match(await page.locator('#checked-chnpp').innerText(),/Neither Ch-KhV nor Ch-KhV-2 is recognisable in the 30 inspected images/);
    await page.locator('#checked-chnpp .jump-return').click();
    await page.waitForFunction(()=>location.hash==='#archive-overview');
    for(const size of [{width:320,height:800},{width:1280,height:720}]){
      await page.setViewportSize(size);
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Expanded English index fits '+size.width);
      assert(await page.locator('.jump-nav a:visible').evaluateAll(a=>a.every(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth+1;})),'All 32 targets have comfortable hit areas at '+size.width);
    }
    await page.setViewportSize({width:320,height:800});
    await page.locator('#jump-checked summary').click();
    console.log('Archive index: 32 exact targets, collapsible reviewed list, return links, no horizontal overflow, 320/1280px offline and print');
    const englishPaper=await page.pdf({path:'test-results/mobot-brand/archive-search-en-print.pdf',preferCSSPageSize:true,printBackground:true});
    assert(englishPaper.length>1000&&englishPaper.subarray(0,4).toString()==='%PDF');
    await page.locator('#archive-novosibirsk .route-lang').click();
    await page.waitForURL('**/archive-search.html#archive-novosibirsk');
    assert.equal(await page.locator('html').getAttribute('lang'),'ru');
    console.log('Bilingual archive roadmap: eight same-ID cards, English print and exact language return at 320px offline');
    await page.locator('#checked-rgakfd .review-lang').click();
    await page.waitForURL('**/archive-search-en.html#checked-rgakfd');
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    assert.equal(await page.locator('#checked-rgakfd:target').count(),1);
    assert.match(await page.locator('#checked-rgakfd').innerText(),/all 14 captions on two pages reviewed/);
    assert.match(await page.locator('#checked-csdf').innerText(),/two pairs are byte-identical by SHA-256/);
    assert.equal(await page.locator('.review-lang:visible').count(),24);
    await page.locator('#checked-csdf .review-lang').click();
    await page.waitForURL('**/archive-search.html#checked-csdf');
    assert.equal(await page.locator('html').getAttribute('lang'),'ru');
    assert.equal(await page.locator('#checked-csdf:target').count(),1);
    await page.locator('#checked-unian .review-lang').click();
    await page.waitForURL('**/archive-search-en.html#checked-unian');
    assert.equal(await page.locator('#checked-unian:target').count(),1);
    assert.match(await page.locator('#checked-unian').innerText(),/157 cards.*55 files with 54 distinct SHA-256/s);
    assert.match(await page.locator('#archive-rsl').innerText(),/IZO 142\/4.354.*album pages have not been inspected/s);
    await page.locator('#checked-unian .review-lang').click();
    await page.waitForURL('**/archive-search.html#checked-unian');
    assert.equal(await page.locator('#checked-unian:target').count(),1);
    assert.match(await page.locator('#checked-unian').innerText(),/157 загруженных карточек.*55 файлов, 54 разные SHA-256/s);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'UNIAN and RSL records fit 320px');
    console.log('UNIAN: bounded review, 157 captions, 55 thumbnails, exact bilingual anchors and RSL album limitations');
    await page.locator('#checked-strannik .review-lang').click();
    await page.waitForURL('**/archive-search-en.html#checked-strannik');
    assert.equal(await page.locator('#checked-strannik:target').count(),1);
    assert.match(await page.locator('#checked-strannik').innerText(),/47 inspected files: 44 representations of 17 scenes from 1986, one collage and two later photographs/);
    await page.locator('#checked-strannik .review-lang').click();
    await page.waitForURL('**/archive-search.html#checked-strannik');
    assert.equal(await page.locator('#checked-strannik:target').count(),1);
    assert.match(await page.locator('#checked-strannik').innerText(),/47 рассмотренных файлов.*44 представления 17 сюжетов 1986 года/);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Eyewitness review fits 320px');
    console.log('Strannik: 47 inspected files, 17 distinct 1986 scenes, bilingual archive boundary and exact offline links');
    for(const [id,ru,en] of [
      ['checked-chernov',/42 и 18 миниатюр.*HTTP 406/,/42 and 18 thumbnails.*HTTP 406/],
      ['checked-simakov',/24 разные растровые репродукции.*не 24 независимых кадра/,/24 different raster reproductions.*not 24 independent exposures/],
      ['checked-borovoy',/187 растровых объектов на 144 PDF-страницах/,/187 raster image objects on 144 PDF pages/]
    ]){
      assert.match(await page.locator('#'+id).innerText(),ru);
      await page.locator('#'+id+' .review-lang').click();
      await page.waitForURL('**/archive-search-en.html#'+id);
      assert.equal(await page.locator('#'+id+':target').count(),1);
      assert.match(await page.locator('#'+id).innerText(),en);
      await page.locator('#'+id+' .review-lang').click();
      await page.waitForURL('**/archive-search.html#'+id);
      assert.equal(await page.locator('#'+id+':target').count(),1);
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Record fits 320px '+id);
    }
    console.log('Eyewitness albums and Borovoy: 60 thumbnails, 24 album reproductions, 187 raster objects; exact bilingual offline links');
    assert.match(await page.locator('#archive-rsl').innerText(),/E 16920.*5-85250-195-6/s);
    assert.match(await page.locator('#checked-illesh').innerText(),/177 доступных постраничных сканов.*полный фотоальбом не просмотрен/s);
    await page.locator('#checked-illesh .review-lang').click();
    await page.waitForURL('**/archive-search-en.html#checked-illesh');
    assert.equal(await page.locator('#checked-illesh:target').count(),1);
    assert.match(await page.locator('#checked-illesh').innerText(),/177 accessible page scans.*full photo album was not inspected/s);
    assert.match(await page.locator('#archive-rsl').innerText(),/E 16920.*not Moscow.*5-85250-195-6/s);
    await page.locator('#checked-illesh .review-lang').click();
    await page.waitForURL('**/archive-search.html#checked-illesh');
    assert.equal(await page.locator('#checked-illesh:target').count(),1);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Reportage bibliography fits 320px');
    console.log('Reportage: 177 accessible page scans, five album previews, distinct uninspected editions and exact bilingual offline links');
    for(const [id,ru,en] of [
      ['checked-kyiv-catalog',/139 разных URL.*сверка метаданных, не просмотр 139 фотографий/s,/139 distinct record URLs.*metadata review, not inspection of 139 photographs/s],
      ['checked-cccb',/175 чёрно-белых.*Сам каталог и архивные кадры экспозиции не просмотрены/s,/175 black-and-white.*catalogue itself and the exhibition's archive footage were not inspected/s]
    ]){
      assert.match(await page.locator('#'+id).innerText(),ru);
      await page.locator('#'+id+' .review-lang').click();
      await page.waitForURL('**/archive-search-en.html#'+id);
      assert.equal(await page.locator('#'+id+':target').count(),1);
      assert.match(await page.locator('#'+id).innerText(),en);
      await page.locator('#'+id+' .review-lang').click();
      await page.waitForURL('**/archive-search.html#'+id);
      assert.equal(await page.locator('#'+id+':target').count(),1);
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Museum record fits 320px '+id);
    }
    console.log('Museum catalogues: 139 distinct metadata records, CCCB report and uninspected catalogue, bilingual offline links');
    for(const [id,ru,en] of [
      ['checked-ibiblio',/223 разные ссылки.*28 полученных миниатюр.*193 миниатюры не запрашивались/s,/223 distinct thumbnail links.*28 retrieved previews.*193 other thumbnails were not requested/s],
      ['checked-regional',/свыше 2 000 фотографий.*19 разных файлов.*26 просмотренных изображений/s,/over 2,000 photographs.*19 distinct files.*26 inspected images/s]
    ]){
      await page.goto(base+'archive-search.html#'+id);
      assert.equal(await page.locator('#'+id+':target').count(),1);
      assert.match(await page.locator('#'+id).innerText(),ru);
      await page.locator('#'+id+' .review-lang').click();
      await page.waitForURL('**/archive-search-en.html#'+id);
      assert.match(await page.locator('#'+id).innerText(),en);
      await page.locator('#'+id+' .review-lang').click();
      await page.waitForURL('**/archive-search.html#'+id);
      assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Regional source card fits 320px '+id);
    }
    console.log('Regional archive review: 223 index links, 28 inspected previews, 26 exhibition images; distinct holdings, limited access, bilingual offline');
    console.log('All 24 reviewed records have same-ID RU/EN switches; return links and print hiding verified, 320px offline');


    await page.locator('nav a[href="./archive-duplicates.html"]').click();
    await page.waitForURL('**/archive-duplicates.html');
    assert.equal(await page.locator('tr[data-group]:visible').count(),20);
    assert.equal(await page.locator('tr[data-group]').evaluateAll(rows=>rows.reduce((sum,r)=>sum+Number(r.dataset.count),0)),43);
    assert(await page.locator('html').evaluate(root=>root.scrollWidth<=root.clientWidth+1),'Duplicate review fits 320px offline');
    const duplicateFiles=await page.evaluate(async()=>Promise.all(['archive-frame-groups-20270101.csv','archive-duplicate-review-20270101.csv'].map(async name=>{const response=await fetch('./data/'+name);return {ok:response.ok,lines:(await response.text()).trim().split(/\r?\n/).length};})));
    assert.deepEqual(duplicateFiles,[{ok:true,lines:44},{ok:true,lines:59}]);
    await page.locator('nav a[href="./archive-search.html"]').click();
    await page.waitForURL('**/archive-search.html');
    console.log('Photo duplicate review: 20 groups, 43 records, both CSVs and return at 320px offline');
    await page.locator('nav a[href="./evidence-gaps.html"]').click();
    await page.waitForURL('**/evidence-gaps.html');
    console.log('Archive search: eight leads, twenty-four checked collections, museum and TASS boundaries, print and offline return at 320px');
    await page.locator('article[data-year="1986"] li[data-row="61"] a').click();
    await page.waitForFunction(()=>location.hash==='#score-explorer'&&document.querySelector('#score-explorer').open);
    assert.equal(await page.locator('#score-explorer .se-row:visible').count(),1);
    assert.equal(await page.locator('#score-explorer .se-row:visible').getAttribute('data-row'),'61');
    console.log('Research queue: 14 groups, 23 historical rows, seven unscored, exact row links and A4 print, 320px offline');


    const exhibit=await page.goto(base+'showcase.html#exhibit-video');
    assert(exhibit.fromServiceWorker(),'Showcase must open offline');
    // A presenter must be able to show both reconstructions and the visitor QR
    // together; the older projector layout hid the only QR entirely.
    await page.locator('.screen-entry a[href="#ekran"]').click();
    await page.waitForFunction(()=>location.hash==='#ekran');
    assert.equal(await page.locator('.qr-line svg:visible').count(),1);
    assert.equal(await page.locator('.qr-line a').first().getAttribute('href'),'https://step3dlab.github.io/vr_anapa/mobot-lab/showcase.html');
    assert.equal(await page.locator('.qr-line svg').getAttribute('viewBox'),'0 0 41 41');
    assert.match(await page.locator('.screen-credit').innerText(),/рендеры, а не архивные фото/);
    for(const size of [{width:320,height:800},{width:1280,height:720},{width:1366,height:768}]){
      await page.setViewportSize(size);
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.locator('.screen-qr-label').waitFor({state:'visible'});
      assert.equal(await page.locator('.grid figure img:visible').count(),2);
      const geometry=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s).getBoundingClientRect();
        const qr=rect('.qr-line svg'),header=rect('.sheet'),grid=rect('.grid'),actions=rect('.screen-actions');
        return {width:qr.width,height:qr.height,left:qr.left,right:qr.right,top:qr.top,bottom:qr.bottom,gridTop:grid.top,gridBottom:grid.bottom,actionsBottom:actions.bottom,screenWidth:innerWidth,screenHeight:innerHeight,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,headerRight:header.right};
      });
      assert(!geometry.overflow,'Projector layout must not overflow at '+size.width);
      assert(geometry.width>=111&&Math.abs(geometry.width-geometry.height)<1,'Visitor QR must be square and sufficiently large');
      assert(geometry.left>=0&&geometry.right<=geometry.screenWidth,'Complete QR must fit horizontally');
      if(size.width>700){
        assert(geometry.top>=0&&geometry.bottom<=geometry.screenHeight,'QR must fit in the first projector viewport');
        assert(geometry.bottom<=geometry.gridTop+1,'QR must stay above both models');
        assert(geometry.gridBottom<=geometry.screenHeight&&geometry.actionsBottom<=geometry.screenHeight,'Both reconstructions and primary links must fit without scrolling');
      }
    }
    await page.setViewportSize({width:320,height:800});
    await page.locator('.screen-actions a[href="./showcase.html"]').click();
    await page.waitForFunction(()=>location.hash==='');
    assert(await page.locator('.qr-normal-label').isVisible());
    assert(!(await page.locator('.screen-qr-label').isVisible()));
    assert(!(await page.locator('.screen-actions').isVisible()));
    await page.goto(base+'showcase.html#exhibit-video');
    console.log('Visitor QR: offline screen mode, 320px and both 720p/768p projector viewports; normal view restored');
    const media=await page.evaluate(async()=>{
      const v=document.querySelector('#exhibit-video video'),url=v.querySelector('source').src;
      const part=await fetch(url,{headers:{Range:'bytes=0-11'}});
      const bytes=new Uint8Array(await part.arrayBuffer());
      return {status:part.status,range:part.headers.get('Content-Range'),bytes:bytes.length,header:String.fromCharCode(...bytes.slice(4,8)),canPlay:!!v.canPlayType('video/mp4; codecs="avc1.640028"')};
    });
    assert.equal(media.status,206);
    assert.match(media.range,/^bytes 0-11\/\d+$/);
    assert.equal(media.bytes,12);
    assert.equal(media.header,'ftyp');
    if(media.canPlay){
      const video=page.locator('#exhibit-video video');
      await video.evaluate(v=>{v.muted=true;v.preload='auto';v.load();});
      await page.waitForFunction(()=>document.querySelector('#exhibit-video video').readyState>=1,undefined,{timeout:12000});
      assert.equal(await video.evaluate(v=>v.duration),12);
      await video.evaluate(v=>{v.currentTime=8;});
      await page.waitForFunction(()=>{const v=document.querySelector('#exhibit-video video');return !v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-8)<.25;},undefined,{timeout:12000});
      assert.equal(await video.evaluate(v=>v.videoWidth),1920);
      assert.equal(await video.evaluate(v=>v.videoHeight),1080);
      console.log('Offline startup: silent museum clip decoded and sought to 8s without network');
    }else console.log('Offline startup: cached MP4 range verified; Chromium build does not advertise H.264 decode');
    for(const year of ['1986','1987']){
      const route=await page.goto(base+'1987.html?model='+year+'&view=desk&task=survey');
      assert(route.fromServiceWorker(),'Current route must open from the core offline cache');
      assert.equal(Number(await page.locator('meta[name="mobot-release"]').getAttribute('content')),releaseNumber);
      await page.locator('#routeMap').waitFor({state:'visible'});
      const routeHeading=page.locator('#routeBox .routeTop strong');
      await routeHeading.waitFor({state:'visible',timeout:15000});
      assert.equal(await routeHeading.innerText(),'Разведка');
      // The guide upgrades the canvas to an accessible map-expansion button.
      const routeMap=page.locator('#routeBox #routeMap[role="button"][aria-label="Развернуть карту"]');
      await routeMap.waitFor({state:'visible',timeout:15000});
      assert.equal(await routeMap.getAttribute('tabindex'),'0');
      await page.locator('#routeBox #routeAction').waitFor({state:'visible',timeout:15000});
      console.log('Offline startup: survey exhibition opened for '+year);
    }
    await page.context().setOffline(false);
    await page.goto(base);
    await page.getByRole('button',{name:'Сохранить архив GLB (~82 МБ)',exact:true}).click();
    await page.waitForFunction(()=>/Архивные GLB также сохранены|Архив GLB сохранился не полностью|Сохранение не завершено|Обновление не завершено/.test(document.querySelector('#offlineStatus').textContent),undefined,{timeout:90000});
    assert.match(await page.locator('#offlineStatus').innerText(),/Архивные GLB также сохранены/,'Optional GLB cache must be complete in CI');
    const full=await savedURLs();
    assert.equal(full.filter(url=>url.endsWith('.glb')).length,27);
    await page.locator('#offlineCheck').click();
    await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('Архив GLB: 27 из 27'));
    console.log('Offline startup: all 27 optional GLB files are available in the cache and the readiness inventory confirms them');
    await page.locator('footer a[href="#my-folder"]').click();
    assert.equal(new URL(page.url()).hash,'#my-folder');
    await page.locator('#personalNote').fill('Сверить рычаг');
    await page.locator('#personalFiles').setInputFiles({name:'рычаг.txt',mimeType:'text/plain',buffer:Buffer.from('вид сбоку')});
    await page.locator('#personalFileList li').waitFor();
    await page.context().setOffline(true);
    const response=await page.goto(base+'parameter-study.html?frame=SKTB4&variant=robust');
    assert(response.fromServiceWorker());
    await page.waitForFunction(()=>document.querySelector('#metrics').rows.length===4);
    assert.equal(await page.locator('#frame').inputValue(),'SKTB4');
    assert((await page.goto(base+'?model=1987&version=support-frames#my-folder')).fromServiceWorker());
    await page.getByRole('button',{name:'Скачать файл рычаг.txt'}).waitFor();
    assert.equal(await page.locator('#personalNote').inputValue(),'Сверить рычаг');
    await page.locator('#poster').waitFor({state:'hidden'});
    assert.equal(await page.locator('#editionCode').textContent(),'v37-lab');
    await page.locator('#modes').scrollIntoViewIfNeeded();
    await page.locator('#modes img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
    const resources=await page.locator('.file-catalog a').evaluateAll(links=>Promise.all(links.map(async link=>{
      const response=await fetch(link.href);
      return [response.ok,(await response.arrayBuffer()).byteLength];
    })));
    assert(resources.every(([ok,bytes])=>ok&&bytes>1000),'The four published resources should download offline');
    await require('./model-pair.browser.cjs').verifyOfflineModelPair(page,base);
  } finally {release(); await page.close();}
  console.log('At 320px the offline copy restores research, the selected 3D edition, personal notes, attachments and project files');
}

async function offlineUpdate(browser) {
  for(const scenario of ['same','updated','update-failed','save-failed']){
    const context=await browser.newContext();
    try {
      await context.addInitScript(scenario=>{
        window.refreshes=0;
        const scriptURL=new URL('./offline-worker.js',location.href).href;
        function makeWorker(state){
          return Object.assign(new EventTarget(),{state,scriptURL,postMessage(message,[port]){
            window.refreshes++;port.postMessage({saved:message==='refresh-exhibition',profile:'exhibition'});port.close();
          }});
        }
        const registration={active:scenario==='save-failed'?null:makeWorker('activated'),installing:null,waiting:null,async update(){
          if(scenario==='update-failed')throw new Error('offline');
          if(scenario!=='updated')return;
          const next=makeWorker('installing');this.installing=next;
          setTimeout(()=>{
            next.state='activated';this.active=next;this.installing=null;
            next.dispatchEvent(new Event('statechange'));
          },25);
        }};
        Object.defineProperty(navigator,'serviceWorker',{value:{
          getRegistration:async()=>registration,register:async()=>{
            if(scenario==='save-failed')throw new Error('offline');
            return registration;
          }
        }});
      },scenario);
      const page=await context.newPage();await page.goto(base);
      if(scenario!=='save-failed')await page.waitForFunction(()=>document.querySelector('#offline').textContent.includes('Обновить'));
      await page.locator('#offline').click();
      const expected={same:'сохранены',updated:'сохранены','update-failed':'Предыдущая автономная версия остаётся активной','save-failed':'Сохранение не завершено'}[scenario];
      await page.waitForFunction(text=>document.querySelector('#offlineStatus').textContent.includes(text),expected);
      assert(await page.locator('#offline').isEnabled());
      assert.equal(await page.evaluate(()=>window.refreshes),['same','updated'].includes(scenario)?1:0);
    }finally{await context.close()}
  }
  console.log('An updated offline copy is downloaded once; the same worker still refreshes on request');
}

async function exercise(browser, width, height, software) {
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<600,reducedMotion:'reduce'});
  try {
    if(software) await context.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)};
    });
    const page=await context.newPage(), errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
    await page.goto(base);await page.locator('#poster').waitFor({state:'hidden'});
    for(const credit of ['sktb','rgsu']){
      const badge=page.locator('.credit-'+credit);
      assert(await badge.isVisible());
      await badge.locator('img').evaluate(img=>img.decode());
      assert(await badge.locator('strong').isVisible());
      const box=await badge.boundingBox();assert(box.width>=44&&box.height>=44);
    }
    assert(await page.locator('.bar .navlab').isVisible());
    assert(await page.locator('.bar .navarch').isVisible());
    assert.equal(await page.locator('#surface').evaluate(s=>s.classList.contains('software')),software);
    const canvas=page.locator('#surface canvas');
    assert.equal(await canvas.getAttribute('aria-describedby'),'hint keyboardHelp');
    await canvas.focus();
    const shortcuts=await canvas.evaluate(el=>{
      const press=(key,mods={})=>el.dispatchEvent(new KeyboardEvent('keydown',{key,...mods,bubbles:true,cancelable:true}));
      return [press('=',{ctrlKey:true}),press('-', {metaKey:true}),press('ArrowLeft',{altKey:true}),press('ArrowLeft'),press('Home')];
    });
    assert.deepEqual(shortcuts,[true,true,true,false,false]);
    assert.equal(await page.locator('#workbench').getAttribute('data-mode'),'drive');
    assert.equal(await page.locator('#workbench').getAttribute('tabindex'),null);
    await page.locator('#tab-drive').focus();await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#tab-parts').getAttribute('aria-selected'),'true');
    assert.equal(await page.locator('#partChoices [data-part]').count(),7);
    await page.keyboard.press('Home');
    assert.equal(await page.locator('#tab-drive').getAttribute('aria-selected'),'true');
    assert(await page.locator('#keyboardHelp').textContent().then(t=>t.includes('стрелки')));
    if(width===1440)await renderXRExhibits(page);
    if(width===390){
      const archiveJump=page.locator('.navarch'), labJump=page.locator('#archiveReturn');
      await archiveJump.focus();
      await Promise.all([page.waitForURL(url=>url.hash==='#archive'),page.keyboard.press('Enter')]);
      assert(await page.locator('#archive').evaluate(el=>el===document.activeElement));
      assert(await page.locator('#archiveTitle').evaluate(el=>el.getBoundingClientRect().top<innerHeight));
      await page.locator('#expandArchive').click();
      assert.equal(await page.locator('#archiveCards .photo-card').count(),10);
      await Promise.all([page.waitForURL(url=>url.hash==='#modelView'),labJump.click()]);
      await page.waitForFunction(()=>document.activeElement===document.querySelector('#surface canvas'));
      assert(await canvas.evaluate(el=>{
        const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return r.top>=0&&r.bottom<=innerHeight&&(hit===el||el.contains(hit));
      }),'Returning from the archive must show and focus the actual model');
      await page.locator('#expandArchive').click(); // restore collapsed archive for the remaining checks
      console.log('Archive entry and return from all ten photos move viewport and focus');
    }
    if(width===1440||width===390){
      const compare=page.locator('#compareModels'),dialog=page.locator('#dialog');
      for(const year of [1987,1986]){
        await compare.click();
        assert.equal(await dialog.locator('.dual-card').count(),2);
        assert.equal(await dialog.locator('.dual-surface canvas').count(),2);
        assert.match(await dialog.locator('.dual-card').first().innerText(),/1986 · v31/);
        assert.match(await dialog.locator('.dual-card').last().innerText(),/1987 · v44/);
        const firstCanvas=dialog.locator('#dual-1986 canvas'), secondCanvas=dialog.locator('#dual-1987 canvas');
        assert.equal(await dialog.getByRole('img',{name:'3D-модель: Мобот-Ч-ХВ, 1986 год',exact:true}).count(),1);
        assert.equal(await dialog.getByRole('img',{name:'3D-модель: Мобот-Ч-ХВ-2, 1987 год',exact:true}).count(),1);
        assert.equal(await firstCanvas.getAttribute('aria-label'),'3D-модель: Мобот-Ч-ХВ, 1986 год');
        assert.equal(await secondCanvas.getAttribute('aria-label'),'3D-модель: Мобот-Ч-ХВ-2, 1987 год');
        for(const canvas of [firstCanvas,secondCanvas]){
          assert.equal(await canvas.getAttribute('aria-describedby'),'dualKeyboard');
          assert.equal(await canvas.getAttribute('tabindex'),'0');
        }
        assert.match(await dialog.locator('#dualKeyboard').innerText(),/Tab.*стрелки.*Home/);
        assert.equal(await dialog.getByRole('button',{name:'Управлять этой машиной: Мобот-Ч-ХВ, 1986 год',exact:true}).count(),1);
        assert.equal(await dialog.getByRole('button',{name:'Управлять этой машиной: Мобот-Ч-ХВ-2, 1987 год',exact:true}).count(),1);
        assert.equal(await dialog.getByRole('link',{name:'Грейфер и опора крупным планом'}).getAttribute('href'),'./joint-audit.html');
        assert(await page.locator('#dualSync').isChecked());
        assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        if(year===1987){
          const first=page.locator('#dual-1986 canvas'),second=page.locator('#dual-1987 canvas');
          await dialog.locator('[data-dual-view="side"]').click();
          assert.match(await dialog.locator('#dualGuide').innerText(),/профиль стрелы/);
          const linked=await second.screenshot();
          const linkedBeforeBox=await second.boundingBox();
          await first.focus();await page.keyboard.press('ArrowLeft');
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          const linkedDifference=await screenshotDifference(page,linked,await second.screenshot());
          console.log('Linked dual-view image difference:',JSON.stringify({viewport:[width,height],...linkedDifference,beforeBox:linkedBeforeBox,afterBox:await second.boundingBox()}));
          assert(linkedDifference.sameSize,'Linked view retains the same screenshot dimensions');
          assert(linkedDifference.rms>5,'The linked camera produces a substantial visible turn, beyond raster noise');
          await page.locator('#dualSync').uncheck();
          await first.focus();
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          const independent=await second.screenshot();
          const independentBeforeBox=await second.boundingBox();
          await page.keyboard.press('ArrowRight');
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          const independentDifference=await screenshotDifference(page,independent,await second.screenshot());
          console.log('Unlinked dual-view image difference:',JSON.stringify({viewport:[width,height],...independentDifference,beforeBox:independentBeforeBox,afterBox:await second.boundingBox()}));
          assert(independentDifference.sameSize,'Unlinked view retains the same screenshot dimensions');
          // A static GPU/compositor capture can differ at the final 8-bit color
          // level. Require a strong separation from the visible linked turn.
          assert(independentDifference.rms<=1 && independentDifference.rms<linkedDifference.rms/20,
            'Unlinked camera retains its view within one RGB level and below 5% of the linked turn');
        }
        await dialog.locator('[data-dual-open="'+year+'"]').click();
        assert(!(await dialog.isVisible()));
        // dialog.close() hides immediately; its native close event performs
        // renderer cleanup in a subsequent task.
        await page.locator('.dual-surface canvas').first().waitFor({state:'detached',timeout:3000});
        assert.equal(await page.locator('.dual-surface canvas').count(),0,'Closing the comparison removes its renderers');
        assert.equal(await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="'+year+'"]').getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('#tab-drive').getAttribute('aria-selected'),'true');
        assert.equal(await page.locator('#partChoices [data-part]').count(),7);
      }
      // Return to the ordinary entry point before testing the current mechanisms.
      await page.goto(base);
      await page.locator('#poster').waitFor({state:'hidden'});
      await page.locator('#tab-drive').click();
      console.log('Two current interactive models support linked and independent views and return to the selected control panel');
    }
    const before=await page.locator('#surface canvas').screenshot();
    await page.locator('[data-view="side"]').click();
    const after=await page.locator('#surface canvas').screenshot();assert(!before.equals(after));
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    await page.locator('#versionSelect').selectOption('baseline');
    await page.locator('#tool').selectOption('breaker-loader');
    assert.equal(await page.locator('#j-bucket').inputValue(),'36');
    assert(await page.locator('#j-claw').isDisabled());
    await page.locator('#demo').click();
    await page.waitForFunction(()=>Number(document.querySelector('#j-bucket').value)<36);
    await page.locator('#demo').click();assert.equal(await page.locator('#demo').getAttribute('aria-pressed'),'false');
    await page.locator('#tab-photo').click();
    await page.locator('#photoSelect').selectOption('3');
    await page.locator('#overlayToggle').check();
    assert.equal(await page.locator('#panel-photo .registration polyline').count(),2);
    await page.locator('#photoEnlarge').click();assert(await page.locator('#dialog').isVisible());
    await page.locator('#dialog').press('Escape');await page.locator('#share').click();
    const shared=new URL(await page.locator('#shareURL').inputValue());
    assert.equal(shared.searchParams.get('tool'),'breaker-arm');
    assert.equal(shared.searchParams.get('photo'),'1987-breaker');
    await page.waitForFunction(()=>document.querySelector('#qr')?.width>100 && document.querySelector('#qr')?.height===document.querySelector('#qr')?.width);
    await page.goto(base+shared.search);await page.locator('#poster').waitFor({state:'hidden'});
    assert.equal(await page.locator('#photoSelect').inputValue(),'3');
    assert(await page.locator('#overlayToggle').isChecked());
    await page.locator('#tab-parts').click();await page.locator('#partChoices [data-part="tool"]').click();
    const closeup=page.locator('#closeup');
    if(width===1440){
      await closeup.focus();await page.keyboard.press('Enter');
      assert(await closeup.evaluate(el=>el===document.activeElement),'Close-up must retain keyboard focus');
      await page.keyboard.press('Tab');
      const isolate=page.locator('#isolatePart');
      assert(await isolate.evaluate(el=>el===document.activeElement));
      await page.keyboard.press('Enter');
      assert.equal(await isolate.getAttribute('aria-pressed'),'true');
      await page.keyboard.press('Tab');
      assert(await page.locator('.part-actions a').evaluate(el=>el===document.activeElement));
      await isolate.click();
      assert.equal(await isolate.getAttribute('aria-pressed'),'false');
      console.log('Keyboard close-up retains focus; Tab reaches assembly isolation and then the source');
    }else await closeup.click();
    assert(await page.locator('#markers [data-part="tool"]').isVisible());
    if(width===1440){
      const canvas=page.locator('#surface canvas'),pin=page.locator('#markers [data-part="tool"]');
      await pin.focus();
      await canvas.evaluate(el=>el.dispatchEvent(new Event('webglcontextlost',{cancelable:true})));
      assert(await page.locator('#poster').isVisible());
      assert(!(await pin.isVisible()));
      assert(await page.locator('#partChoices [data-part="tool"]').evaluate(el=>el===document.activeElement));
      assert.match(await page.locator('#graphicsStatus').innerText(),/3D временно недоступно/);
      await canvas.evaluate(el=>el.dispatchEvent(new Event('webglcontextrestored')));
      await page.locator('#poster').waitFor({state:'hidden'});
      assert.match(await page.locator('#graphicsStatus').innerText(),/3D снова доступно/);
      assert(await pin.isVisible());
      console.log('Interrupted 3D shows the poster and transfers pin focus without losing the selected part');
      await page.locator('#fit').click();
      const outerPart=await page.evaluate(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const edge=b=>Math.max(Math.abs(parseFloat(b.style.left)-50),Math.abs(parseFloat(b.style.top)-50));
        return [...document.querySelectorAll('#markers button:not([hidden])')].sort((a,b)=>edge(b)-edge(a))[0]?.dataset.part;
      });
      assert(outerPart,'The fitted model has an on-screen marker');
      const outerPin=page.locator('#markers [data-part="'+outerPart+'"]');
      const outerChoice=page.locator('#partChoices [data-part="'+outerPart+'"]');
      await outerPin.focus();
      await page.locator('#in').evaluate(button=>{for(let i=0;i<10;i++)button.click()});
      await outerPin.waitFor({state:'hidden'});
      assert(await outerChoice.evaluate(el=>document.activeElement===el),'Zooming a focused marker out of view must preserve keyboard position in the matching list item');
      assert.equal(await page.locator('#partChoices [aria-pressed="true"]').getAttribute('data-part'),'tool','Zoom and focus must not select a different node');
      await page.locator('#fit').evaluate(button=>button.click());
      await outerPin.waitFor({state:'visible'});
      assert(await outerChoice.evaluate(el=>document.activeElement===el),'Reappearing markers must not steal focus');
      console.log('Zooming a marker out of the viewport transfers focus without changing the selected part');
    }
    if(width===390){
      const choices=page.locator('#partChoices');
      for(const [part,key] of [['loader','bucket'],['arm','arm']]){
        const tab=page.locator('#tab-parts');
        if(await tab.getAttribute('aria-selected')!=='true')await tab.click();
        await choices.locator('[data-part="'+part+'"]').click();
        const button=page.locator('#movePart');
        // Place the former part action at the top, exposing a scroll mismatch
        // when the new slider sits well above the part card on a narrow view.
        await button.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
        await button.press('Enter');
        const input=page.locator('#j-'+key);
        assert.equal(await page.locator('#tab-drive').getAttribute('aria-selected'),'true');
        assert(await input.evaluate(el=>{const group=el.closest('#extra');return !group||group.open;}),'The section containing the linked joint must be open');
        assert(await input.evaluate(el=>el===document.activeElement));
        await page.waitForFunction(id=>{
          const r=document.getElementById(id).closest('.joint').getBoundingClientRect();
          return r.top>=-1 && r.bottom<=innerHeight+1;
        },'j-'+key);
      }
      console.log('390px: from part details, the selected slider and label are visible and focused');
    }
    await page.locator('#tab-drive').click();await page.locator('#reset').click();
    await page.locator('#expandArchive').click();assert.equal(await page.locator('.photo-card').count(),10);
    const matches=page.locator('#archiveCards .archive-badge.has-match');
    assert.equal(await matches.count(),6);
    assert.equal(await page.locator('#archiveCards .archive-badge:not(.has-match)').count(),4);
    await page.locator('[data-filter="1986"]').click();assert.equal(await page.locator('.photo-card').count(),4);
    assert.equal(await matches.count(),2);
    if(width===390){
      await page.getByRole('button',{name:/Пост оператора.*Архивный кадр/}).click();
      assert.equal(await page.locator('#galleryCompare').count(),0);
      await page.locator('#dialog').press('Escape');
      await page.getByRole('button',{name:/Грейфер над фронтальным ковшом.*Есть 3D-сверка/}).click();
      assert(await page.locator('#galleryCompare').isVisible());
      await page.locator('#dialog').press('Escape');
    }
    if(width===1440) {
      const card=page.locator('.photo-card[data-gallery="1986"][data-index="1"]');
      await card.click();
      const dialog=page.locator('#dialog');
      await page.locator('#galleryMarks').click();
      assert.equal(await dialog.locator('svg.registration').count(),1);
      const live=dialog.locator('#galleryAnnouncement');
      const persistent=await live.elementHandle();
      assert.equal(await live.textContent(),'');
      await page.locator('#nextPhoto').click();
      assert((await dialog.locator('h2').innerText()).includes('Пост оператора'));
      assert.match(await live.textContent(),/^Снимок 3 из 4: Пост оператора/);
      assert(await persistent.evaluate(el=>el.isConnected),'The live region must survive frame changes');
      assert(await page.locator('#nextPhoto').evaluate(el=>el===document.activeElement));
      assert.equal(await dialog.locator('svg.registration').count(),0);
      const free=await dialog.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',altKey:true,bubbles:true,cancelable:true})));
      assert(free,'Browser Back shortcut must remain available');
      assert((await dialog.locator('h2').innerText()).includes('Пост оператора'));
      await page.keyboard.press('ArrowLeft');
      assert((await dialog.locator('h2').innerText()).includes('Грейфер над фронтальным ковшом'));
      assert.match(await live.textContent(),/^Снимок 2 из 4: Грейфер над фронтальным ковшом/);
      assert.equal(await dialog.locator('svg.registration').count(),1,'Marks remain enabled across unaligned photos');
      assert(await page.locator('#prevPhoto').evaluate(el=>el===document.activeElement));
      await dialog.press('Escape');
      assert(await card.evaluate(el=>el===document.activeElement));
      console.log('Archive retains marks across reference-only photos and honors browser Back and focus');
    }
    assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.locator('#offline').click();
    await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('сохранены'));
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await context.setOffline(true);
    const offline=await page.goto(base+'?model=1986&mode=photo&photo=1986-fig9&marks=1');
    assert(offline.fromServiceWorker());await page.locator('#poster').waitFor({state:'hidden'});
    await rgsuFontFaces(page);
    assert.match(await page.evaluate(()=>fetch('./data/1986-pose-audit.txt').then(r=>r.text())),/729 дискретных/);

    assert.equal(await page.locator('#photoSelect').inputValue(),'1');
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    await page.locator('#photoSelect').selectOption('2');
    await page.waitForFunction(()=>document.querySelector('#photoEnlarge img').naturalWidth>800);
    assert.deepEqual(errors,[]);
    await page.waitForFunction(()=>document.querySelector('#sceneId').textContent.endsWith('v23'));
    assert.match(await page.locator('#poster').getAttribute('alt'),/v23$/);
    console.log(width+'×'+height+' · '+(software?'software rasterizer':'WebGL2')+' · views, tool motion, archive, links and offline navigation passed');
  } finally {await context.close()}
}
async function directComparison(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
    await page.goto(base+'?compare=1&pair=baseline&model=1987&tool=breaker-loader&pose=12,0,4,90,36,0,0&view=side&z=1.4');
    const dialog=page.locator('#dialog');
    await dialog.waitFor({state:'visible'});
    assert.equal(await dialog.locator('.dual-surface canvas').count(),2);
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('compare')==='1'&&new URL(location.href).searchParams.get('z')==='1.400');
    await page.reload();
    await dialog.waitFor({state:'visible'});
    assert.equal(await dialog.locator('.dual-surface canvas').count(),2);
    await page.locator('#dualShare summary').click();
    const address=new URL(await page.locator('#dualURL').inputValue());
    assert.equal(address.pathname,'/vr_anapa/mobot-lab/');
    assert.equal(address.search,'?compare=1&pair=baseline');
    await page.waitForFunction(()=>document.querySelector('#dualQR')?.width>100&&document.querySelector('#dualQR')?.width===document.querySelector('#dualQR')?.height);
    assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await dialog.locator('[data-dual-open="1987"]').click();
    await page.locator('.dual-surface canvas').first().waitFor({state:'detached',timeout:3000});
    assert(await page.locator('#tab-drive').evaluate(el=>el===document.activeElement));
    assert.equal(await page.locator('#tool').inputValue(),'breaker-loader');
    assert.equal(await page.locator('#j-yaw').inputValue(),'12');
    assert.equal(await page.locator('#j-bucket').inputValue(),'36');
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('compare'));
    const scope=page.locator('#poseScope');
    assert(await scope.isVisible());
    await scope.locator('summary').click();
    const scope1987=page.locator('#poseScope1987');
    assert(await scope1987.isVisible());
    assert.equal(await page.locator('#poseScope1986').isVisible(),false);
    assert.match(await scope1987.innerText(),/четырёх цилиндрических частей приводов погрузчика/);
    assert.match(await scope1987.innerText(),/Для молотка на погрузчике проверяется только положение относительно условной опоры/);
    assert.match(await scope1987.locator('a').getAttribute('href'),/2026-11-30-loader-contact-audit\.md$/);
    await scope.locator('summary').click();
    const viewState=()=>page.evaluate(()=>{const p=new URL(location.href).searchParams;return [p.get('view'),p.get('z')]});
    assert.deepEqual(await viewState(),['side','1.400']);
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1986"]').click();
    await page.locator('#versionSelect').selectOption('baseline');
    assert(await scope.isVisible());
    await scope.locator('summary').click();
    const scope1986=page.locator('#poseScope1986');
    assert(await scope1986.isVisible());
    assert.equal(await scope1987.isVisible(),false);
    assert.match(await scope1986.innerText(),/не всей траектории/);
    const audit=await page.request.get(new URL(await scope1986.locator('a').getAttribute('href'),page.url()).href);
    assert(audit.ok());assert.match(await audit.text(),/729 дискретных/);
    await scope.locator('summary').click();
    await page.locator('[data-view="top"]').click();
    await page.locator('#in').click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('view')==='top'&&new URL(location.href).searchParams.get('z')==='1.220');
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1987"]').click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('model')==='1987'&&new URL(location.href).searchParams.get('view')==='side');
    assert.deepEqual(await viewState(),['side','1.400']);
    assert.equal(await page.locator('#tool').inputValue(),'breaker-loader');
    assert.equal(await page.locator('#j-yaw').inputValue(),'12');
    await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1986"]').click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('model')==='1986'&&new URL(location.href).searchParams.get('view')==='top');
    assert.deepEqual(await viewState(),['top','1.220']);
    for(const card of await page.locator('.download-card').all())assert.equal(await card.getAttribute('target'),'_blank');
    const auditReport=page.locator('#researchContent a[href="./geometry-audit.html"]');
    assert.equal(await auditReport.count(),1);
    await page.goto(base+'geometry-audit.html',{timeout:10000,waitUntil:'domcontentloaded'});
    assert(await page.getByRole('heading',{name:'Сверка геометрии по узлам'}).isVisible());
    assert.equal(await page.locator('#y1986 article, #y1987 article').count(),19);
    assert.equal(await page.locator('#registration-sensitivity article').count(),4);
    assert.equal(await page.locator('#chassis-camera li').count(),2);
    const cameraData=await page.request.get(new URL(await page.locator('#chassis-camera a').getAttribute('href'),page.url()).href);
    assert(cameraData.ok());assert.deepEqual(Object.keys((await cameraData.json()).views),['SKTB2','SKTB4']);
    assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    assert.deepEqual(errors,[]);
    console.log('Direct comparison, QR, return to controls, retained tool/pose and per-model camera states passed');
  } finally {await page.close()}
}

async function toolAuditScope(browser) {
  for(const width of [320,390,1440]){
    const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    try {
      const critical='-90,25,24,115,36,25,0';
      await page.goto(base+'?model=1987&version=jaw&pose='+critical);
      const notice=page.locator('#poseNotice'),scope=page.locator('#loaderOnlyScope'),tool=page.locator('#tool');
      await page.locator('#inspectContact').waitFor();
      assert(await notice.isVisible()&&!(await scope.isVisible()));
      assert(!await tool.getAttribute('aria-describedby'));
      // Keep the event and read in the same browser task, before the deferred audit.
      const pending=await tool.evaluate(select=>{
        select.value='breaker-loader';select.dispatchEvent(new Event('change',{bubbles:true}));
        return {notice:document.querySelector('#poseNotice').hidden,
          witness:document.querySelector('#inspectContact').hidden,
          describedBy:select.getAttribute('aria-describedby')};
      });
      assert.deepEqual(pending,{notice:true,witness:true,describedBy:'loaderOnlyScope'});
      assert(await scope.isVisible());
      assert.match(await scope.innerText(),/Контакты с другими деталями не проверяются/);
      await tool.selectOption('breaker-arm');
      assert(!await scope.isVisible());assert(!await tool.getAttribute('aria-describedby'));
      await tool.selectOption('breaker-loader');
      await page.waitForFunction(()=>new URL(location.href).searchParams.get('tool')==='breaker-loader');
      await page.reload();await scope.waitFor();
      assert.equal(await tool.getAttribute('aria-describedby'),'loaderOnlyScope');
      await page.locator('.model-switch[aria-label="Выбор робота"] [data-year="1986"]').click();
      assert(!await scope.isVisible());
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.deepEqual(errors,[]);
    } finally {await page.close()}
  }
  console.log('Pose warnings reflect the current pose, and the loader-only scope is explicit');
}

async function loaderContactNotice(browser) {
  for(const {width,software} of [{width:390,software:false},{width:320,software:true}]) {
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    try {
      if(software)await page.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)};
      });
      // Independent archived 30.11 fixture, in URL joint order.
      const critical='-90,25,24,115,36,25,0';
      await page.goto(base+'?model=1987&version=jaw&pose='+critical+'&view=side&z=1.25');
      await page.locator('#poster').waitFor({state:'hidden'});
      const notice=page.locator('#poseNotice'),inspect=page.locator('#inspectContact'),dialog=page.locator('#dialog');
      await inspect.waitFor({state:'visible'});
      assert.match(await notice.innerText(),/Подтверждено пересечение рабочего органа с приводом погрузчика в модели/);
      // Make one ordinary camera action so the 180ms scene writer records
      // the exact framing before comparing the modal's return state.
      await page.locator('#in').click();
      await page.waitForFunction(pose=>{
        const p=new URL(location.href).searchParams;
        return p.get('pose')===pose&&p.get('view')==='side'&&Number(p.get('z'))===1.525&&p.has('center')&&p.has('span');
      },critical);
      const underlying=()=>{
        const p=new URL(page.url()).searchParams;p.delete('contact');return [...p].sort(([a],[b])=>a.localeCompare(b));
      };
      const joints=()=>page.locator('#joints input,#moreJoints input').evaluateAll(inputs=>inputs.map(el=>[el.id,el.value]));
      const initialURL=underlying(),initialJoints=await joints();
      await inspect.click();await page.locator('#dialog.contact-dialog').waitFor({state:'visible'});
      await page.locator('#contactPoint').waitFor({state:'visible'});
      await page.waitForFunction(()=>new URL(location.href).searchParams.get('contact')==='loader');
      const canvas=page.locator('#contactSurface canvas');
      assert.equal(await canvas.getAttribute('aria-describedby'),'contactHelp');
      assert.equal(await page.locator('#contactSurface').evaluate(el=>el.classList.contains('software')),software);
      assert.match(await dialog.locator('.contact-legend').innerText(),/Ось широкой губки схвата/);
      assert.equal(await page.locator('#contactPair').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#contactContext').getAttribute('aria-pressed'),'false');
      assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'The inspection dialog must fit the narrow viewport');
      const shared=new URL(await page.locator('#contactURL').inputValue());
      assert.equal(shared.searchParams.get('contact'),'loader');
      assert.equal(shared.searchParams.get('version'),'jaw');
      assert.equal(shared.searchParams.get('pose'),critical);
      assert.equal(shared.pathname,'/vr_anapa/mobot-lab/');
      const cpuFrame=async()=>{
        await canvas.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        return canvas.evaluate(el=>{
          const pixels=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
          let painted=0,hash=2166136261;
          for(let i=0;i<pixels.length;i+=4){
            if(pixels[i+3])painted++;
            for(let c=0;c<4;c++)hash=Math.imul(hash^pixels[i+c],16777619);
          }
          return {painted,hash:hash>>>0};
        });
      };
      const pairPixels=software?await cpuFrame():null;
      if(software)assert(pairPixels.painted>100,'The CPU contact view must contain rendered geometry');
      await page.locator('#contactContext').click();
      assert.equal(await page.locator('#contactContext').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#contactPair').getAttribute('aria-pressed'),'false');
      await page.locator('#contactPoint').waitFor({state:'visible'});
      if(software){
        const contextPixels=await cpuFrame();assert(contextPixels.painted>100);assert.notEqual(contextPixels.hash,pairPixels.hash,'Whole-machine context must change the rendered snapshot');
      }
      await page.locator('#contactPair').click();
      await canvas.focus();await page.keyboard.press('ArrowLeft');await page.keyboard.press('=');
      if(software)assert.notEqual((await cpuFrame()).hash,pairPixels.hash,'Keyboard rotation and zoom must update the CPU view');
      await page.locator('#contactFit').click();
      assert.equal(await page.locator('#contactStatus').innerText(),'');
      await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
      assert(await inspect.evaluate(el=>el===document.activeElement),'Closing inspection returns keyboard focus to its trigger');
      await page.waitForFunction(()=>!new URL(location.href).searchParams.has('contact'));
      assert.deepEqual(underlying(),initialURL,'Inspection must preserve the underlying camera, tool, version and pose');
      assert.deepEqual(await joints(),initialJoints);
      assert.equal(await page.locator('#surface').evaluate(el=>el.classList.contains('software')),software);

      // The shared link recomputes the witness in a new model instance.
      const local=new URL(base);local.search=shared.search;local.hash=shared.hash;
      await page.goto(local.href);await page.locator('#dialog.contact-dialog').waitFor({state:'visible'});
      await page.locator('#contactPoint').waitFor({state:'visible'});
      assert.match(await dialog.locator('.contact-legend').innerText(),/Ось широкой губки схвата/);
      await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
      await page.locator('#reset').click();await notice.waitFor({state:'hidden'});
      assert.equal(await inspect.isVisible(),false);
      assert.equal(await page.locator('#j-yaw').inputValue(),'0');
      assert.equal(await page.locator('#j-bucket').inputValue(),'12');
      await page.locator('#poseScope summary').click();
      assert(await page.locator('#poseScope1987').isVisible());
      assert.equal(await page.locator('#poseScope1986').isVisible(),false);
      await page.locator('#contactExample').click();await inspect.waitFor({state:'visible'});
      await page.waitForFunction(pose=>new URL(location.href).searchParams.get('pose')===pose,critical);
      assert.equal(await page.locator('#versionSelect').inputValue(),'jaw','The example keeps the selected experimental revision');
      assert.deepEqual(await joints(),initialJoints);

      await page.goto(base+'?model=1987&version=baseline&pose=-90,25,0,115,-8,0,0');
      await page.locator('#poster').waitFor({state:'hidden'});
      await page.waitForFunction(()=>document.getElementById('poseNotice').textContent.includes('Возможен контакт рабочего органа и приводов погрузчика; зазор не установлен'));
      assert.equal(await inspect.isVisible(),false,'Bounds overlap without a strict witness must not offer a point inspection');
      await page.goto(base+'?model=1987&version=baseline&contact=loader');
      await page.locator('#poster').waitFor({state:'hidden'});
      await page.waitForFunction(()=>!new URL(location.href).searchParams.has('contact'));
      assert.equal(await dialog.isVisible(),false,'A clear pose cannot open a stale inspection from a link flag');
      assert.equal(await inspect.isVisible(),false);
      assert.equal(await notice.isVisible(),false);
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.deepEqual(errors,[]);
      console.log(width+'px '+(software?'CPU':'WebGL2')+': contact snapshot, context, focus, retained camera/pose, shared-link recheck, example and unresolved/clear guards passed');
    } finally {await page.close()}
  }
}

async function archivalPhotoOverlay(browser) {
  const cases=[{width:390,software:false,year:1986,photo:'1986-fig9',source:[864,1170]},
    {width:320,software:true,year:1987,photo:'1987-snow-side',source:[1000,716]}];
  for(const {width,software,year,photo,source} of cases) {
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    try {
      if(software)await page.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)};
      });
      const dialog=page.locator('#dialog'),opener=page.locator('#openPhotoOverlay');
      const ready=()=>page.waitForFunction(()=>{
        const image=document.querySelector('#projectionPhoto'),canvas=document.querySelector('#projectionModel canvas');
        return image?.complete&&image.naturalWidth>0&&canvas?.width>0&&document.querySelector('#projectionStatus')?.textContent==='';
      });
      const entry=software?'overlay=1&mix=151&point=3&layer=unknown&points=true':'overlay=0&mix=23&point=0&layer=model&points=1';
      await page.goto(base+'?model='+year+'&mode=photo&photo='+photo+'&marks=1&view=side&z=1.25&'+entry);
      await page.locator('#poster').waitFor({state:'hidden'});
      if(software) {
        await page.locator('#dialog.projection-dialog').waitFor({state:'visible'});await ready();
        assert.equal(await page.locator('#projectionOpacity').inputValue(),'100');
        assert.equal(await page.locator('#projectionPoint').inputValue(),'all','A fourth landmark cannot be selected in a three-landmark photo');
        assert.equal(await page.locator('[data-projection-layer="blend"]').getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('#projectionPoints').isChecked(),false);
        await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
      } else assert.equal(await dialog.isVisible(),false,'Only overlay=1 may open the projection dialog');
      await page.locator('#in').click();
      await page.waitForFunction(()=>{
        const p=new URL(location.href).searchParams;
        return !p.has('overlay')&&p.get('view')==='side'&&Number(p.get('z'))===1.525&&p.has('center')&&p.has('span');
      });
      const underlying=()=>{
        const p=new URL(page.url()).searchParams;
        for(const key of ['overlay','mix','point','layer','points'])p.delete(key);
        return [...p].sort(([a],[b])=>a.localeCompare(b));
      };
      const joints=()=>page.locator('#joints input,#moreJoints input').evaluateAll(inputs=>inputs.map(el=>[el.id,el.value]));
      const originalURL=underlying(),originalJoints=await joints(),originalScene=await page.locator('#sceneId').innerText();
      assert.match(originalScene,new RegExp(year===1986?'v7$':'v23$'));
      assert.equal(await page.locator('#versionSelect').inputValue(),'baseline');
      await opener.click();await page.locator('#dialog.projection-dialog').waitFor({state:'visible'});await ready();
      const opacity=page.locator('#projectionOpacity'),point=page.locator('#projectionPoint'),marks=page.locator('#projectionMarks');
      const canvas=page.locator('#projectionModel canvas');
      assert.equal(await opacity.inputValue(),'55');assert.equal(await point.inputValue(),'all');
      assert.equal(await marks.getAttribute('hidden'),'');
      assert.equal(await page.locator('#projectionModel').evaluate(el=>el.classList.contains('software')),software);
      const pixels=()=>canvas.evaluate(el=>{
        const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
        let painted=0,transparent=0,hash=2166136261;
        for(let i=0;i<data.length;i+=4){
          if(data[i+3])painted++;else transparent++;
          for(let c=0;c<4;c++)hash=Math.imul(hash^data[i+c],16777619);
        }
        return {painted,transparent,hash:hash>>>0};
      });
      const originalPixels=software?await pixels():null;
      if(software){assert(originalPixels.painted>100,'The CPU overlay must render model geometry');assert(originalPixels.transparent>100,'The photo must remain visible through the transparent canvas background');}
      const geometry=async()=>{
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        return page.evaluate(()=>{
          const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}};
          const canvas=document.querySelector('#projectionModel canvas');
          return {plane:rect('#projectionPlane'),photo:rect('#projectionPhoto'),model:rect('#projectionModel canvas'),
            marks:rect('#projectionMarks'),clip:rect('#projectionClip'),stage:rect('#projectionStage'),buffer:[canvas.width,canvas.height],
            overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1||document.querySelector('#dialog').scrollWidth>document.querySelector('#dialog').clientWidth+1};
        });
      };
      const aligned=state=>{
        for(const name of ['photo','model','marks'])for(const dimension of ['x','y','width','height']) {
          assert(Math.abs(state[name][dimension]-state.plane[dimension])<.1,name+' '+dimension+' must follow the common image plane');
        }
        assert(Math.abs(state.plane.width/state.plane.height-source[0]/source[1])<.001,'All layers must retain the measured source aspect ratio');
        assert(state.clip.width<=state.stage.width+1&&state.clip.height<=state.stage.height+1);
        assert.equal(state.overflow,false,'Photo controls and cropped layers cannot overflow the narrow viewport');
      };
      const full=await geometry();
      await point.selectOption('0');
      assert.equal(await page.locator('#projectionPoints').isChecked(),true);
      assert.equal(await marks.getAttribute('hidden'),null);
      assert.equal(await page.locator('#projectionDetailTitle').innerText(),await point.locator('option[value="0"]').innerText());
      assert.match(await page.locator('#projectionDistance').innerText(),/px/);
      await opacity.focus();await page.keyboard.press('ArrowRight');
      assert.equal(await opacity.inputValue(),'56');
      assert.equal(await page.locator('#projectionModel').evaluate(el=>el.style.opacity),'0.56');
      await page.locator('[data-projection-layer="photo"]').click();
      assert.equal(await page.locator('#projectionModel').evaluate(el=>el.style.opacity),'0');
      assert.equal(await opacity.isDisabled(),true);assert.equal(await marks.getAttribute('hidden'),'');
      await page.locator('[data-projection-layer="model"]').click();
      assert.equal(await page.locator('#projectionPhoto').evaluate(el=>el.style.visibility),'hidden');
      assert.equal(await page.locator('#projectionModel').evaluate(el=>el.style.opacity),'1');
      await point.selectOption('0');
      assert.equal(await page.locator('[data-projection-layer="blend"]').getAttribute('aria-pressed'),'true','Selecting an orientation landmark restores the combined layers');
      assert.equal(await page.locator('#projectionPhoto').evaluate(el=>el.style.visibility),'visible');
      const cropped=await geometry();aligned(cropped);
      assert(cropped.plane.width>full.plane.width*1.5,'A landmark selection must visibly magnify the common plane');
      assert(cropped.plane.width>cropped.clip.width||cropped.plane.height>cropped.clip.height);
      await page.setViewportSize({width:software?360:350,height:760});
      const resized=await geometry();aligned(resized);
      assert.notEqual(resized.stage.width,cropped.stage.width);assert.deepEqual(resized.buffer,full.buffer);
      await page.setViewportSize({width,height:844});aligned(await geometry());
      if(software)assert.deepEqual(await pixels(),originalPixels,'Crop, opacity and viewport changes must not refit or rerender the fixed archival camera');
      await page.locator('[data-projection-layer="model"]').click();
      const shared=new URL(await page.locator('#projectionURL').inputValue());
      assert.equal(shared.pathname,'/vr_anapa/mobot-lab/');
      for(const [key,value] of Object.entries({overlay:'1',mix:'56',point:'0',layer:'model',points:'1',marks:'1',photo}))assert.equal(shared.searchParams.get(key),value,key);
      await page.waitForFunction(()=>new URL(location.href).searchParams.get('layer')==='model');
      assert.deepEqual(underlying(),originalURL);assert.deepEqual(await joints(),originalJoints);
      await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
      assert(await opener.evaluate(el=>el===document.activeElement),'Escape returns focus to the photo-overlay trigger');
      await page.waitForFunction(()=>!new URL(location.href).searchParams.has('overlay'));
      assert.deepEqual(underlying(),originalURL,'Overlay controls preserve the main photo, pose, camera and accepted revision');
      assert.equal(await page.locator('#sceneId').innerText(),originalScene);
      assert.equal(await page.locator('#versionSelect').inputValue(),'baseline');

      const local=new URL(base);local.search=shared.search;
      const restored=async()=>{
        await page.locator('#dialog.projection-dialog').waitFor({state:'visible'});await ready();
        assert.equal(await point.inputValue(),'0');assert.equal(await opacity.inputValue(),'56');
        assert.equal(await page.locator('[data-projection-layer="model"]').getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('#projectionPoints').isChecked(),true);
        assert.equal(await marks.getAttribute('hidden'),'');
        assert.equal(await page.locator('#projectionURL').inputValue(),shared.href);
      };
      await page.goto(local.href);await restored();
      await page.locator('[data-projection-layer="blend"]').click();await page.locator('#projectionFull').click();
      assert.equal(await point.inputValue(),'all');assert.equal(await opacity.inputValue(),'56');
      assert.equal(new URL(await page.locator('#projectionURL').inputValue()).searchParams.has('point'),false);
      const reset=await geometry();aligned(reset);
      assert(Math.abs(reset.plane.width-reset.clip.width)<.1&&Math.abs(reset.plane.height-reset.clip.height)<.1,'Full view restores the entire shared image plane');
      await page.locator('#projectionPoints').uncheck();assert.equal(await marks.getAttribute('hidden'),'');
      assert.equal(new URL(await page.locator('#projectionURL').inputValue()).searchParams.has('points'),false);
      assert.equal(new URL(await page.locator('#projectionURL').inputValue()).searchParams.get('marks'),'1');
      await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
      if(software) {
        await page.locator('#offline').click();
        await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('сохранены')&&!!navigator.serviceWorker.controller);
        await page.context().setOffline(true);
        const offline=await page.goto(local.href);assert(offline.fromServiceWorker());await restored();
        const cachedPixels=await pixels();assert(cachedPixels.painted>100&&cachedPixels.transparent>100);
        await page.context().setOffline(false);await dialog.press('Escape');await dialog.waitFor({state:'hidden'});
        await page.goto(base+'?model=1987&mode=photo&photo=1987-front&overlay=1');
        await page.locator('#poster').waitFor({state:'hidden'});
        await page.waitForFunction(()=>!new URL(location.href).searchParams.has('overlay'));
        assert.equal(await dialog.isVisible(),false);assert.equal(await opener.count(),0,'A local tool alignment cannot offer a whole-machine overlay');
        await page.locator('#photoSelect').selectOption('3');assert.equal(await opener.count(),0,'The breaker photo has no whole-machine registration');
      }
      await page.locator('#photoSelect').selectOption('0');await opener.waitFor({state:'visible'});
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.deepEqual(errors,[]);
      console.log(width+'px '+(software?'CPU + offline':'WebGL2')+': archival overlay, fixed transparent projection, shared crop/layers, responsive alignment, scene continuity and entry guards passed');
    } finally {await page.context().setOffline(false);await page.close()}
  }
}

async function staticRobots(browser) {
  for(const width of [320,1440]) {
    const context=await browser.newContext({javaScriptEnabled:false,reducedMotion:"reduce",viewport:{width,height:760}});
    try {
      const page=await context.newPage();
      await page.goto(base);
      const brand=page.locator('.brand img');
      const mark='./mark.svg?v=20261130-rgsu';
      assert.equal(await brand.getAttribute('src'),mark);
      assert.equal(await page.locator('link[rel="icon"]').getAttribute('href'),mark);
      assert(await brand.evaluate(img=>img.complete&&img.naturalWidth>0));
      const badge=await brand.boundingBox();
      assert(badge.width>=32&&badge.height===badge.width&&badge.x>=0&&badge.x+badge.width<=width,'Robot mark must fit the header');
      assert.equal(await page.locator('.credit-sktb img').getAttribute('src'),'./media/sktbpr.png');
      assert.equal(await page.locator('.credit-rgsu img').getAttribute('src'),'./media/rgsu.png');
      const exhibit=page.getByRole('region',{name:'Обзор обеих моделей'});
      assert(await exhibit.isVisible(),'Both models need an in-page no-script alternative');
      assert.equal(await exhibit.locator('figure').count(),2);
      assert.match(await exhibit.locator('figcaption').first().innerText(),/1986 · Мобот-Ч-ХВ · v31$/);
      assert.match(await exhibit.locator('figcaption').last().innerText(),/1987 · Мобот-Ч-ХВ-2 · v44$/);
      for(const image of await exhibit.locator('img').all()) {
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(el=>el.decode());
        assert(await image.evaluate(el=>el.naturalWidth>0));
      }
      assert.match(await page.locator('#research').innerText(),/без JavaScript выберите загрузку по частям/);
      assert.equal(await exhibit.getByRole('link',{name:'История машин у разработчика'}).getAttribute('href'),'https://sktbpr.ru/node/23');
      for(const control of ['#workbench','#share','#offline','#archiveFilter','#archiveGuide','#expandArchive']) {
        assert(!(await page.locator(control).isVisible()),control+' appears usable without JavaScript');
      }
      await page.getByRole('navigation',{name:'Разделы лаборатории'}).getByRole('link',{name:'Фотоархив',exact:true}).click();
      assert.equal(new URL(page.url()).hash,'#archive');
      const archive=page.getByRole('region',{name:'Фотоархив'});
      assert(await archive.isVisible(),'The archive must stay visible without JavaScript');
      assert.equal(await archive.locator('#archiveCards > *').count(),0);
      const fallback=archive.locator('#archiveFallback');
      for(const [name,path] of [['Мобот Ч-ХВ, 1986','./media/1986-fig6.webp'],['Мобот Ч-ХВ-2, 1987','./media/1987-snow-side.webp']]) {
        const photo=fallback.getByRole('link',{name,exact:true});
        assert(await photo.isVisible());
        assert.equal(await photo.getAttribute('href'),path);
        const response=await context.request.get(new URL(path,base).href);
        try {
          assert(response.ok(),name+' original must load directly');
          assert.match(response.headers()['content-type'],/^image\/webp/);
        } finally {await response.dispose()}
      }
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await exhibit.getByRole('link',{name:'Скачать архивы по частям'}).click();
      assert.equal(new URL(page.url()).hash,'#manualPartsIntro');
      const manual=page.locator('#manualDownload');
      const summary=manual.locator('summary').first();
      if(!await manual.evaluate(el=>el.open))await summary.click();
      assert.equal(await manual.locator('a[download]:visible').count(),7);
    } finally {await context.close()}
  }
  console.log('Both reconstructions, original archive photos and multipart downloads are reachable without JavaScript at 320 and 1440 px');
}

// An evidence-page link must still open a useful section if scripts are disabled
// or the module never arrives. The museum's existing PDF and images remain usable.
async function staticEvidenceFallback(browser) {
  for(const [width,blocked] of [[320,false],[1440,false],[320,true]]) {
    const context=await browser.newContext({javaScriptEnabled:blocked,serviceWorkers:'block',viewport:{width,height:760}});
    try {
      const page=await context.newPage();
      if(blocked)await page.route('**/likeness-200.js',r=>r.abort());
      const response=await page.goto(base+'likeness.html#robot-1986');
      assert(response.ok());
      assert.equal(await page.locator('.rating-fallback').count(),2);
      assert.equal(await page.locator('#robot-1986').count(),1);
      assert.equal(await page.locator('#robot-1987').count(),1);
      assert.equal(await page.locator('#cameras').count(),1);
      assert(await page.locator('#robot-1986').isVisible());
      for(const [id,photo,render] of [
        ['robot-1986','./media/1986-fig6.webp','./media/likeness/1986-next200.webp'],
        ['robot-1987','./media/1987-snow-side.webp','./media/likeness/1987-next200.webp']
      ]) {
        const card=page.locator('#'+id);
        assert.equal(await card.getByRole('link',{name:'Архивный снимок',exact:true}).getAttribute('href'),photo);
        assert.equal(await card.getByRole('link',{name:'Рендер текущей реконструкции',exact:true}).getAttribute('href'),render);
        assert.equal(await card.getByRole('link',{name:'Сводное сравнение обеих машин (PDF)',exact:true}).getAttribute('href'),'./downloads/mobot-visual-comparison-a4.pdf');
        await page.locator('#overview .overview-actions a[href="#'+id+'"]').click();
        assert.equal(new URL(page.url()).hash,'#'+id);
        assert(await card.isVisible());
        for(const path of [photo,render]) {
          const asset=await context.request.get(new URL(path,base).href);
          try {assert(asset.ok());assert.match(asset.headers()['content-type'],/^image\/webp/);}
          finally {await asset.dispose()}
        }
      }
      await page.goto(base+'likeness.html#cameras');
      assert(await page.locator('#cameras').isVisible());
      assert.equal(await page.locator('#cameras a').first().getAttribute('href'),'./media/1987-front.webp');
      const pdf=await context.request.get(new URL('./downloads/mobot-visual-comparison-a4.pdf',base).href);
      try {assert(pdf.ok());assert.equal((await pdf.body()).subarray(0,4).toString(),'%PDF')}
      finally {await pdf.dispose()}
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Static evidence page fits the viewport');
    } finally {await context.close()}
  }
  console.log('Static evidence links: 320/1440px without JavaScript, failed module at 320px, both source/render pairs and PDF reachable');
}

async function versionMatchedFallback(browser) {
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
  try {
    await context.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return ['webgl2','2d'].includes(type)?null:get.call(this,type,...args);
      };
    });
    const page=await context.newPage();
    await page.goto(base);
    await page.locator('#offline').click();
    await page.waitForFunction(()=>navigator.serviceWorker.controller&&document.querySelector('#offlineStatus').textContent.includes('сохранены'));
    await context.setOffline(true);
    for(const [suffix,files] of [['',['1986-v31','1987-v44']],['&pair=baseline',['1986-v7','1987-v23']],['&pair=study',['1986-v17','1987-v29']]]){
      const response=await page.goto(base+'?compare=1'+suffix);
      assert(response.fromServiceWorker());
      const dialog=page.locator('#dialog');
      await dialog.waitFor({state:'visible'});
      const views=suffix?['iso']:['iso','side','opposite','front','top'];
      for(const view of views){
        if(!suffix){
          const preset=dialog.locator('[data-dual-view="'+view+'"]');
          await preset.focus();await page.keyboard.press('Enter');
          assert.equal(await preset.getAttribute('aria-pressed'),'true');
        }
        for(let i=0;i<files.length;i++){
          const still=dialog.locator('#dual-'+(1986+i)+' img');
          const expected=suffix?'./media/posters/'+files[i]+'.webp':'./media/five-views/'+files[i]+'-'+view+'.webp';
          assert.equal(await still.getAttribute('src'),expected);
          assert.equal(await still.evaluate(async el=>{await el.decode();return el.naturalWidth}),suffix?960:1160);
        }
      }
      assert(await dialog.locator('#dualMotion').isDisabled());
    }
  }finally{await context.close()}
  console.log('Five current comparison views and version-matched baseline/experimental posters work offline');
}

async function moduleStartupFallback(browser) {
  for(const width of [320,1440]) {
    const page=await browser.newPage({viewport:{width,height:760}});
    try {
      await page.route('**/lab-navigation.js',route=>route.abort('failed'));
      await page.goto(base+'?model=1987#modelView');
      const exhibit=page.getByRole('region',{name:'Обзор обеих моделей'});
      await exhibit.waitFor();
      assert.equal(await page.evaluate(()=>document.activeElement.id),'staticExhibitTitle');
      assert(await exhibit.getByRole('link',{name:'Скачать архивы по частям'}).isVisible());
      assert.equal(await exhibit.locator('figure').count(),2);
      assert(!(await page.locator('#workbench').isVisible()));
      assert(!(await page.locator('#compareModels').isVisible()));
    } finally {await page.close()}
  }
  console.log('A failed module dependency restores a keyboard-visible two-model alternative');
}

async function integratedVersionsAndCycles(browser) {
  const fs=require('node:fs/promises');
  const validator=require('gltf-validator');
  for(const width of [1440,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true,reducedMotion:'reduce'});
    // Retain the actual rendered pixels for the scene-restoration comparison.
    // CSS compositing can resample a sticky canvas differently after reload,
    // even at identical fractional bounds. The production renderer is unchanged.
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,options,...rest){
        return get.call(this,type,type==='webgl2'?{...options,preserveDrawingBuffer:true}:options,...rest);
      };
    });
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const captures={},images={},expectedPose='90,-14,7,90,30,0,0';
    try {
      await page.goto(base+'?model=1987&version=jaw');
      await page.locator('#poster').waitFor({state:'hidden'});
      assert.equal(await page.locator('#versionSelect').inputValue(),'jaw');
      assert.match(await page.locator('#sceneId').innerText(),/v25-lab/);
      await page.locator('#cycleControls summary').click();
      await page.locator('#cycleSelect').selectOption('loader');
      await page.locator('#cyclePhases button').filter({hasText:'Наклонить'}).click();
      await page.waitForFunction(pose=>{
        const p=new URL(location.href).searchParams;
        return p.get('pose')===pose&&p.get('version')==='jaw'&&p.has('center')&&Number(p.get('span'))>0;
      },expectedPose);
      assert.equal(await page.locator('#j-yaw').inputValue(),'90');
      assert.equal(await page.locator('#j-bucket').inputValue(),'30');
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      const selectedScene=page.url();
      await page.locator('#cycleControls summary').click();
      assert.equal(await page.locator('#cycleControls').evaluate(el=>el.open),false);
      assert.equal(page.url(),selectedScene,'Closing cycle details must preserve the selected pose and camera');
      // Details disclosure is not scene-link state. Compare both captures with
      // it closed, approaching the sticky viewer from the same scroll position.
      const canvas=page.locator('#surface canvas');
      const canvasSize=()=>canvas.evaluate(el=>[el.clientWidth,el.clientHeight]);
      const captureState=()=>canvas.evaluate(el=>{
        const r=el.getBoundingClientRect(),p=new URL(location.href).searchParams;
        return {url:location.href,framing:[p.get('center'),p.get('span'),p.get('pose')],
          rect:{x:r.x,y:r.y,width:r.width,height:r.height},scroll:[scrollX,scrollY],
          client:[el.clientWidth,el.clientHeight],buffer:[el.width,el.height],
          cycleOpen:document.querySelector('#cycleControls').open};
      });
      const settleCanvas=()=>canvas.evaluate(async el=>{
          let previous,stable=0;
          for(let frame=0;frame<120;frame++){
            await new Promise(requestAnimationFrame);
            const r=el.getBoundingClientRect(),current=[r.x,r.y,r.width,r.height,scrollX,scrollY];
            stable=previous&&current.every((n,i)=>Math.abs(n-previous[i])<.01)?stable+1:0;
            if(stable>=2)return;
            previous=current;
          }
          throw Error('Canvas bounds did not settle for the scene screenshot');
        });
      const capture=async label=>{
        await page.evaluate(()=>document.fonts.ready.then(()=>{}));
        const initial=await captureState();
        assert.equal(initial.cycleOpen,false,'Both scene captures must use closed cycle details');
        await page.evaluate(async()=>{
          scrollTo({top:0,left:0,behavior:'instant'});
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        });
        await canvas.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}));
        await settleCanvas();
        const before=await captureState(),box=before.rect;
        const clip={x:Math.ceil(box.x)+2,y:Math.ceil(box.y)+2,width:Math.floor(box.width)-4,height:Math.floor(box.height)-4};
        captures[label]={initial,before,clip};
        assert.equal(before.cycleOpen,false);
        assert.deepEqual(before.framing,initial.framing,'Scrolling must preserve camera and pose');
        assert.equal(before.url,initial.url,'Scrolling must preserve the complete scene URL');
        assert.deepEqual(before.client,initial.client);assert.deepEqual(before.buffer,initial.buffer);
        images[label]=await page.screenshot({clip});
        const frame=await canvas.evaluate(el=>{
          const retained=el.getContext('webgl2')?.getContextAttributes()?.preserveDrawingBuffer===true;
          const copy=document.createElement('canvas');copy.width=el.width;copy.height=el.height;
          const context=copy.getContext('2d');context.drawImage(el,0,0);
          const pixels=context.getImageData(0,0,copy.width,copy.height).data;
          let opaque=0;
          for(let i=3;i<pixels.length;i+=4)if(pixels[i]>240)opaque++;
          // Flatten alpha over the same fixed colour, so RGB comparison also
          // detects changes in translucency without CSS background sampling.
          context.globalCompositeOperation='destination-over';context.fillStyle='#082567';
          context.fillRect(0,0,copy.width,copy.height);
          return {png:copy.toDataURL('image/png'),retained,opaque,width:copy.width,height:copy.height};
        });
        assert(frame.retained,'This test must retain the WebGL drawing buffer');
        assert(frame.opaque>100,'The retained scene must contain opaque model pixels, not a cleared drawing buffer');
        assert.deepEqual([frame.width,frame.height],before.buffer);
        captures[label].renderedPixels={opaque:frame.opaque,width:frame.width,height:frame.height};
        images[label+'-buffer']=Buffer.from(frame.png.split(',')[1],'base64');
        const after=await captureState();captures[label].after=after;
        assert.deepEqual(after.framing,before.framing,'Serialized framing changed during screenshot');
        assert.equal(after.url,before.url,'Scene URL changed during screenshot');
        assert.deepEqual(after.client,before.client);assert.deepEqual(after.buffer,before.buffer);
        assert(Object.keys(box).every(k=>Math.abs(after.rect[k]-box[k])<.01),'Canvas bounds moved during screenshot');
        assert(after.scroll.every((n,i)=>Math.abs(n-before.scroll[i])<.01),'Page scrolled during screenshot');
        return images[label+'-buffer'];
      };
      const size=await canvasSize(),before=await capture('before'),current=new URL(page.url());
      const framing=()=>page.evaluate(()=>{const p=new URL(location.href).searchParams;return [p.get('center'),p.get('span'),p.get('pose')]});
      const original=await framing();
      await page.locator('#versionSelect').selectOption('baseline');
      await page.waitForFunction(()=>new URL(location.href).searchParams.get('version')==='baseline');
      assert.deepEqual(await framing(),original,'A revision switch preserves the exact pose and camera framing');
      await page.locator('#versionSelect').selectOption('jaw');
      await page.waitForFunction(()=>new URL(location.href).searchParams.get('version')==='jaw');
      await page.reload();await page.locator('#poster').waitFor({state:'hidden'});
      assert.deepEqual(await canvasSize(),size);
      assert.equal(new URL(page.url()).search,current.search,'Reload must restore the exact scene URL before adjusting page scroll');
      assert.deepEqual(await framing(),original,'Reload must restore camera and pose before adjusting page scroll');
      const restored=await capture('restored');
      assert.deepEqual(captures.restored.before.buffer,captures.before.before.buffer,'Reload must preserve rendering resolution');
      assert.deepEqual(captures.restored.before.rect,captures.before.before.rect,'Both screenshots must use the same canvas bounds');
      assert.equal(await page.locator('#versionSelect').inputValue(),'jaw');
      assert.equal(new URL(page.url()).search,current.search,'Reload must restore the same serialized scene before pixel comparison');
      assert.deepEqual(await framing(),original,'Reload must restore the same framing before pixel comparison');
      const difference=await screenshotDifference(page,before,restored);
      // Compare the real drawing buffers, before CSS compositor sampling.
      // Retain the same tolerance: 98.5% of pixels agree within two RGB levels,
      // alongside exact scene state, CSS bounds, scroll and rendering resolution.
      assert(difference.sameSize&&difference.significantPixelFraction<.015,JSON.stringify({width,difference}));
      const downloadPromise=page.waitForEvent('download');await page.locator('#exportModel').click();
      const download=await downloadPromise,bytes=await fs.readFile(await download.path());
      assert.match(download.suggestedFilename(),/Mobot-1987-v25-lab\.glb$/);
      const report=await validator.validateBytes(new Uint8Array(bytes),{uri:download.suggestedFilename()});
      assert.equal(report.issues.numErrors,0,JSON.stringify(report.issues.messages.filter(m=>m.severity===0)));
      const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
      const metadata=json.scenes[0].extras.reconstruction;
      assert.equal(metadata.code,'v25-lab');assert.equal(metadata.physicalScaleKnown,false);assert.equal(metadata.pose.yaw,90);
      await page.locator('#cycleControls summary').click();
      await page.locator('#demo').click();
      await page.waitForFunction(()=>Number(document.querySelector('#cycleProgress').value)>5);
      await page.locator('#demo').click();
      assert.equal(await page.locator('#demo').getAttribute('aria-pressed'),'false');
      const paused=await page.locator('#cycleProgress').inputValue();
      await page.locator('#cycleSpeed').selectOption('0.5');
      assert.equal(await page.locator('#cycleProgress').inputValue(),paused);
      await page.locator('#tab-photo').click();
      assert.equal(await page.locator('#versionSelect').inputValue(),'baseline');
      assert(await page.locator('#versionSelect').isEnabled());
      await page.locator('#versionSelect').selectOption('jaw');
      assert.equal(await page.locator('#workbench').getAttribute('data-mode'),'drive');
      assert.equal(await page.locator('#versionSelect').inputValue(),'jaw');
      await page.waitForFunction(()=>{const p=new URL(location.href).searchParams;return p.get('version')==='jaw'&&!p.has('mode')});
      await page.reload();await page.locator('#poster').waitFor({state:'hidden'});
      assert.equal(await page.locator('#versionSelect').inputValue(),'jaw');
      await page.locator('#tab-photo').click();
      await page.getByRole('button',{name:'Управлять v23',exact:true}).click();
      assert.equal(await page.locator('#workbench').getAttribute('data-mode'),'drive');
      assert.equal(await page.locator('#versionSelect').inputValue(),'baseline');
      await page.locator('#versionSelect').selectOption('jaw');
      await page.locator('#tab-parts').click();await page.locator('#partChoices [data-part="tool"]').click();
      await page.locator('#isolatePart').click();await page.locator('#versionSelect').selectOption('trial');
      assert.equal(await page.locator('#isolatePart').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#partChoices [data-part="tool"]').getAttribute('aria-pressed'),'true');
      assert.deepEqual(errors,[]);
      console.log('Integrated revisions, sampled cycle framing, exact scene restore, pause and validated GLB:',width,'px,',bytes.length,'bytes,',report.issues.numWarnings,'validator warnings');
    } catch(error) {
      const directory='test-results/mobot-lab/scene-restore-'+width;
      try {
        await fs.mkdir(directory,{recursive:true});
        for(const [label,bytes] of Object.entries(images))await fs.writeFile(directory+'/'+label+'.png',bytes);
        await fs.writeFile(directory+'/metadata.json',JSON.stringify({width,expectedPose,url:page.url(),captures,errors,error:String(error),stack:error.stack},null,2));
        console.error('Scene screenshot diagnostics:',directory);
      } catch(saveError) {console.error('Could not save screenshot diagnostics:',saveError.message);}
      throw error;
    } finally {await page.close()}
  }
}

async function explodedInspection(browser) {
  const fs=require('node:fs/promises'),validator=require('gltf-validator');
  const cases=[{width:1440,year:1986,version:'trial',tool:'gripper'},
    {width:390,year:1987,version:'jaw',tool:'breaker-loader'},
    {width:320,year:1987,version:'baseline',tool:'gripper',software:true}];
  for(const current of cases) {
    const {width,year,version,tool}=current;
    const page=await browser.newPage({viewport:{width,height:960},acceptDownloads:true});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    try {
      if(current.software)await page.addInitScript(()=>{
        const original=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)};
      });
      const pose=year===1986?'37,18,16,8,10,0':tool==='breaker-loader'?'37,-8,4,90,36,0,0':'37,-8,7,90,12,0,0';
      await page.goto(base+'?model='+year+'&version='+version+'&tool='+tool+'&pose='+pose);
      await page.locator('#poster').waitFor({state:'hidden'});
      const joints=()=>page.locator('#joints input,#moreJoints input').evaluateAll(inputs=>inputs.map(el=>[el.id,el.value]));
      const originalJoints=await joints();
      const downloadGLB=async()=>{
        const pending=page.waitForEvent('download');await page.locator('#exportModel').click();
        const download=await pending,bytes=await fs.readFile(await download.path());
        return {filename:download.suggestedFilename(),bytes,json:JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString())};
      };
      const assembled=await downloadGLB();
      await page.locator('#tab-parts').click();await page.locator('#explodeButton').click();
      assert.equal(await page.locator('#explodeButton').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#explosionRange').inputValue(),'65');
      assert.match(await page.locator('#renderMode').innerText(),/СХЕМА УЗЛОВ/);
      await page.locator('#explosionRange').focus();await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#explosionRange').inputValue(),'66');
      await page.locator('#share').click();const shared=new URL(await page.locator('#shareURL').inputValue());
      assert.equal(shared.searchParams.get('explode'),'66');assert.equal(shared.searchParams.get('mode'),'parts');
      await page.locator('#dialog').press('Escape');await page.goto(base+shared.search);
      await page.locator('#poster').waitFor({state:'hidden'});
      assert.equal(await page.locator('#explosionRange').inputValue(),'66');
      const drawing=await downloadGLB(),metadata=drawing.json.scenes[0].extras.reconstruction;
      assert.match(drawing.filename,/-exploded\.glb$/);assert.equal(metadata.explosion,66);
      assert.equal(metadata.physicalScaleKnown,false);assert.match(metadata.contents,/Offsets are schematic/);
      assert.notDeepEqual(drawing.json.nodes,assembled.json.nodes);
      const validation=await validator.validateBytes(new Uint8Array(drawing.bytes),{uri:drawing.filename});
      assert.equal(validation.issues.numErrors,0,JSON.stringify(validation.issues.messages.filter(m=>m.severity===0)));
      const part=year===1986?'grab':'tool';
      await page.locator('#partChoices [data-part="'+part+'"]').click();await page.locator('#isolatePart').click();
      await page.locator('#versionSelect').selectOption(version==='baseline'?'trial':'baseline');
      assert.equal(await page.locator('#explosionRange').inputValue(),'66');
      assert.equal(await page.locator('#isolatePart').getAttribute('aria-pressed'),'true');
      await page.locator('#versionSelect').selectOption(version);
      await page.locator('#explosionRange').focus();await page.keyboard.press('Home');
      assert.equal(await page.locator('#explodeButton').getAttribute('aria-pressed'),'false');
      assert(await page.locator('#explodeButton').evaluate(el=>el===document.activeElement));
      assert.equal(await page.locator('#isolatePart').getAttribute('aria-pressed'),'true');
      await page.locator('#isolatePart').click();
      const restored=await downloadGLB();
      assert.deepEqual(restored.json.nodes,assembled.json.nodes,'Assembly restore must preserve the exported geometry hierarchy, pose, visibility and instance transforms');
      await page.locator('#tab-drive').click();assert.deepEqual(await joints(),originalJoints);
      assert.equal(await page.locator('#workbench').getAttribute('data-exploded'),'false');
      await page.locator('#tab-parts').click();await page.locator('#explodeButton').click();await page.locator('#tab-photo').click();
      assert.equal(await page.locator('#workbench').getAttribute('data-exploded'),'false');
      assert.equal(await page.locator('#versionSelect').inputValue(),'baseline');
      assert(!((await page.locator('#sceneId').innerText()).includes('разнесено')));
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if(width===320) {
        await page.locator('#offline').click();
        await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('сохранены'));
        await page.context().setOffline(true);
        await page.goto(base+'?model=1987&mode=parts&explode=75');await page.locator('#poster').waitFor({state:'hidden'});
        assert.equal(await page.locator('#explosionRange').inputValue(),'75');
        await page.locator('#explodeButton').click();assert.equal(await page.locator('#workbench').getAttribute('data-exploded'),'false');
      }
      assert.deepEqual(errors,[]);
      console.log('Exploded inspection: exact assembly return, hidden tools, links, schematic GLB, keyboard focus and photo transition:',width,'px',current.software?'software + offline':'WebGL2');
    } finally {await page.context().setOffline(false);await page.close()}
  }
}
async function bucketCandidate(browser){
  const fs=require('node:fs/promises'),validator=require('gltf-validator');
  for(const width of [320,1440]){
    const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try{
      await page.goto(base+'parameter-study.html?frame=SKTB4&variant=profile');
      await page.waitForFunction(()=>document.querySelector('#metrics').rows.length===4);
      await page.locator('#trialLink').click();
      await page.locator('#poster').waitFor({state:'hidden'});
      assert.equal(await page.locator('#versionSelect').inputValue(),'bucket');
      assert.match(await page.locator('#sceneId').innerText(),/v26-lab/);
      assert.equal(await page.locator('#j-bucket').inputValue(),'3.75');
      assert.equal(await page.locator('#j-tip').inputValue(),'22.25');
      const pose=new URL(page.url()).searchParams.get('pose');
      assert.equal(pose,'180,-1,4,90,3.75,22.25,0');
      await page.reload();await page.locator('#poster').waitFor({state:'hidden'});
      assert.equal(await page.locator('#versionSelect').inputValue(),'bucket');
      assert.equal(new URL(page.url()).searchParams.get('pose'),pose);
      const dp=page.waitForEvent('download');await page.locator('#exportModel').click();
      const download=await dp,bytes=await fs.readFile(await download.path());
      assert.match(download.suggestedFilename(),/Mobot-1987-v26-lab\.glb$/);
      const report=await validator.validateBytes(new Uint8Array(bytes),{uri:download.suggestedFilename()});
      assert.equal(report.issues.numErrors,0);
      const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
      assert.equal(json.scenes[0].extras.reconstruction.code,'v26-lab');
      assert.equal(json.scenes[0].extras.reconstruction.pose.bucket,3.75);
      await page.locator('#versionSelect').selectOption('baseline');
      await page.waitForFunction(()=>new URL(location.href).searchParams.get('version')==='baseline');
      assert.equal(new URL(page.url()).searchParams.get('pose'),pose);
      await page.locator('#versionSelect').selectOption('bucket');
      await page.locator('#tab-photo').click();
      assert.equal(await page.locator('#versionSelect').inputValue(),'baseline');
      assert(await page.locator('#versionSelect').isEnabled());
      await page.goto(base+'prototypes.html?model=1987&version=bucket&focus=bucket&pose='+pose);
      await page.waitForFunction(()=>document.querySelector('#prototypeScene').dataset.variant==='v26-lab');
      const lift=page.getByRole('slider',{name:'Подъём погрузчика',exact:true});
      const tip=page.getByRole('slider',{name:'Наклон ковша',exact:true});
      assert.equal(await lift.inputValue(),'3.75');
      assert.equal(await tip.inputValue(),'22.25');
      assert.equal(await lift.getAttribute('step'),'0.25');
      assert.equal(await tip.getAttribute('step'),'0.25');
      await lift.press('ArrowRight');assert.equal(await lift.inputValue(),'4');
      await lift.press('ArrowLeft');assert.equal(await lift.inputValue(),'3.75');
      await page.locator('#copyScene').click();
      const prototypeURL=new URL(await page.locator('#sceneLink').inputValue());
      assert.equal(prototypeURL.searchParams.get('pose'),pose);
      assert.equal(prototypeURL.searchParams.get('focus'),'bucket');
      await page.goto(prototypeURL.href);
      await page.waitForFunction(()=>document.querySelector('#prototypeScene').dataset.variant==='v26-lab');
      assert.equal(await lift.inputValue(),'3.75');
      assert.equal(await tip.inputValue(),'22.25');
      await page.locator('#baseline').click();
      await page.locator('#copyScene').click();
      assert.equal(new URL(await page.locator('#sceneLink').inputValue()).searchParams.get('pose'),pose);
      await page.locator('#bucket').click();
      assert.equal(await lift.inputValue(),'3.75');
      assert.equal(await tip.inputValue(),'22.25');
      await page.locator('#openInLab').click();
      await page.locator('#poster').waitFor({state:'hidden'});
      assert.equal(await page.locator('#versionSelect').inputValue(),'bucket');
      assert.equal(new URL(page.url()).searchParams.get('pose'),pose);
      assert.equal(await page.locator('#j-bucket').inputValue(),'3.75');
      assert.equal(await page.locator('#j-tip').inputValue(),'22.25');
      if(width===320){
        await page.locator('#offline').click();
        await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('сохранены'));
        await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
        await page.context().setOffline(true);
        try{
          await page.goto(base+'?model=1987&version=bucket&pose='+pose);
          await page.locator('#poster').waitFor({state:'hidden'});
          assert.equal(await page.locator('#versionSelect').inputValue(),'bucket');
        }finally{await page.context().setOffline(false)}
      }
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
  console.log('v26-lab: fitted pose, prototype quarter-degree controls and shared-link roundtrip, validated GLB, baseline guard, mobile offline');
}
async function parameterStudy(browser){
  for(const width of [320,1440]){
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try{
      await page.goto(base+'parameter-study.html?frame=fig9&variant=shift');
      await page.waitForFunction(()=>document.querySelector('#metrics').rows.length===2);
      assert.match(await page.locator('#parameters').innerText(),/0,180/);
      assert.equal(await page.locator('#diagram image').count(),1);
      await page.locator('#variant').selectOption('length');
      await page.locator('#length').selectOption('3');
      assert.match(await page.locator('#parameters').innerText(),/0,105/);
      await page.locator('#frame').selectOption('SKTB2');
      await page.locator('#variant').selectOption('robust');
      assert.equal(await page.locator('#metrics tr').count(),4);
      assert.match(await page.locator('#conclusion').innerText(),/Видимый конец/);
      await page.locator('#variant').selectOption('profile');
      assert.match(await page.locator('#parameters').innerText(),/0,625/);
      const candidateURL=new URL(await page.locator('#trialLink').getAttribute('href'),page.url());
      assert.equal(candidateURL.searchParams.get('version'),'bucket');
      assert.equal(candidateURL.searchParams.get('pose'),'0,0,7,90,18.5,-5,0');
      await page.locator('#variant').selectOption('robust');
      assert.equal(await page.locator('#diagram polyline').count(),2);
      await page.locator('#showBase').uncheck();
      assert.equal(await page.locator('#diagram polyline').count(),1);
      await page.locator('#zoom').uncheck();
      assert.equal(await page.locator('#diagram').getAttribute('viewBox'),'0 0 1000 756');
      await page.reload();
      await page.waitForFunction(()=>document.querySelector('#metrics').rows.length===4);
      assert.equal(await page.locator('#variant').inputValue(),'robust');
      assert.equal(await page.locator('#showBase').isChecked(),false);
      assert.equal(await page.locator('#zoom').isChecked(),false);
      assert(await page.locator('html').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if(width===320){
        await page.goto(base);await page.locator('#offline').click();
        await page.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('сохранены'));
        await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
        await page.context().setOffline(true);
        try{
          const response=await page.goto(base+'parameter-study.html?frame=SKTB4&variant=robust');
          assert(response.fromServiceWorker());
          await page.waitForFunction(()=>document.querySelector('#metrics').rows.length===4);
          assert.equal(await page.locator('#frame').inputValue(),'SKTB4');
        }finally{await page.context().setOffline(false)}
      }
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
  console.log('Parameter study: four-frame controls, source-coordinate overlays and shareable state on mobile and desktop');
}
async function keyboardExport(browser){
  const fs=require("node:fs/promises");
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true,serviceWorkers:'block'});
    const downloads=[],errors=[];
    page.on('download',item=>downloads.push(item));page.on('pageerror',error=>errors.push(error.message));
    try{
      await page.route('**/export-model.js',async route=>{
        const response=await route.fetch();
        const original=await response.text();
        const module=original.replace('export async function encodeSnapshot(scene) {','export async function encodeSnapshot(scene) {\n await new Promise((resolve,reject)=>{window.qaExports.push(ok=>ok?resolve():reject(new Error("QA export failure")));});');
        assert.notEqual(module,original);
        await route.fulfill({response,body:module});
      });
      await page.addInitScript(()=>{window.qaExports=[]});
      await page.goto(base+'?model=1987&version=jaw');
      const exportButton=page.locator('#exportModel');
      const focus=()=>page.evaluate(()=>document.activeElement.id);
      await exportButton.waitFor();await exportButton.focus();await page.keyboard.press('Enter');
      await page.waitForFunction(()=>window.qaExports.length===1);
      assert.equal(await focus(),'exportModel');
      assert.equal(await exportButton.getAttribute('aria-disabled'),'true');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>window.qaExports.length),1);
      const done=page.waitForEvent('download');
      await page.evaluate(()=>window.qaExports[0](true));
      const item=await done;
      assert.match(item.suggestedFilename(),/^Mobot-1987-v25-lab\.glb$/);
      const bytes=await fs.readFile(await item.path());
      assert.equal(bytes.subarray(0,4).toString(),'glTF');
      assert.equal(await focus(),'exportModel');
      assert.equal(await exportButton.getAttribute('aria-disabled'),null);
      await page.keyboard.press('Enter');
      await page.waitForFunction(()=>window.qaExports.length===2);
      await page.keyboard.press('Tab');assert.equal(await focus(),'passport');
      await page.evaluate(()=>window.qaExports[1](false));
      await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('не удалось подготовить'));
      assert.equal(await focus(),'passport');assert.equal(downloads.length,1);
      assert.equal(await exportButton.getAttribute('aria-disabled'),null);
      await page.keyboard.press('Shift+Tab');assert.equal(await focus(),'exportModel');
      const retry=page.waitForEvent('download');await page.keyboard.press('Enter');
      await page.waitForFunction(()=>window.qaExports.length===3);
      await page.evaluate(()=>window.qaExports[2](true));await retry;
      assert.equal(downloads.length,2);
      assert.deepEqual(errors,[]);
    }finally{await page.close()}
  }
  console.log('Keyboard GLB export retains focus, suppresses repeat, and recovers after failure without stealing focus');
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.MOBOT_CHROME_CHANNEL || undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    await rgsuBrandPresentation(browser);
    await require('./home-workspace.browser.cjs')(browser,base);
    await labNavigation(browser);
    await explodedInspection(browser);
    await integratedVersionsAndCycles(browser);
    await directComparison(browser);
    await require("./dual-context-recovery.browser.cjs")(browser,base);
    await require('./profile-browser.cjs')(browser,base);
    await loaderContactNotice(browser);
    await toolAuditScope(browser);
    await keyboardExport(browser);
    await archivalPhotoOverlay(browser);
    await parameterStudy(browser);
    await bucketCandidate(browser);
    await exercise(browser,1440,960,false);
    await exercise(browser,390,844,false);
    await exercise(browser,360,800,true);
    await compactControls(browser);
    await fullscreenFallback(browser);
    await staticRobots(browser);
    await staticEvidenceFallback(browser);
    await versionMatchedFallback(browser);
    await moduleStartupFallback(browser);
    await vrAvailability(browser);
    await sharingClipboard(browser);
    await consolidatedSceneTransitions(browser);
    await require('./model-pair.browser.cjs').rejectCorruptModelPair(browser,base);
    await comparisonStartupPreview(browser);
    await offlineStartup(browser);
    await offlineUpdate(browser);
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
